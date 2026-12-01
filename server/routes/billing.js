import { Router } from 'express';
import protect from '../middleware/auth.js';
import stripe from '../config/stripe.js';
import Payment from '../models/Payment.js';
import asyncHandler from '../utils/asyncHandler.js';
import logger from '../utils/logger.js';
import { CREDIT_PACKAGES, FREE_SIGNUP_CREDITS, PKR_PACKS } from '../config/pricing.js';
import { grantPurchase } from '../utils/grantPurchase.js';
import { isJazzCashConfigured } from '../utils/jazzcash.js';
import { isEasypaisaConfigured } from '../utils/easypaisa.js';

const router = Router();

const clientBaseUrl = () => (process.env.CLIENT_URL || 'https://verzo-ecru.vercel.app').replace(/\/$/, '');

router.post('/checkout', protect, asyncHandler(async (req, res) => {
  const { planId } = req.body;
  const plan = CREDIT_PACKAGES[planId];
  if (!plan) return res.status(400).json({ message: 'Invalid plan' });

  // Stripe keys are optional: without them there is no card checkout to
  // start. 503, not a generic 500 — the client offers JazzCash/Easypaisa.
  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(503).json({ message: 'Card payments are not available yet. Please try JazzCash or Easypaisa.' });
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: [
      {
        price_data: {
          currency: 'usd',
          unit_amount: plan.amount,
          product_data: { name: `${plan.name} — ${plan.credits} Credits` },
        },
        quantity: 1,
      },
    ],
    mode: 'payment',
    success_url: `${clientBaseUrl()}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientBaseUrl()}/pricing`,
    metadata: {
      userId: req.user._id.toString(),
      credits: plan.credits.toString(),
      planId,
    },
  });

  res.status(201).json({ url: session.url });
}));

// GET /api/billing/session/:id — verify a checkout session for the
// Payment Success page. Only the buyer (session metadata userId) may
// see it. creditsGranted is true only once the webhook has landed and
// created the Payment row — a paid session without that row means the
// credits are still processing, and the page must say so instead of
// claiming the credits arrived.
router.get('/session/:id', protect, asyncHandler(async (req, res) => {
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(req.params.id);
  } catch (err) {
    logger.warn({ sessionId: req.params.id, msg: (err.message || '').slice(0, 200) }, 'checkout session lookup failed');
    return res.status(502).json({ message: 'Could not verify your payment yet. Please check your Dashboard — your credits will appear shortly.' });
  }

  const meta = session.metadata || {};
  if (!meta.userId || meta.userId !== req.user._id.toString()) {
    return res.status(403).json({ message: 'This payment belongs to a different account.' });
  }

  const paymentIntentId = session.payment_intent || session.id;
  const payment = await Payment.findOne({ stripePaymentIntentId: paymentIntentId });
  const credits = parseInt(meta.credits, 10);

  res.status(200).json({
    status: session.status,
    paymentStatus: session.payment_status,
    credits: Number.isFinite(credits) ? credits : null,
    planId: meta.planId || null,
    creditsGranted: Boolean(payment && payment.status === 'succeeded'),
  });
}));

router.post('/webhook', asyncHandler(async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).json({ message: `Webhook error: ${err.message}` });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const { userId, credits, planId } = session.metadata || {};
    const amount = parseInt(credits, 10);
    if (!userId || !Number.isFinite(amount) || amount <= 0) {
      logger.warn({ session: session.id }, 'checkout.session.completed without usable metadata; skipping credit');
      return res.status(200).json({ received: true });
    }

    // Idempotent grant (see grantPurchase.js): a redelivery finds the row
    // already 'succeeded' and credits nothing. granted === false means
    // this session was already processed — still a 200, not an error.
    const { granted } = await grantPurchase({
      userId,
      planId,
      credits: amount,
      gateway: 'stripe',
      gatewayTxnRef: session.payment_intent || session.id,
      stripePaymentIntentId: session.payment_intent || session.id,
      amountMinor: session.amount_total,
      currency: session.currency || 'usd',
    });
    if (!granted) return res.status(200).json({ received: true }); // duplicate delivery
  }

  res.status(200).json({ received: true });
}));

// Public: the Pricing page reads its plans from here so the page can never
// disagree with the checkout code again. No auth — prices are public.
// `gateways` tells the client which payment methods are actually configured,
// so it never offers a gateway the server cannot take. `pkrPackages` carries
// the PKR prices for the local gateways (0 until Faizy sets them).
router.get('/packages', asyncHandler(async (req, res) => {
  res.status(200).json({
    freeCredits: FREE_SIGNUP_CREDITS,
    packages: Object.values(CREDIT_PACKAGES),
    gateways: {
      stripe: Boolean(process.env.STRIPE_SECRET_KEY),
      jazzcash: isJazzCashConfigured(),
      easypaisa: isEasypaisaConfigured(),
    },
    pkrPackages: Object.values(PKR_PACKS),
  });
}));

export default router;
