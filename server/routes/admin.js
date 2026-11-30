import { Router } from 'express';
import mongoose from 'mongoose';
import protect from '../middleware/auth.js';
import isAdmin from '../middleware/isAdmin.js';
import User from '../models/User.js';
import Credit from '../models/Credit.js';
import Context from '../models/Context.js';
import { generateEmbedding } from '../utils/embeddings.js';
import Content from '../models/Content.js';
import { getDeleteBlockReason } from '../utils/adminDelete.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
router.use(protect, isAdmin);

// Admin credit adjustments must be a finite, non-zero number within
// -1000..1000. Pure, so it is unit-testable without a database.
export const validateCreditAdjustment = (credits) => {
  if (typeof credits !== 'number' || !Number.isFinite(credits)) return 'credits must be a finite number';
  if (credits === 0) return 'credits must not be zero';
  if (credits < -1000 || credits > 1000) return 'credits must be between -1000 and 1000';
  return null;
};

// A deduction is a 'usage' record, a grant is a 'bonus' — never a bonus
// with a negative amount. The signed amount is stored as-is.
const creditLog = (credits, description) => ({
  amount: credits,
  type: credits > 0 ? 'bonus' : 'usage',
  description: `${description}: ${credits > 0 ? '+' : ''}${credits} credits`,
});

// Stats overview
router.get('/stats', asyncHandler(async (req, res) => {
  const [userCount, contextCount, totalGenerations, users] = await Promise.all([
    User.countDocuments(),
    Context.countDocuments(),
    Content.countDocuments(),
    User.find().select('credits'),
  ]);
  const totalCredits = users.reduce((sum, u) => sum + (u.credits || 0), 0);
  res.status(200).json({ userCount, totalCredits, contextCount, totalGenerations });
}));

// Activity feed date filter — only these ranges are accepted; anything
// else is rejected so a bad query can never widen the feed silently.
// Pure, so it is unit-testable without a database.
export const ACTIVITY_DAY_RANGES = [3, 7, 15, 30];
export const parseActivityDays = (days) => {
  if (days === undefined || days === null || days === '') return { days: null };
  const n = Number(days);
  if (!Number.isInteger(n) || !ACTIVITY_DAY_RANGES.includes(n)) return { error: 'days must be one of 3, 7, 15, 30' };
  return { days: n };
};

// Recent activity feed
router.get('/activity', asyncHandler(async (req, res) => {
  const { days, error } = parseActivityDays(req.query.days);
  if (error) return res.status(400).json({ message: error });
  const filter = days ? { createdAt: { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) } } : {};
  const activity = await Content.find(filter)
    .sort({ createdAt: -1 })
    .limit(20)
    .populate('user', 'name email')
    .select('type prompt language createdAt user');
  res.status(200).json(activity);
}));

// User list
router.get('/users', asyncHandler(async (req, res) => {
  const users = await User.find()
    .select('name email credits isAdmin subscription createdAt')
    .sort({ createdAt: -1 });
  res.status(200).json(users);
}));

// Adjust user credits by ID
router.put('/users/:id/credits', asyncHandler(async (req, res) => {
  const { credits } = req.body;
  const error = validateCreditAdjustment(credits);
  if (error) return res.status(400).json({ message: error });
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $inc: { credits } },
    { new: true }
  ).select('name email credits');
  if (!user) return res.status(404).json({ message: 'User not found' });
  await Credit.create({ user: user._id, ...creditLog(credits, 'Admin adjustment') });
  res.status(200).json({ message: 'Credits updated', user });
}));

// Delete a user (and their content + credit records, so no orphans remain).
// Safeguards (see utils/adminDelete.js): an admin cannot delete their own
// account, and no admin account can be deleted. Returns the deleted email.
router.delete('/users/:id', asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: 'User not found' });
  }
  const target = await User.findById(req.params.id).select('email isAdmin');
  const block = getDeleteBlockReason({ requesterId: req.user?._id, target });
  if (block) return res.status(block.status).json({ message: block.message });
  await Promise.all([
    Content.deleteMany({ user: target._id }),
    Credit.deleteMany({ user: target._id }),
  ]);
  await User.findByIdAndDelete(target._id);
  res.status(200).json({ message: 'User deleted', email: target.email });
}));

// Grant credits by email
router.post('/grant-credits', asyncHandler(async (req, res) => {
  const { email, credits } = req.body;
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ message: 'Valid email and non-zero credits required' });
  }
  const error = validateCreditAdjustment(credits);
  if (error) return res.status(400).json({ message: error });
  // Temporary cap until payments rework the grant flow: max 20 per grant.
  if (Math.abs(credits) > 20) {
    return res.status(400).json({ message: 'Max 20 credits per grant' });
  }
  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase().trim() },
    { $inc: { credits } },
    { new: true }
  ).select('name email credits');
  if (!user) return res.status(404).json({ message: 'No user found with that email' });
  await Credit.create({ user: user._id, ...creditLog(credits, 'Admin grant by email') });
  res.status(200).json({ message: `Granted ${credits} credits to ${user.email}`, user });
}));

// RAG context management
router.get('/contexts', asyncHandler(async (req, res) => {
  const contexts = await Context.find().sort({ createdAt: -1 });
  res.status(200).json(contexts);
}));

router.post('/contexts', asyncHandler(async (req, res) => {
  const { title, keywords, information } = req.body;
  if (!title || !information) return res.status(400).json({ message: 'title and information are required' });
  const embedding = await generateEmbedding(information);
  const context = await Context.create({ title, keywords: keywords || [], information, embedding: embedding || undefined });
  res.status(201).json({ ...context.toObject(), embedding: undefined });
}));

router.delete('/contexts/:id', asyncHandler(async (req, res) => {
  await Context.findByIdAndDelete(req.params.id);
  res.status(200).json({ message: 'Context deleted' });
}));

export default router;
