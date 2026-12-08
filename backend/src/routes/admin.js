import { Router } from 'express';
import mongoose from 'mongoose';
import { Order, Dish, User, ORDER_STATUSES } from '../models/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { awardCoins } from '../services/orders.js';
import { env } from '../config/env.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const TZ = 'Asia/Kolkata';
const DAY_MS = 86_400_000;
const LIVE = ['placed', 'preparing', 'picked_up', 'on_the_way', 'delivered'];
const dayKey = (d) => d.toLocaleDateString('en-CA', { timeZone: TZ });
const sumOf = (field) => ({ $sum: { $ifNull: [field, 0] } });

/** Money fields summed per group, shared by the period totals and the daily series. */
const MONEY = {
  orders: { $sum: 1 },
  gmv: sumOf('$bill.total'),
  subtotal: sumOf('$bill.subtotal'),
  deliveryFee: sumOf('$bill.deliveryFee'),
  platformFee: sumOf('$bill.platformFee'),
  taxes: sumOf('$bill.taxes'),
  tips: sumOf('$bill.tip'),
  discount: sumOf('$bill.discount'),
  coins: sumOf('$bill.coinsUsed'),
  online: sumOf({ $cond: [{ $eq: ['$payment.method', 'cod'] }, 0, '$bill.total'] }),
};

/**
 * The business model. GST is passed to the government and tips to riders, so neither is revenue.
 * Net revenue = food sales − discounts − coins redeemed + delivery and platform fees.
 * Contribution = net revenue − food cost − packaging − rider payouts − payment-gateway fees.
 */
function economics(t, b) {
  const netRevenue = t.subtotal - t.discount - t.coins + t.deliveryFee + t.platformFee;
  const foodCost = Math.round((t.subtotal * b.foodCostPct) / 100);
  const packaging = t.orders * b.packagingPerOrder;
  const riders = t.orders * b.riderPayoutPerOrder;
  const gateway = Math.round((t.online * b.gatewayFeePct) / 100);
  const contribution = netRevenue - foodCost - packaging - riders - gateway;
  return { netRevenue, foodCost, packaging, riders, gateway, contribution };
}

const EMPTY = { orders: 0, gmv: 0, subtotal: 0, deliveryFee: 0, platformFee: 0, taxes: 0, tips: 0, discount: 0, coins: 0, online: 0 };

