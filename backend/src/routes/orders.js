import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Dish, Coupon, Order, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { computeBill } from '../services/pricing.js';
import {
  MAX_OTP_TRIES, failureMessage, otpMatches, paymentMode, startCard, startUpi, testDetails, transactionId,
} from '../services/payments.js';
import { applyPayment, refreshStatus } from '../services/orders.js';

const router = Router();
const { trusted } = mongoose;
router.use(requireAuth);

async function buildQuote(user, body = {}) {
  const lines = Array.isArray(body.items) ? body.items.slice(0, 40) : [];
  if (!lines.length) throw new HttpError(400, 'Your cart is empty');
  const ids = lines.map((l) => String(l?.dishId));
  if (!ids.every((id) => mongoose.isValidObjectId(id))) throw new HttpError(400, 'Invalid item in cart');
  const dishes = await Dish.find({ _id: trusted({ $in: ids }) });
  const byId = new Map(dishes.map((d) => [String(d._id), d]));
  const items = lines.map((l) => {
    const d = byId.get(String(l.dishId));
    const quantity = Math.floor(Number(l.quantity));
    if (!d || !d.available || d.removed) throw new HttpError(409, 'An item in your cart is no longer available');
    if (!(quantity >= 1 && quantity <= 20)) throw new HttpError(400, 'Quantity must be 1 to 20');
    return { dish: d._id, name: d.name, price: d.price, quantity, isVeg: d.isVeg, image: d.image, calories: d.calories };
  });
  let coupon = null;
  let couponError = null;
  const code = String(body.couponCode || '').trim().toUpperCase();
  if (code) {
    coupon = await Coupon.findOne({ code, active: true });
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    if (!coupon) couponError = 'That coupon code does not exist';
    else if (subtotal < coupon.minSubtotal) couponError = `Add items worth ₹${coupon.minSubtotal - subtotal} more to use ${code}`;
    else if (coupon.firstOrderOnly && (await Order.exists({ user: user._id, status: trusted({ $ne: 'cancelled' }) }))) {
      couponError = `${code} is for your first order only`;
    }
    if (couponError) coupon = null;
  }
  const bill = computeBill({ items, coupon, tip: body.tip, coins: body.useCoins ? user.coins : 0 });
  return { items, bill, couponCode: coupon?.code, couponError };
}

router.post('/quote', async (req, res) => {
  const { bill, couponCode, couponError } = await buildQuote(req.user, req.body);
  res.json({ bill, couponCode, couponError, paymentMode: paymentMode() });
});

