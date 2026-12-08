import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });

const addressSchema = new Schema({
  tag: { type: String, default: 'Home', maxlength: 30 },
  line: { type: String, required: true, maxlength: 250 },
  landmark: { type: String, default: '', maxlength: 100 },
});

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  // Password reset: only a SHA-256 of the emailed token is stored, and it expires.
  resetTokenHash: { type: String, select: false, index: { sparse: true } },
  resetTokenExpires: { type: Date, select: false },
  // Admin only: the ADMIN_PASSWORD last applied from .env, so a reset password survives restarts.
  envPasswordHash: { type: String, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  coins: { type: Number, default: 100, min: 0 },
  favorites: [{ type: Schema.Types.ObjectId, ref: 'Dish' }],
  addresses: [addressSchema],
  calorieGoal: { type: Number, default: 2000, min: 1000, max: 5000 },
}, { timestamps: true }));

export const Dish = model('Dish', new Schema({
  name: { type: String, required: true, unique: true },
  description: String,
  price: { type: Number, required: true, min: 1 },
  image: String,
  category: { type: String, index: true },
  isVeg: { type: Boolean, required: true },
  isHealthy: { type: Boolean, default: false },
  calories: Number,
  protein: Number,
  spice: { type: Number, default: 0, min: 0, max: 3 },
  tags: [String],
  moods: [String],
  bestseller: { type: Boolean, default: false },
  available: { type: Boolean, default: true },
  // Removed in the admin dashboard: hidden everywhere but kept so past orders and reviews stay linked,
  // and so the startup menu sync does not add it back.
  removed: { type: Boolean, default: false },
  isNewLaunch: { type: Boolean, default: false },
  isSignature: { type: Boolean, default: false },
  meals: [String],
  rating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  position: { type: Number, default: 0 },
}));

export const Coupon = model('Coupon', new Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  title: String,
  description: String,
  percent: { type: Number, default: 0 },
  flat: { type: Number, default: 0 },
  maxDiscount: Number,
  minSubtotal: { type: Number, default: 0 },
  firstOrderOnly: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}));

export const ORDER_STATUSES = ['awaiting_payment', 'placed', 'preparing', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];

// A Veloz Pay payment in progress. Holds no card number, CVV or expiry date.
const attemptSchema = new Schema({
  kind: { type: String, enum: ['upi', 'card'] },
  label: String,
  outcome: String,
  readyAt: Date,
  expiresAt: Date,
  otpTries: { type: Number, default: 0 },
}, { _id: false });

export const Order = model('Order', new Schema({
  orderNumber: { type: String, required: true, unique: true },
  user: { ...ref('User'), index: true },
  items: [{ dish: ref('Dish'), name: String, price: Number, quantity: Number, isVeg: Boolean, image: String, calories: Number }],
  address: { tag: String, line: String, landmark: String },
  bill: {
    subtotal: Number, deliveryFee: Number, platformFee: Number, taxes: Number,
    tip: Number, discount: Number, coinsUsed: Number, total: Number,
  },
  couponCode: String,
  instructions: String,
  noCutlery: Boolean,
  scheduledFor: Date,
  status: { type: String, enum: ORDER_STATUSES, default: 'placed' },
  manualStatus: { type: Boolean, default: false },
  confirmedAt: Date,
  coinsAwarded: { type: Boolean, default: false },
  payment: {
    method: { type: String, enum: ['cod', 'upi', 'card'], required: true },
    status: { type: String, enum: ['pending', 'paid', 'refund_due'], default: 'pending' },
    gatewayOrderId: String, // older orders only
    gatewayPaymentId: String, // Veloz Pay transaction id once paid
    demo: Boolean, // older orders only
    instrument: String, // e.g. "Visa •••• 1111" or "UPI su•••••@velozpay"
    // Method the customer chose for an online payment still in progress (e.g. a cash order paid early).
    switchTo: { type: String, enum: ['upi', 'card'] },
    attempt: attemptSchema,
  },
}, {
  timestamps: true,
  // The outcome of a payment in progress stays on the server.
  toJSON: { transform: (_doc, ret) => { if (ret.payment) delete ret.payment.attempt; return ret; } },
}));

export const Review = model('Review', new Schema({
  dish: ref('Dish'),
  user: ref('User'),
  userName: String,
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, maxlength: 400 },
}, { timestamps: true }).index({ dish: 1, user: 1 }, { unique: true }));