router.get('/stats', async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const b = env.business;
  const now = new Date();
  const since = new Date(now.getTime() - days * DAY_MS);
  const prevSince = new Date(since.getTime() - days * DAY_MS);
  const inRange = (from, to = now) => ({ createdAt: { $gte: from, $lt: to } });
  const live = (from, to) => ({ $match: { status: { $in: LIVE }, ...inRange(from, to) } });

  const [cur, prev, daily, heat, byMethod, byStatus, topDishes, categories, buyers, prevBuyers, newCustomers, totalCustomers, soldOut, recent] = await Promise.all([
    Order.aggregate([live(since), { $group: { _id: null, ...MONEY } }]),
    Order.aggregate([live(prevSince, since), { $group: { _id: null, ...MONEY } }]),
    Order.aggregate([live(since), { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, ...MONEY } }]),
    Order.aggregate([live(since), { $group: { _id: { d: { $dayOfWeek: { date: '$createdAt', timezone: TZ } }, h: { $hour: { date: '$createdAt', timezone: TZ } } }, n: { $sum: 1 } } }]),
    Order.aggregate([live(since), { $group: { _id: '$payment.method', orders: { $sum: 1 }, value: sumOf('$bill.total') } }, { $sort: { value: -1 } }]),
    Order.aggregate([{ $match: { status: { $ne: 'awaiting_payment' }, ...inRange(since) } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.aggregate([live(since), { $unwind: '$items' }, { $group: { _id: '$items.name', sold: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } }, { $sort: { revenue: -1 } }, { $limit: 8 }]),
    Order.aggregate([
      live(since), { $unwind: '$items' },
      { $lookup: { from: 'dishes', localField: 'items.dish', foreignField: '_id', as: 'dish' } },
      { $group: { _id: { $ifNull: [{ $first: '$dish.category' }, 'Other'] }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }, sold: { $sum: '$items.quantity' } } },
      { $sort: { revenue: -1 } },
    ]),
    Order.aggregate([live(since), { $group: { _id: '$user', n: { $sum: 1 } } }, { $group: { _id: null, active: { $sum: 1 }, repeat: { $sum: { $cond: [{ $gte: ['$n', 2] }, 1, 0] } } } }]),
    Order.aggregate([live(prevSince, since), { $group: { _id: '$user', n: { $sum: 1 } } }, { $group: { _id: null, active: { $sum: 1 }, repeat: { $sum: { $cond: [{ $gte: ['$n', 2] }, 1, 0] } } } }]),
    User.countDocuments({ role: 'user', createdAt: mongoose.trusted({ $gte: since }) }),
    User.countDocuments({ role: 'user' }),
    Dish.countDocuments({ available: false, removed: mongoose.trusted({ $ne: true }) }),
    Order.find({ status: mongoose.trusted({ $ne: 'awaiting_payment' }) }).sort({ createdAt: -1 }).limit(6).select('orderNumber status bill.total payment.method createdAt items.name items.quantity'),
  ]);

  const t = cur[0] || EMPTY;
  const p = prev[0] || EMPTY;
  const e = economics(t, b);
  const pe = economics(p, b);
  const statusCount = Object.fromEntries(byStatus.map((s) => [s._id, s.n]));
  const placed = byStatus.reduce((n, s) => n + s.n, 0);
  const rate = (x, of) => (of ? Math.round((x / of) * 1000) / 10 : 0);
  const buy = buyers[0] || { active: 0, repeat: 0 };
  const prevBuy = prevBuyers[0] || { active: 0, repeat: 0 };

  // Every day in the range, including days with no orders, so the chart's time axis is honest.
  const byDay = new Map(daily.map((d) => [d._id, d]));
  const series = Array.from({ length: days }, (_, i) => {
    const key = dayKey(new Date(now.getTime() - (days - 1 - i) * DAY_MS));
    const d = byDay.get(key) || EMPTY;
    const de = economics(d, b);
    return { date: key, orders: d.orders, revenue: de.netRevenue, contribution: de.contribution };
  });

  const fixedCosts = Math.round((b.fixedCostsMonthly * days) / 30);
  const per = (x) => (t.orders ? Math.round(x / t.orders) : 0);
  const cmPerOrder = per(e.contribution);

  res.json({
    days,
    assumptions: b,
    kpis: {
      netRevenue: { value: e.netRevenue, prev: pe.netRevenue },
      gmv: { value: t.gmv, prev: p.gmv },
      orders: { value: t.orders, prev: p.orders },
      aov: { value: per(t.gmv), prev: p.orders ? Math.round(p.gmv / p.orders) : 0 },
      contribution: { value: e.contribution, prev: pe.contribution },
      marginPct: { value: rate(e.contribution, e.netRevenue), prev: rate(pe.contribution, pe.netRevenue) },
      activeCustomers: { value: buy.active, prev: prevBuy.active },
      repeatRate: { value: rate(buy.repeat, buy.active), prev: rate(prevBuy.repeat, prevBuy.active) },
    },
    customers: { total: totalCustomers, new: newCustomers },
    ops: { cancelRate: rate(statusCount.cancelled || 0, placed), cancelled: statusCount.cancelled || 0, inProgress: ['placed', 'preparing', 'picked_up', 'on_the_way'].reduce((n, s) => n + (statusCount[s] || 0), 0), soldOut },
    // One average order, from food sales down to what the business keeps.
    unit: {
      food: per(t.subtotal),
      discounts: -per(t.discount + t.coins),
      fees: per(t.deliveryFee + t.platformFee),
      foodCost: -per(e.foodCost),
      packaging: t.orders ? -b.packagingPerOrder : 0,
      rider: t.orders ? -b.riderPayoutPerOrder : 0,
      gateway: -per(e.gateway),
      contribution: cmPerOrder,
    },
    pnl: {
      gmv: t.gmv, taxes: t.taxes, tips: t.tips, discount: t.discount, coins: t.coins,
      foodSales: t.subtotal, fees: t.deliveryFee + t.platformFee, ...e, fixedCosts,
      operatingProfit: e.contribution - fixedCosts,
      breakEvenOrdersPerDay: cmPerOrder > 0 ? Math.ceil(b.fixedCostsMonthly / 30 / cmPerOrder) : null,
      ordersPerDay: Math.round((t.orders / days) * 10) / 10,
    },
    series,
    heat: heat.map((h) => ({ day: h._id.d - 1, hour: h._id.h, n: h.n })), // day: 0 = Sunday
    byMethod,
    topDishes,
    categories,
    recent,
  });
});

// Newest first, optionally narrowed to one status ('active' = still being prepared or delivered) or an order number.
router.get('/orders', async (req, res) => {
  const filter = {};
  const status = String(req.query.status || '');
  if (status === 'active') filter.status = mongoose.trusted({ $in: ['placed', 'preparing', 'picked_up', 'on_the_way'] });
  else if (ORDER_STATUSES.includes(status)) filter.status = status;
  const q = String(req.query.q || '').trim().slice(0, 30);
  if (q) filter.orderNumber = mongoose.trusted({ $regex: q.replace(/[^a-z0-9]/gi, ''), $options: 'i' });
  res.json(await Order.find(filter).sort({ createdAt: -1 }).limit(100).populate('user', 'name email'));
});

