// server/config/pricing.js (NEW)
// Single source of truth for Penlix pricing. The live Pricing page and both
// Stripe flows read from here — never hardcode a price or credit amount
// anywhere else. Amounts are in cents (Stripe convention).
// Decided by Faizy 2026-11-25: the .99 packages win over the old
// Pro $10 = 100 / Enterprise $40 = 500 page values.

export const FREE_SIGNUP_CREDITS = 20;

export const CREDIT_PACKAGES = {
  starter: { id: 'starter', name: 'Starter', amount: 499, credits: 50 },
  growth: { id: 'growth', name: 'Growth', amount: 999, credits: 120, popular: true },
  pro: { id: 'pro', name: 'Pro', amount: 1999, credits: 300 },
};

// Maps a credit package to the subscription tier it grants. Any purchase
// moves the buyer off the `free` tier, so the daily free-credit reset
// (which only tops up `free` users) never treats purchased credits as a
// free allowance. Adjust the mapping here when the paid tiers change.
export const SUBSCRIPTION_FOR_PACKAGE = { starter: 'basic', growth: 'basic', pro: 'pro' };

export const formatPrice = (amountCents) => `$${(amountCents / 100).toFixed(2)}`;

// PKR prices for the same three packs, charged through JazzCash / Easypaisa
// (whole rupees; JazzCash converts to paisa, Easypaisa takes rupees).
// TODO (Faizy): set the real PKR price per pack. They are 0 until then, and
// local checkout refuses to start while a pack's PKR price is 0 — so nobody
// can ever pay a placeholder price. Filling them in later is a 3-number
// change, here and nowhere else.
export const PKR_PACKS = {
  starter: { id: 'starter', amountPkr: 0 },
  growth: { id: 'growth', amountPkr: 0 },
  pro: { id: 'pro', amountPkr: 0 },
};

export const formatPkr = (amountPkr) => `Rs ${Number(amountPkr || 0).toLocaleString('en-PK')}`;
