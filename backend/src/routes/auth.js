import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { canSendMail, sendResetEmail } from '../services/mail.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, message: { message: 'Too many attempts. Try again later.' } });

export const publicUser = (u) => ({
  id: u._id, name: u.name, email: u.email, role: u.role, coins: u.coins,
  favorites: u.favorites, addresses: u.addresses, calorieGoal: u.calorieGoal,
});

router.post('/register', limiter, async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter your name and a valid email');
  if (password.length < 8 || password.length > 72) throw new HttpError(400, 'Password must be 8 to 72 characters');
  if (await User.exists({ email })) throw new HttpError(409, 'That email is already registered');
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 11) });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', limiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(String(req.body?.password || ''), user.passwordHash))) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

const resetLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 5, message: { message: 'Too many reset requests. Try again in 15 minutes.' } });
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const RESET_SENT = 'If an account exists for that email, a reset link is on its way. It expires in 30 minutes.';

router.post('/forgot-password', resetLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email');
  const user = await User.findOne({ email });
  // The same answer whether or not the account exists, so emails cannot be probed.
  if (!user) return res.json({ message: RESET_SENT });
  const token = crypto.randomBytes(32).toString('hex');
  user.resetTokenHash = sha256(token);
  user.resetTokenExpires = new Date(Date.now() + 30 * 60_000);
  await user.save();
  const link = `${env.appUrl}/reset-password?token=${token}`;
  await sendResetEmail(user.email, user.name, link);
  // Local development without email: hand the link back so the flow can be tested.
  res.json({ message: RESET_SENT, ...(!env.isProd && !canSendMail && { devResetUrl: link }) });
});

router.post('/reset-password', resetLimiter, async (req, res) => {
  const token = String(req.body?.token || '');
  const password = String(req.body?.password || '');
  if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(400, 'This reset link is invalid. Request a new one.');
  if (password.length < 8 || password.length > 72) throw new HttpError(400, 'Password must be 8 to 72 characters');
  const user = await User.findOne({ resetTokenHash: sha256(token), resetTokenExpires: mongoose.trusted({ $gt: new Date() }) });
  if (!user) throw new HttpError(400, 'This reset link has expired or was already used. Request a new one.');
  user.passwordHash = await bcrypt.hash(password, 11);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => res.json(publicUser(req.user)));

router.patch('/me', requireAuth, async (req, res) => {
  const { name, calorieGoal, addresses } = req.body || {};
  if (name !== undefined) req.user.name = String(name);
  if (calorieGoal !== undefined) req.user.calorieGoal = Number(calorieGoal);
  if (Array.isArray(addresses)) req.user.addresses = addresses.slice(0, 5);
  await req.user.save();
  res.json(publicUser(req.user));
});

router.post('/favorites/:dishId', requireAuth, async (req, res) => {
  const id = req.params.dishId;
  const has = req.user.favorites.some((f) => String(f) === id);
  if (has) req.user.favorites.pull(id);
  else req.user.favorites.push(id);
  await req.user.save();
  res.json(publicUser(req.user));
});

export default router;