router.patch('/orders/:id', async (req, res) => {
  const status = req.body?.status;
  if (!ORDER_STATUSES.includes(status) || status === 'awaiting_payment') throw new HttpError(400, 'Invalid status');
  const order = await Order.findById(req.params.id);
  if (!order) throw new HttpError(404, 'Order not found');
  if (['cancelled', 'delivered', 'awaiting_payment'].includes(order.status)) throw new HttpError(409, 'This order can no longer be changed');
  order.status = status;
  order.manualStatus = true;
  if (status === 'delivered') {
    if (order.payment.method === 'cod') order.payment.status = 'paid';
    await awardCoins(order);
  }
  if (status === 'cancelled') {
    if (order.payment.status === 'paid') order.payment.status = 'refund_due';
    if (order.bill.coinsUsed) await User.updateOne({ _id: order.user }, { $inc: { coins: order.bill.coinsUsed } });
  }
  await order.save();
  res.json(order);
});

const NOT_REMOVED = { removed: mongoose.trusted({ $ne: true }) };
const MEALS = ['B', 'L', 'S', 'D'];
const MOODS = ['comfort', 'light', 'spicy', 'sweet', 'party'];

router.get('/dishes', async (_req, res) => res.json(await Dish.find(NOT_REMOVED).sort({ position: 1 })));

/** Checks a full dish from the add/edit form. Returns clean fields or throws a readable 400. */
function dishFields(body = {}) {
  const text = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
  const int = (v, min, max, label) => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${label} must be between ${min} and ${max}`);
    return n;
  };
  const name = text(body.name, 80);
  const category = text(body.category, 40);
  if (name.length < 2) throw new HttpError(400, 'Enter a dish name');
  if (category.length < 2) throw new HttpError(400, 'Choose or type a category');
  const image = text(body.image, 500);
  if (image && !/^https:\/\/\S+$/i.test(image)) throw new HttpError(400, 'Photo must be an https:// image link');
  const meals = [...new Set((Array.isArray(body.meals) ? body.meals : []).filter((m) => MEALS.includes(m)))];
  const moods = [...new Set((Array.isArray(body.moods) ? body.moods : []).filter((m) => MOODS.includes(m)))];
  return {
    name, category, image,
    description: text(body.description, 300),
    price: int(body.price, 1, 10000, 'Price'),
    calories: int(body.calories ?? 0, 0, 5000, 'Calories'),
    protein: int(body.protein ?? 0, 0, 300, 'Protein'),
    spice: int(body.spice ?? 0, 0, 3, 'Spice'),
    isVeg: body.isVeg === true,
    isHealthy: body.isHealthy === true,
    bestseller: body.bestseller === true,
    isNewLaunch: body.isNewLaunch === true,
    isSignature: body.isSignature === true,
    available: body.available !== false,
    meals: meals.length ? meals : ['L', 'D'],
    moods: moods.length ? moods : ['comfort'],
  };
}

router.post('/dishes', async (req, res) => {
  const fields = dishFields(req.body);
  const same = await Dish.findOne({ name: fields.name });
  if (same && !same.removed) throw new HttpError(409, 'A dish with that name already exists');
  // New dishes go to the end of their category; a brand-new category appears after the others.
  const last = await Dish.findOne(NOT_REMOVED).sort({ position: -1 }).select('position');
  const inCategory = await Dish.findOne({ ...NOT_REMOVED, category: fields.category }).sort({ position: -1 }).select('position');
  const position = inCategory ? inCategory.position + 0.001 : (last?.position ?? 0) + 1;
  if (same) {
    // Re-adding a dish that was removed earlier: bring it back with the new details.
    Object.assign(same, fields, { removed: false, position });
    await same.save();
    return res.status(201).json(same);
  }
  res.status(201).json(await Dish.create({ ...fields, position, rating: 0, ratingCount: 0 }));
});

router.put('/dishes/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid dish');
  const fields = dishFields(req.body);
  const dish = await Dish.findOne({ _id: req.params.id, ...NOT_REMOVED });
  if (!dish) throw new HttpError(404, 'Dish not found');
  if (fields.name !== dish.name && (await Dish.exists({ name: fields.name }))) throw new HttpError(409, 'A dish with that name already exists');
  if (fields.category !== dish.category) {
    const inCategory = await Dish.findOne({ ...NOT_REMOVED, category: fields.category }).sort({ position: -1 }).select('position');
    const last = await Dish.findOne(NOT_REMOVED).sort({ position: -1 }).select('position');
    dish.position = inCategory ? inCategory.position + 0.001 : (last?.position ?? 0) + 1;
  }
  Object.assign(dish, fields);
  await dish.save();
  res.json(dish);
});

router.patch('/dishes/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid dish');
  const update = {};
  if (typeof req.body?.available === 'boolean') update.available = req.body.available;
  if (Number(req.body?.price) >= 1) update.price = Math.min(10000, Math.round(Number(req.body.price)));
  const dish = await Dish.findOneAndUpdate({ _id: req.params.id, ...NOT_REMOVED }, update, { new: true });
  if (!dish) throw new HttpError(404, 'Dish not found');
  res.json(dish);
});

router.delete('/dishes/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid dish');
  const dish = await Dish.findOneAndUpdate({ _id: req.params.id, ...NOT_REMOVED }, { removed: true, available: false }, { new: true });
  if (!dish) throw new HttpError(404, 'Dish not found');
  res.json({ ok: true, name: dish.name });
});

export default router;
