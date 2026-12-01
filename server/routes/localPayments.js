// server/routes/localPayments.js
// Pakistani wallets: JazzCash (REST Mobile Wallet) and Easypaisa (hosted
// redirect). Mounted at /api/billing alongside billing.js. No keys in code:
// both gateways answer 503 until their env vars are set, and the client
// only offers gateways the server reports as configured (GET /packages).
// The customer's mobile number and CNIC digits are used once for the
// JazzCash call and are never stored, logged, or returned.
import { Router } from 'express';
import protect from '../middleware/auth.js';
import Payment from '../models/Payment.js';
import { CREDIT_PACKAGES, PKR_PACKS } from '../config/pricing.js';
import { grantPurchase } from '../utils/grantPurchase.js';
import { isJazzCashConfigured, chargeMobileWallet } from '../utils/jazzcash.js';
import { isEasypaisaConfigured, buildPaymentForm, verifyCallback, resolveEasypaisaCallback } from '../utils/easypaisa.js';
import asyncHandler from '../utils/asyncHandler.js';
import logger from '../utils/logger.js';

const router = Router();

const clientBaseUrl = () => (process.env.CLIENT_URL || 'https://verzo-ecru.vercel.app').replace(/\/$/, '');

// The callback URL must point at THIS server (Easypaisa posts to it), so it
// is built from the incoming request's own host — correct in every env with
// no extra variable to set. The user is redirected to the frontend after.
const apiBaseUrl = (req) => `${req.protocol}://${req.get('host')}`;

