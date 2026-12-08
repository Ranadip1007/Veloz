import { Router } from 'express';
import mongoose from 'mongoose';
import { Dish, Coupon, Review, Order } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';

const router = Router();
const { trusted } = mongoose;
const BASE_ETA = 10;

const LISTED = { removed: trusted({ $ne: true }) };
router.get('/menu', async (_req, res) => res.json(await Dish.find(LISTED).sort({ position: 1 })));

// The delivery estimate grows with the number of orders the kitchen is handling.
router.get('/kitchen', async (_req, res) => {
  const active = await Order.countDocuments({
    status: trusted({ $in: ['placed', 'preparing'] }),
    createdAt: trusted({ $gte: new Date(Date.now() - 45 * 60_000) }),
  });
  res.json({ etaMins: Math.min(25, BASE_ETA + Math.floor(active / 4) * 2), busy: active >= 8 });
});

// "Decide for me": picks for a mood within a budget, shuffled for variety.
router.get('/recommend', async (req, res) => {
  const filter = { ...LISTED, available: true, price: trusted({ $lte: Number(req.query.budget) || 300 }) };
  if (req.query.diet === 'veg') filter.isVeg = true;
  if (req.query.mood) filter.moods = String(req.query.mood);
  const pool = await Dish.find(filter);
  const picks = pool.map((d) => ({ d, score: Math.random() + (d.bestseller ? 0.35 : 0) }))
    .sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.d);
  res.json(picks);
});

router.get('/coupons', async (_req, res) => res.json(await Coupon.find({ active: true })));

router.get('/dishes/:id/reviews', async (req, res) => {
  res.json(await Review.find({ dish: req.params.id }).sort({ createdAt: -1 }).limit(10).select('userName rating comment createdAt'));
});

// Whether the signed-in user may review this dish: only after it was delivered to them, and only once.
router.get('/dishes/:id/review-eligibility', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Dish not found');
  const [ordered, reviewed] = await Promise.all([
    Order.exists({ user: req.user._id, 'items.dish': req.params.id, status: 'delivered' }),
    Review.exists({ user: req.user._id, dish: req.params.id }),
  ]);
  res.json({ canReview: Boolean(ordered) && !reviewed, reviewed: Boolean(reviewed) });
});

router.post('/dishes/:id/reviews', requireAuth, async (req, res) => {
  const dish = await Dish.findById(req.params.id);
  if (!dish) throw new HttpError(404, 'Dish not found');
  const rating = Math.round(Number(req.body?.rating));
  if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, 'Rating must be 1 to 5');
  const ordered = await Order.exists({ user: req.user._id, 'items.dish': dish._id, status: 'delivered' });
  if (!ordered) throw new HttpError(403, 'You can review a dish after it has been delivered to you');
  if (await Review.exists({ user: req.user._id, dish: dish._id })) throw new HttpError(409, 'You have already reviewed this dish');
  const review = await Review.create({
    dish: dish._id, user: req.user._id, userName: req.user.name,
    rating, comment: String(req.body?.comment || '').slice(0, 400),
  });
  const count = dish.ratingCount + 1;
  dish.rating = Math.round(((dish.rating * dish.ratingCount + rating) / count) * 10) / 10;
  dish.ratingCount = count;
  await dish.save();
  res.status(201).json(review);
});

export default router;
