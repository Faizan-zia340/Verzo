import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Which gateway took the money. Stripe rows predate this field (default).
  gateway: { type: String, enum: ['stripe', 'jazzcash', 'easypaisa'], default: 'stripe' },
  // Gateway-side transaction reference: Stripe payment_intent / session id,
  // JazzCash pp_TxnRefNo, Easypaisa orderRefNum. The atomic claim in
  // grantPurchase.js keys on { gateway, gatewayTxnRef }, so one purchase can
  // never credit twice no matter how often it is delivered.
  gatewayTxnRef: { type: String, required: true },
  // Stripe-only, kept so GET /billing/session/:id keeps working. Optional:
  // local gateways never set it (a unique index on it would reject every
  // local row as a duplicate null).
  stripePaymentIntentId: { type: String },
  amount: { type: Number, required: true },
  // Amount in the currency's minor unit (cents for USD, paisa for PKR).
  amountMinor: { type: Number },
  currency: { type: String, default: 'usd' },
  status: { type: String, enum: ['pending', 'succeeded', 'failed'], default: 'pending' },
  creditsAdded: { type: Number, default: 0 },
  // Credit package bought (starter/growth/pro) — needed at callback time to
  // apply the subscription tier. Null for rows created before this field.
  planId: { type: String },
  // Easypaisa OTC only: the first '0000' callback issues the voucher; the
  // second '0000' callback is the actual payment.
  voucherIssued: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

// Partial so legacy rows (created before gatewayTxnRef existed) can never
// block the index build: every row that HAS a reference is unique per
// gateway, which is all the claim in grantPurchase.js relies on.
paymentSchema.index(
  { gateway: 1, gatewayTxnRef: 1 },
  { unique: true, partialFilterExpression: { gatewayTxnRef: { $type: 'string' } } },
);

export default mongoose.model('Payment', paymentSchema);