// 'T' + JazzCash datetime + 4 random letters/digits: unique per attempt,
// alphanumeric only (gateway-safe). Easypaisa refs use the 'EP' prefix.
const newTxnRef = (prefix) => {
  const now = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}${stamp}${rand}`;
};

// The PKR price for a plan, or null when the plan is unknown or its PKR
// price is still the 0 placeholder (Faizy has not set it yet).
const pkrPriceFor = (planId) => {
  const plan = CREDIT_PACKAGES[planId];
  const pkr = PKR_PACKS[planId];
  if (!plan || !pkr || !pkr.amountPkr || pkr.amountPkr <= 0) return null;
  return { plan, amountPkr: pkr.amountPkr, amountPaisa: pkr.amountPkr * 100 };
};

// ── JazzCash ─────────────────────────────────────────────────────────
router.post('/jazzcash/initiate', protect, asyncHandler(async (req, res) => {
  if (!isJazzCashConfigured()) {
    return res.status(503).json({ message: 'JazzCash payments are not available yet.' });
  }
  const { planId, mobileNumber, cnicLast6 } = req.body || {};
  const priced = pkrPriceFor(planId);
  if (!priced) return res.status(400).json({ message: 'Invalid plan or PKR price not set for this plan yet.' });
  const mobile = String(mobileNumber || '').replace(/[^0-9]/g, '');
  const cnic = String(cnicLast6 || '').replace(/[^0-9]/g, '');
  if (!/^03\d{9}$/.test(mobile)) return res.status(400).json({ message: 'Enter a valid JazzCash mobile number (03XXXXXXXXX).' });
  if (!/^\d{6}$/.test(cnic)) return res.status(400).json({ message: 'Enter the last 6 digits of your CNIC.' });

  const txnRefNo = newTxnRef('T');
  const payment = await Payment.create({
    user: req.user._id, gateway: 'jazzcash', gatewayTxnRef: txnRefNo, planId,
    amount: priced.amountPaisa, amountMinor: priced.amountPaisa, currency: 'pkr',
    status: 'pending', creditsAdded: priced.plan.credits,
  });

  let result;
  try {
    result = await chargeMobileWallet({
      amountPaisa: priced.amountPaisa, mobileNumber: mobile, cnicLast6: cnic,
      txnRefNo, billReference: txnRefNo,
      description: `Penlix ${priced.plan.name} — ${priced.plan.credits} credits`,
    });
  } catch (err) {
    await Payment.findByIdAndUpdate(payment._id, { $set: { status: 'failed' } });
    throw err;
  }
  if (!result.ok) {
    await Payment.findByIdAndUpdate(payment._id, { $set: { status: 'failed' } });
    return res.status(402).json({
      message: result.responseMessage || 'JazzCash payment was not completed.',
      responseCode: result.responseCode, gatewayTxnRef: txnRefNo,
    });
  }
  const { granted } = await grantPurchase({
    userId: req.user._id, planId, credits: priced.plan.credits, gateway: 'jazzcash',
    gatewayTxnRef: txnRefNo, amountMinor: priced.amountPaisa, currency: 'pkr',
  });
  return res.status(200).json({
    status: 'succeeded', credits: priced.plan.credits, creditsGranted: granted, gatewayTxnRef: txnRefNo,
  });
}));

// ── Easypaisa ────────────────────────────────────────────────────────
router.post('/easypaisa/initiate', protect, asyncHandler(async (req, res) => {
  if (!isEasypaisaConfigured()) {
    return res.status(503).json({ message: 'Easypaisa payments are not available yet.' });
  }
  const { planId } = req.body || {};
  const priced = pkrPriceFor(planId);
  if (!priced) return res.status(400).json({ message: 'Invalid plan or PKR price not set for this plan yet.' });

  const orderRefNum = newTxnRef('EP');
  await Payment.create({
    user: req.user._id, gateway: 'easypaisa', gatewayTxnRef: orderRefNum, planId,
    amount: priced.amountPaisa, amountMinor: priced.amountPaisa, currency: 'pkr',
    status: 'pending', creditsAdded: priced.plan.credits,
  });
  const { actionUrl, fields } = buildPaymentForm({
    amountPkr: priced.amountPkr,
    postBackURL: `${apiBaseUrl(req)}/api/billing/easypaisa/callback`,
    orderRefNum, storeId: process.env.EASYPAISA_STORE_ID,
  }, process.env.EASYPAISA_HASH_KEY);
  return res.status(201).json({ actionUrl, fields, orderRefNum });
}));

// Easypaisa posts the payment result here (form POST from the customer's
// browser — no auth: Easypaisa holds no Penlix session). The hash is
// verified BEFORE anything is trusted; a bad hash is logged and ignored.
// After processing, the customer is redirected to the Payment Success page,
// which checks the status via /easypaisa/status/:ref.
router.post('/easypaisa/callback', asyncHandler(async (req, res) => {
  const fields = req.body || {};
  const ref = fields.orderRefNumber || '';
  const doneUrl = `${clientBaseUrl()}/payment-success?gateway=easypaisa&ref=${encodeURIComponent(ref)}`;
  if (!verifyCallback(fields, process.env.EASYPAISA_HASH_KEY || '')) {
    logger.warn({ ref }, 'Easypaisa callback hash mismatch — ignoring');
    return res.status(200).json({ received: true });
  }
  const payment = await Payment.findOne({ gateway: 'easypaisa', gatewayTxnRef: ref });
  if (!payment) {
    logger.warn({ ref }, 'Easypaisa callback for unknown orderRefNumber');
    return res.redirect(303, doneUrl);
  }
  const outcome = resolveEasypaisaCallback({ responseCode: fields.responseCode, paymentMethod: fields.paymentMethod });
  if (outcome === 'failed') {
    await Payment.findByIdAndUpdate(payment._id, { $set: { status: 'failed' } });
  } else if (outcome === 'voucher-issued') {
    // First OTC callback: the voucher exists but no money moved yet. Mark
    // it so the SECOND '0000' callback is recognised as the payment.
    const first = await Payment.findOneAndUpdate(
      { _id: payment._id, voucherIssued: { $ne: true } },
      { $set: { voucherIssued: true } },
      { new: true },
    );
    if (!first) {
      await grantPurchase({
        userId: payment.user, planId: payment.planId, credits: payment.creditsAdded,
        gateway: 'easypaisa', gatewayTxnRef: ref,
        amountMinor: payment.amountMinor, currency: payment.currency,
      });
    }
  } else {
    await grantPurchase({
      userId: payment.user, planId: payment.planId, credits: payment.creditsAdded,
      gateway: 'easypaisa', gatewayTxnRef: ref,
      amountMinor: payment.amountMinor, currency: payment.currency,
    });
  }
  return res.redirect(303, doneUrl);
}));

// ── Status checks (Payment Success page) ─────────────────────────────
// Only the buyer may see their own row. creditsGranted is true only once
// the payment is 'succeeded' — a pending row means the money has not
// landed yet, and the page must say so instead of claiming the credits.
const localStatus = (gateway) => asyncHandler(async (req, res) => {
  const payment = await Payment.findOne({ gateway, gatewayTxnRef: req.params.ref, user: req.user._id });
  if (!payment) return res.status(404).json({ message: 'Payment not found.' });
  return res.status(200).json({
    gateway,
    status: payment.status,
    credits: payment.creditsAdded,
    planId: payment.planId || null,
    creditsGranted: payment.status === 'succeeded',
    voucherIssued: payment.voucherIssued,
  });
});
router.get('/jazzcash/status/:ref', protect, localStatus('jazzcash'));
router.get('/easypaisa/status/:ref', protect, localStatus('easypaisa'));

export default router;
