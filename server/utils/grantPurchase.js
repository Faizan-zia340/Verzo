// server/utils/grantPurchase.js
// Shared idempotent purchase grant for EVERY gateway (Stripe, JazzCash,
// Easypaisa). The atomic claim is a Payment row keyed by
// { gateway, gatewayTxnRef }: the FIRST delivery that claims the row is the
// only one that credits the buyer. A redelivery (Stripe webhook retry, a
// double Easypaisa callback) finds the row already 'succeeded' and grants
// nothing.
// Two claim paths, both atomic single-document updates:
//  - a 'pending' row (created at initiate) is flipped to 'succeeded';
//  - no row yet (Stripe checkout) is inserted once via upsert.
// A losing racer hits the compound unique index (11000) and is treated as
// a duplicate, not an error.
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import Credit from '../models/Credit.js';
import { SUBSCRIPTION_FOR_PACKAGE } from '../config/pricing.js';
import logger from './logger.js';

// `deps` exists so tests can pass fake models (same pattern as
// createCreditStore in utils/credits.js): production calls pass nothing.
export const grantPurchase = async ({
  userId, planId, credits, gateway, gatewayTxnRef,
  amountMinor, currency = 'usd', description, stripePaymentIntentId,
}, { PaymentModel = Payment, UserModel = User, CreditModel = Credit } = {}) => {
  if (!userId || !Number.isFinite(credits) || credits <= 0) {
    throw new Error('grantPurchase needs a userId and a positive credit amount');
  }
  if (!gateway || !gatewayTxnRef) {
    throw new Error('grantPurchase needs a gateway and gatewayTxnRef');
  }

  // 1) Flip a pending row to succeeded — only one caller can win this:
  // the filter excludes rows that are already 'succeeded'.
  const flipped = await PaymentModel.findOneAndUpdate(
    { gateway, gatewayTxnRef, status: { $ne: 'succeeded' } },
    { $set: { status: 'succeeded', creditsAdded: credits } },
    { new: true },
  );
  let payment = flipped;
  if (!flipped) {
    // 2) No pending row: insert once. updatedExisting === true (or a
    // 11000) means another delivery already granted this purchase.
    const doc = {
      user: userId, gateway, gatewayTxnRef,
      amount: amountMinor, amountMinor, currency,
      status: 'succeeded', creditsAdded: credits,
    };
    if (stripePaymentIntentId) doc.stripePaymentIntentId = stripePaymentIntentId;
    try {
      const res = await PaymentModel.findOneAndUpdate(
        { gateway, gatewayTxnRef },
        { $setOnInsert: doc },
        { upsert: true, new: true, includeResultMetadata: true },
      );
      if (res.lastErrorObject?.updatedExisting !== false) {
        return { granted: false, payment: res.value };
      }
      payment = res.value;
    } catch (err) {
      if (err.code === 11000) {
        logger.warn({ gateway, gatewayTxnRef }, 'duplicate purchase delivery (11000); not crediting again');
        return { granted: false, payment: await PaymentModel.findOne({ gateway, gatewayTxnRef }) };
      }
      throw err;
    }
  }

  // A purchase moves the buyer off the `free` tier (see
  // SUBSCRIPTION_FOR_PACKAGE). Without this the buyer stays `free` and
  // the daily reset would treat them as a free user. Unknown plan ids
  // leave the tier untouched — the credits still land.
  const tier = planId ? SUBSCRIPTION_FOR_PACKAGE[planId] : undefined;
  const userUpdate = { $inc: { credits } };
  if (tier) userUpdate.$set = { subscription: tier };

  await Promise.all([
    UserModel.findByIdAndUpdate(userId, userUpdate),
    CreditModel.create({
      user: userId,
      amount: credits,
      type: 'purchase',
      description: description || `${gateway} purchase — ${credits} credits purchased`,
    }),
  ]);
  return { granted: true, payment };
};

export default grantPurchase;