router.post('/', async (req, res) => {
  const method = req.body?.paymentMethod;
  if (!['cod', 'upi', 'card'].includes(method)) throw new HttpError(400, 'Choose a payment method');
  const line = String(req.body?.address?.line || '').trim();
  if (line.length < 8) throw new HttpError(400, 'Enter a complete delivery address');
  const quote = await buildQuote(req.user, req.body);
  if (quote.couponError) throw new HttpError(409, quote.couponError);

  const when = req.body.scheduledFor ? new Date(req.body.scheduledFor) : undefined;
  if (when && !(when > Date.now() && when - Date.now() < 3 * 86_400_000)) {
    throw new HttpError(400, 'Schedule within the next 3 days');
  }
  const orderNumber = `VZ${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const online = method !== 'cod';
  if (online && paymentMode() !== 'veloz') throw new HttpError(400, 'Online payments are not configured. Please pay by cash.');

  const { coinsUsed } = quote.bill;
  if (coinsUsed) {
    const spent = await User.updateOne({ _id: req.user._id, coins: trusted({ $gte: coinsUsed }) }, { $inc: { coins: -coinsUsed } });
    if (!spent.modifiedCount) throw new HttpError(409, 'Your coin balance changed. Please retry.');
  }

  const order = await Order.create({
    orderNumber,
    user: req.user._id,
    items: quote.items,
    address: { tag: String(req.body.address.tag || 'Home'), line, landmark: String(req.body.address.landmark || '') },
    bill: quote.bill,
    couponCode: quote.couponCode,
    instructions: String(req.body.instructions || '').slice(0, 200),
    noCutlery: Boolean(req.body.noCutlery),
    scheduledFor: when,
    status: online ? 'awaiting_payment' : 'placed',
    confirmedAt: online ? undefined : new Date(),
    payment: { method },
  });
  res.status(201).json({ order });
});

/** Payment window settings, with the test UPI IDs and cards it may show. */
router.get('/payment-config', (_req, res) => res.json({ mode: paymentMode(), test: testDetails() }));

async function ownOrder(req) {
  const order = await Order.findOne({ orderNumber: String(req.params.number), user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

// Cash orders can be paid online any time until the rider hands the food over.
const PAY_EARLY = ['placed', 'preparing', 'picked_up', 'on_the_way'];
const canPayOnline = (order) => order.payment.status === 'pending'
  && (order.status === 'awaiting_payment' || (order.payment.method === 'cod' && PAY_EARLY.includes(order.status)));

const payLimiter = rateLimit({ windowMs: 60_000, limit: 20, message: { message: 'Too many payment attempts. Wait a minute and try again.' } });

/** Starts a Veloz Pay attempt: an unpaid online order, or a cash order paid before delivery. */
async function startPayment(req, attempt) {
  const order = await refreshStatus(await ownOrder(req));
  if (!canPayOnline(order)) throw new HttpError(409, 'This order cannot be paid online now');
  order.payment.switchTo = order.payment.method === attempt.kind ? undefined : attempt.kind;
  order.payment.attempt = attempt;
  await order.save();
}

/** Ends an attempt with its result. A failed payment leaves the order unpaid, so the customer can retry. */
async function settle(order) {
  const { outcome, label } = order.payment.attempt;
  order.payment.attempt = undefined;
  if (outcome !== 'success') {
    order.payment.switchTo = undefined;
    await order.save();
    throw new HttpError(402, failureMessage(outcome));
  }
  order.payment.instrument = label;
  applyPayment(order, transactionId());
  await order.save();
  return { status: 'paid', order };
}

/** Clears an expired attempt and reports it. */
async function expire(order, message) {
  order.payment.attempt = undefined;
  order.payment.switchTo = undefined;
  await order.save();
  throw new HttpError(402, message);
}

router.post('/:number/pay/upi', payLimiter, async (req, res) => {
  const attempt = startUpi(req.body?.vpa);
  await startPayment(req, attempt);
  res.json({ status: 'pending', label: attempt.label, expiresAt: attempt.expiresAt });
});

router.post('/:number/pay/card', payLimiter, async (req, res) => {
  const attempt = startCard(req.body);
  await startPayment(req, attempt);
  res.json({ status: 'otp_required', label: attempt.label });
});

router.post('/:number/pay/otp', payLimiter, async (req, res) => {
  const order = await ownOrder(req);
  const attempt = order.payment.attempt;
  if (!attempt || attempt.kind !== 'card') throw new HttpError(409, 'No card payment is waiting for an OTP');
  if (attempt.expiresAt < Date.now()) return expire(order, 'The payment session expired. Please try again.');
  if (!otpMatches(req.body?.otp)) {
    attempt.otpTries += 1;
    if (attempt.otpTries >= MAX_OTP_TRIES) return expire(order, 'Too many incorrect OTPs. The payment was cancelled.');
    await order.save();
    const left = MAX_OTP_TRIES - attempt.otpTries;
    throw new HttpError(400, `Incorrect OTP. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
  }
  res.json(await settle(order));
});

/** Polled while the customer approves a UPI request in their app. */
router.get('/:number/pay/status', async (req, res) => {
  const order = await ownOrder(req);
  const attempt = order.payment.attempt;
  if (!attempt) {
    if (order.payment.gatewayPaymentId) return res.json({ status: 'paid', order });
    throw new HttpError(409, 'No payment is in progress');
  }
  if (attempt.kind !== 'upi') return res.json({ status: 'otp_required' });
  if (attempt.expiresAt < Date.now()) return expire(order, failureMessage('expired'));
  if (attempt.readyAt > Date.now()) return res.json({ status: 'pending' });
  res.json(await settle(order));
});

router.get('/', async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30);
  res.json(await Promise.all(orders.map(refreshStatus)));
});

router.get('/:number', async (req, res) => res.json(await refreshStatus(await ownOrder(req))));

router.post('/:number/cancel', async (req, res) => {
  const order = await refreshStatus(await ownOrder(req));
  // Conditional update so a repeated request cannot refund coins twice.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: trusted({ $in: ['awaiting_payment', 'placed'] }) },
    {
      status: 'cancelled',
      ...(order.payment.status === 'paid' && { 'payment.status': 'refund_due' }),
      $unset: { 'payment.attempt': 1, 'payment.switchTo': 1 }, // stop a payment in progress
    },
    { new: true },
  );
  if (!updated) throw new HttpError(409, 'The kitchen has started, so this order can no longer be cancelled');
  if (updated.bill.coinsUsed) await User.updateOne({ _id: req.user._id }, { $inc: { coins: updated.bill.coinsUsed } });
  res.json(updated);
});

export default router;
