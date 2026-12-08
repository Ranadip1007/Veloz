/**
 * Fills the database with 90 days of SAMPLE customers and orders so the admin dashboard has
 * something to show before real orders arrive. Every sample customer uses the
 * @demo.veloz.local email domain, which is how they are found again and removed.
 *
 *   npm run seed:demo            add sample data (replaces earlier sample data)
 *   npm run seed:demo -- --clear remove sample data only
 *
 * Refuses to run when NODE_ENV=production.
 */
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { Coupon, Dish, Order, User } from '../models/index.js';
import { computeBill } from '../services/pricing.js';

const DOMAIN = '@demo.veloz.local';
const DAYS = 90;
const NAMES = ['Aarav', 'Ishita', 'Rohan', 'Priya', 'Arjun', 'Meera', 'Kabir', 'Ananya', 'Vivaan', 'Diya', 'Aditya', 'Sneha', 'Reyansh', 'Tanvi', 'Dev', 'Riya', 'Kian', 'Pooja', 'Arnav', 'Neha'];
const AREAS = ['Salt Lake', 'New Town', 'Park Street', 'Ballygunge', 'Gariahat', 'Behala', 'Dum Dum', 'Howrah'];
// Share of the day's orders placed in each hour (lunch and dinner peaks).
const HOURS = [0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 3, 4, 9, 11, 8, 4, 3, 4, 6, 10, 12, 10, 6, 2];

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (list) => list[Math.floor(rand() * list.length)];
const weighted = (weights) => {
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  return weights.findIndex((w) => (r -= w) < 0);
};

async function clear() {
  const users = await User.find({ email: mongoose.trusted({ $regex: `${DOMAIN.replace(/\./g, '\\.')}$` }) }).select('_id');
  const ids = users.map((u) => u._id);
  const { deletedCount } = await Order.deleteMany({ user: mongoose.trusted({ $in: ids }) });
  await User.deleteMany({ _id: mongoose.trusted({ $in: ids }) });
  console.log(`Removed ${ids.length} sample customers and ${deletedCount} sample orders`);
}

async function fill() {
  const dishes = await Dish.find({ available: true, removed: mongoose.trusted({ $ne: true }) });
  if (!dishes.length) throw new Error('No dishes found. Start the server once (or run npm run seed) first.');
  const coupons = await Coupon.find({ active: true });
  const now = Date.now();

  // Customers join over the period, so "new customers" and repeat rate behave like a growing business.
  const unusable = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 8);
  const customers = Array.from({ length: 400 }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(),
    name: `${pick(NAMES)} ${String.fromCharCode(65 + (i % 26))}.`,
    email: `customer${i + 1}${DOMAIN}`,
    passwordHash: unusable,
    role: 'user',
    coins: 100,
    favorites: [], addresses: [], calorieGoal: 2000,
    createdAt: new Date(now - (DAYS - Math.floor((i / 400) ** 1.3 * DAYS)) * 86_400_000),
    updatedAt: new Date(),
    __v: 0,
  }));
  await User.collection.insertMany(customers);

  const orders = [];
  for (let day = DAYS - 1; day >= 0; day--) {
    const date = new Date(now - day * 86_400_000);
    const weekend = [0, 5, 6].includes(date.getDay());
    const growth = 6 + ((DAYS - day) / DAYS) * 22; // about 6 orders a day rising to 28
    const count = Math.round(growth * (weekend ? 1.35 : 1) * (0.8 + rand() * 0.4));
    const joined = customers.filter((c) => c.createdAt.getTime() <= date.getTime());
    if (!joined.length) continue;
    for (let n = 0; n < count; n++) {
      const at = new Date(date);
      at.setHours(weighted(HOURS), Math.floor(rand() * 60), Math.floor(rand() * 60), 0);
      if (at.getTime() > now) continue;
      // Earlier customers are regulars: they order more often.
      const customer = joined[Math.floor(rand() ** 1.6 * joined.length)];
      const lines = new Map();
      const size = weighted([45, 35, 15, 5]) + 1;
      for (let k = 0; k < size; k++) {
        const d = pick(dishes);
        const line = lines.get(String(d._id)) || { dish: d._id, name: d.name, price: d.price, quantity: 0, isVeg: d.isVeg, image: d.image, calories: d.calories };
        line.quantity += rand() < 0.2 ? 2 : 1;
        lines.set(String(d._id), line);
      }
      const items = [...lines.values()];
      const coupon = rand() < 0.22 ? pick(coupons) : null;
      const bill = computeBill({ items, coupon, tip: rand() < 0.3 ? pick([10, 20, 30, 50]) : 0, coins: rand() < 0.15 ? 40 : 0 });
      const method = ['upi', 'upi', 'upi', 'card', 'cod', 'cod'][Math.floor(rand() * 6)];
      const cancelled = rand() < 0.05;
      const recent = now - at.getTime() < 40 * 60_000;
      orders.push({
        orderNumber: `VZS${at.getTime().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        user: customer._id,
        items,
        address: { tag: 'Home', line: `${10 + Math.floor(rand() * 200)}, ${pick(AREAS)}, Kolkata`, landmark: '' },
        bill,
        couponCode: bill.discount ? coupon.code : undefined,
        instructions: '', noCutlery: rand() < 0.4,
        status: cancelled ? 'cancelled' : recent ? 'preparing' : 'delivered',
        manualStatus: true,
        confirmedAt: at,
        coinsAwarded: !cancelled && !recent,
        payment: { method, status: cancelled ? (method === 'cod' ? 'pending' : 'refund_due') : recent && method === 'cod' ? 'pending' : 'paid', demo: method !== 'cod' },
        createdAt: at,
        updatedAt: at,
        __v: 0,
      });
    }
  }
  // Written straight to the collection so the historical createdAt dates are kept.
  await Order.collection.insertMany(orders);
  console.log(`Added ${customers.length} sample customers and ${orders.length} sample orders over ${DAYS} days`);
}

if (env.isProd) {
  console.error('Refusing to add sample data in production.');
  process.exit(1);
}
await connectDB();
await clear();
if (!process.argv.includes('--clear')) await fill();
await mongoose.disconnect();
