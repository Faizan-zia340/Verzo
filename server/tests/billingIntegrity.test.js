// server/tests/billingIntegrity.test.js (NEW)
// Tests the billing-integrity fixes with NO database: the same node:test +
// node:assert/strict pattern as server/tests/adminDeleteUser.test.js.
// The fake model below faithfully emulates MongoDB single-document atomic
// `findOneAndUpdate` semantics: the match + mutate happens synchronously
// inside one call (no await in between), exactly like the server-side atomic
// update — so two concurrent reserves genuinely race, and only one can win.
// What these tests do NOT cover (see PR description): live MongoDB
// concurrency, and the webhook handler wiring (importing the controller needs
// a Stripe key). Those are verified by code review + `node --check`.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createCreditStore } from '../utils/credits.js';
import { CREDIT_PACKAGES, FREE_SIGNUP_CREDITS, PKR_PACKS } from '../config/pricing.js';

// ── Minimal in-memory Mongoose stand-in ──────────────────────────────
// Supports: equality, $gte, $ne in filters; $inc, $set, $setOnInsert;
// upsert + includeResultMetadata ({ value, lastErrorObject.updatedExisting });
// create() with a simulated unique index on stripePaymentIntentId (11000).
const matchDoc = (doc, filter) =>
  Object.entries(filter).every(([key, cond]) => {
    const val = doc[key];
    if (cond && typeof cond === 'object') {
      if ('$gte' in cond) return typeof val === 'number' && val >= cond.$gte;
      if ('$ne' in cond) return val !== cond.$ne;
      return false;
    }
    return val === cond;
  });

const applyUpdate = (doc, update, isInsert) => {
  if (update.$inc) for (const [k, v] of Object.entries(update.$inc)) doc[k] = (doc[k] ?? 0) + v;
  if (update.$set) for (const [k, v] of Object.entries(update.$set)) doc[k] = v;
  if (isInsert && update.$setOnInsert) for (const [k, v] of Object.entries(update.$setOnInsert)) doc[k] = v;
};

const makeFakeModel = ({ uniqueKey = null } = {}) => {
  const docs = new Map(); // _id -> doc
  let seq = 0;
  const clone = (d) => (d ? JSON.parse(JSON.stringify(d)) : d);

  const findOneAndUpdate = (filter, update, options = {}) => {
    const found = [...docs.values()].find((d) => matchDoc(d, filter));
    if (found) {
      applyUpdate(found, update, false);
      const value = clone(found);
      return options.includeResultMetadata
        ? { value, lastErrorObject: { n: 1, updatedExisting: true } }
        : value;
    }
    if (!options.upsert) {
      return options.includeResultMetadata
        ? { value: null, lastErrorObject: { n: 0, updatedExisting: false } }
        : null;
    }
    const _id = `fake_${++seq}`;
    const doc = { _id };
    for (const [k, v] of Object.entries(filter)) if (typeof v !== 'object') doc[k] = v;
    applyUpdate(doc, update, true);
    docs.set(_id, doc);
    const value = clone(doc);
    return options.includeResultMetadata
      ? { value, lastErrorObject: { n: 1, updatedExisting: false, upserted: _id } }
      : value;
  };

  return {
    _docs: docs,
    findOne: (filter) => {
      const found = [...docs.values()].find((d) => matchDoc(d, filter));
      return found ? clone(found) : null;
    },
    findOneAndUpdate: (filter, update, options) =>
      Promise.resolve(findOneAndUpdate(filter, update, options)),
    findByIdAndUpdate: (id, update, options) =>
      Promise.resolve(findOneAndUpdate({ _id: id }, update, options)),
    create: (doc) => {
      if (uniqueKey && [...docs.values()].some((d) => d[uniqueKey] === doc[uniqueKey])) {
        const err = new Error(`E11000 duplicate key error on ${uniqueKey}`);
        err.code = 11000;
        throw err;
      }
      const _id = doc._id || `fake_${++seq}`;
      docs.set(_id, { ...doc, _id });
      return Promise.resolve(clone(docs.get(_id)));
    },
  };
};

const userId = 'user_1';

// ── Credit reserve / refund ──────────────────────────────────────────
describe('credit reserve (atomic, concurrent)', () => {
  it('1 credit, 2 concurrent requests -> exactly one passes', async () => {
    const Users = makeFakeModel();
    await Users.create({ _id: userId, credits: 1 });
    const store = createCreditStore(Users);
    const [first, second] = await Promise.all([
      store.reserve(userId, 1),
      store.reserve(userId, 1),
    ]);
    const winners = [first, second].filter(Boolean);
    assert.equal(winners.length, 1);
    assert.equal((await Users.findOne({ _id: userId })).credits, 0);
  });

  it('0 credits -> reserve returns null (402 case)', async () => {
    const Users = makeFakeModel();
    await Users.create({ _id: userId, credits: 0 });
    const store = createCreditStore(Users);
    assert.equal(await store.reserve(userId, 1), null);
    assert.equal((await Users.findOne({ _id: userId })).credits, 0);
  });

  it('reserve amount 2 with balance 1 -> null, balance untouched', async () => {
    const Users = makeFakeModel();
    await Users.create({ _id: userId, credits: 1 });
    const store = createCreditStore(Users);
    assert.equal(await store.reserve(userId, 2), null);
    assert.equal((await Users.findOne({ _id: userId })).credits, 1);
  });

  it('refund after a failed generation restores the credit', async () => {
    const Users = makeFakeModel();
    await Users.create({ _id: userId, credits: 5 });
    const store = createCreditStore(Users);
    const reserved = await store.reserve(userId, 1);
    assert.equal(reserved.credits, 4);
    await store.refund(userId, 1);
    assert.equal((await Users.findOne({ _id: userId })).credits, 5);
  });
});

// ── Webhook / callback idempotency ───────────────────────────────────
// The claim helpers used to live in utils/webhookIdempotency.js; the grant
// (claim + credit + tier) now lives in utils/grantPurchase.js, and its
// guarantees are tested there (grantPurchase.test.js) — including the
// double-delivery cases below. The fake model above is shared by the
// credit-reserve tests, so it stays.

// ── Pricing config ───────────────────────────────────────────────────
describe('pricing single source of truth', () => {
  it('free signup credits are 20', () => {
    assert.equal(FREE_SIGNUP_CREDITS, 20);
  });

  it('packages are the .99 tiers Faizy chose', () => {
    assert.deepEqual(
      Object.values(CREDIT_PACKAGES).map((p) => [p.id, p.amount, p.credits]),
      [
        ['starter', 499, 50],
        ['growth', 999, 120],
        ['pro', 1999, 300],
      ]
    );
  });

  it('PKR prices are 0 placeholders until Faizy sets them', () => {
    assert.deepEqual(
      Object.values(PKR_PACKS).map((p) => [p.id, p.amountPkr]),
      [
        ['starter', 0],
        ['growth', 0],
        ['pro', 0],
      ]
    );
  });
});
