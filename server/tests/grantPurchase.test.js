// server/tests/grantPurchase.test.js
// Tests the shared idempotent purchase grant (utils/grantPurchase.js) with
// NO database: the same node:test + node:assert/strict pattern and fake
// model as server/tests/billingIntegrity.test.js. The fake emulates MongoDB
// single-document atomic `findOneAndUpdate` semantics (match + mutate in
// one synchronous call, exactly like the server-side atomic update), so two
// concurrent grants genuinely race and only one can win.
// What these tests do NOT cover: live MongoDB concurrency, and the route /
// webhook wiring (verified by the standalone route import + server boot).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { grantPurchase } from '../utils/grantPurchase.js';

// ── Minimal in-memory Mongoose stand-in ──────────────────────────────
// Supports: equality, $gte, $ne in filters; $inc, $set, $setOnInsert;
// upsert + includeResultMetadata ({ value, lastErrorObject.updatedExisting });
// create() with a simulated compound unique index on
// { gateway, gatewayTxnRef } (11000).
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

const makeFakePayments = () => {
  const docs = new Map();
  let seq = 0;
  const clone = (d) => (d ? JSON.parse(JSON.stringify(d)) : d);
  const compoundTaken = (gateway, ref) =>
    [...docs.values()].some((d) => d.gateway === gateway && d.gatewayTxnRef === ref);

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
    const doc = { _id: `fake_${++seq}` };
    for (const [k, v] of Object.entries(filter)) if (typeof v !== 'object') doc[k] = v;
    applyUpdate(doc, update, true);
    if (compoundTaken(doc.gateway, doc.gatewayTxnRef)) {
      const err = new Error('E11000 duplicate key error on { gateway, gatewayTxnRef }');
      err.code = 11000;
      throw err;
    }
    docs.set(doc._id, doc);
    const value = clone(doc);
    return options.includeResultMetadata
      ? { value, lastErrorObject: { n: 1, updatedExisting: false, upserted: doc._id } }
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
  };
};

const makeFakeUsers = () => {
  const docs = new Map();
  const clone = (d) => (d ? JSON.parse(JSON.stringify(d)) : d);
  return {
    _docs: docs,
    create: (doc) => {
      docs.set(doc._id, { ...doc });
      return Promise.resolve(clone(docs.get(doc._id)));
    },
    findOne: (filter) => {
      const found = [...docs.values()].find((d) => matchDoc(d, filter));
      return found ? clone(found) : null;
    },
    findByIdAndUpdate: (id, update) => {
      const found = docs.get(id);
      if (!found) return Promise.resolve(null);
      applyUpdate(found, update, false);
      return Promise.resolve(clone(found));
    },
  };
};

const makeFakeCredits = () => {
  const docs = [];
  return {
    _docs: docs,
    create: (doc) => {
      docs.push({ ...doc });
      return Promise.resolve({ ...doc });
    },
  };
};

const userId = 'user_1';
const base = {
  userId, planId: 'starter', credits: 50, gateway: 'stripe',
  gatewayTxnRef: 'cs_test_1', amountMinor: 499, currency: 'usd',
};

const setup = async (userCredits = 0, subscription = 'free') => {
  const Payments = makeFakePayments();
  const Users = makeFakeUsers();
  const Credits = makeFakeCredits();
  await Users.create({ _id: userId, credits: userCredits, subscription });
  return { Payments, Users, Credits, deps: { PaymentModel: Payments, UserModel: Users, CreditModel: Credits } };
};

describe('grantPurchase', () => {
  it('no row yet: grants once, credits + tier + Credit row', async () => {
    const { Payments, Users, Credits, deps } = await setup();
    const res = await grantPurchase(base, deps);
    assert.equal(res.granted, true);
    assert.equal((await Users.findOne({ _id: userId })).credits, 50);
    assert.equal((await Users.findOne({ _id: userId })).subscription, 'basic');
    assert.equal(Credits._docs.length, 1);
    assert.equal(Credits._docs[0].type, 'purchase');
    const row = await Payments.findOne({ gateway: 'stripe', gatewayTxnRef: 'cs_test_1' });
    assert.equal(row.status, 'succeeded');
    assert.equal(row.creditsAdded, 50);
    assert.equal(row.stripePaymentIntentId, undefined);
  });

  it('stores stripePaymentIntentId when given (session lookup)', async () => {
    const { Payments, deps } = await setup();
    await grantPurchase({ ...base, stripePaymentIntentId: 'pi_test_1' }, deps);
    const row = await Payments.findOne({ gateway: 'stripe', gatewayTxnRef: 'cs_test_1' });
    assert.equal(row.stripePaymentIntentId, 'pi_test_1');
  });

  it('redelivery (sequential): second grant is a no-op', async () => {
    const { Users, Credits, deps } = await setup();
    assert.equal((await grantPurchase(base, deps)).granted, true);
    assert.equal((await grantPurchase(base, deps)).granted, false);
    assert.equal((await Users.findOne({ _id: userId })).credits, 50);
    assert.equal(Credits._docs.length, 1);
  });

  it('two concurrent deliveries: exactly one grants, one row', async () => {
    const { Payments, Users, Credits, deps } = await setup();
    const [a, b] = await Promise.all([grantPurchase(base, deps), grantPurchase(base, deps)]);
    assert.equal([a, b].filter((r) => r.granted).length, 1);
    assert.equal((await Users.findOne({ _id: userId })).credits, 50);
    assert.equal(Credits._docs.length, 1);
    assert.equal([...Payments._docs.values()].filter((d) => d.gatewayTxnRef === 'cs_test_1').length, 1);
  });

  it('pending row (local initiate): flips to succeeded and grants once', async () => {
    const { Payments, Users, deps } = await setup();
    await Payments.findOneAndUpdate(
      { gateway: 'jazzcash', gatewayTxnRef: 'T1' },
      { $setOnInsert: { user: userId, gateway: 'jazzcash', gatewayTxnRef: 'T1', status: 'pending', creditsAdded: 50 } },
      { upsert: true },
    );
    const res = await grantPurchase({ ...base, gateway: 'jazzcash', gatewayTxnRef: 'T1', planId: 'starter' }, deps);
    assert.equal(res.granted, true);
    assert.equal((await Users.findOne({ _id: userId })).credits, 50);
    assert.equal((await grantPurchase({ ...base, gateway: 'jazzcash', gatewayTxnRef: 'T1', planId: 'starter' }, deps)).granted, false);
    assert.equal((await Users.findOne({ _id: userId })).credits, 50);
  });

  it('two concurrent grants on a pending row: exactly one wins', async () => {
    const { Payments, Users, deps } = await setup();
    await Payments.findOneAndUpdate(
      { gateway: 'easypaisa', gatewayTxnRef: 'EP1' },
      { $setOnInsert: { user: userId, gateway: 'easypaisa', gatewayTxnRef: 'EP1', status: 'pending', creditsAdded: 120 } },
      { upsert: true },
    );
    const args = { ...base, gateway: 'easypaisa', gatewayTxnRef: 'EP1', planId: 'growth', credits: 120 };
    const [a, b] = await Promise.all([grantPurchase(args, deps), grantPurchase(args, deps)]);
    assert.equal([a, b].filter((r) => r.granted).length, 1);
    assert.equal((await Users.findOne({ _id: userId })).credits, 120);
  });

  it('same txn ref on a different gateway is a different purchase', async () => {
    const { Users, deps } = await setup();
    assert.equal((await grantPurchase({ ...base, gateway: 'stripe' }, deps)).granted, true);
    assert.equal((await grantPurchase({ ...base, gateway: 'jazzcash' }, deps)).granted, true);
    assert.equal((await Users.findOne({ _id: userId })).credits, 100);
  });

  it('unknown plan id: credits land, tier untouched', async () => {
    const { Users, deps } = await setup();
    const res = await grantPurchase({ ...base, planId: 'nope' }, deps);
    assert.equal(res.granted, true);
    assert.equal((await Users.findOne({ _id: userId })).credits, 50);
    assert.equal((await Users.findOne({ _id: userId })).subscription, 'free');
  });

  it('11000 on the upsert race: treated as duplicate, no credit', async () => {
    const { Users, Credits } = await setup();
    const ThrowingPayments = {
      findOneAndUpdate: (filter, update, options) => {
        if (options?.upsert) {
          const err = new Error('E11000 duplicate key error');
          err.code = 11000;
          return Promise.reject(err);
        }
        return Promise.resolve(null);
      },
      findOne: () => Promise.resolve({ gateway: 'stripe', gatewayTxnRef: 'cs_test_1', status: 'succeeded' }),
    };
    const deps = { PaymentModel: ThrowingPayments, UserModel: Users, CreditModel: Credits };
    const res = await grantPurchase(base, deps);
    assert.equal(res.granted, false);
    assert.equal((await Users.findOne({ _id: userId })).credits, 0);
    assert.equal(Credits._docs.length, 0);
  });

  it('invalid input throws (no ref, no credits)', async () => {
    const { deps } = await setup();
    await assert.rejects(() => grantPurchase({ ...base, gatewayTxnRef: '' }, deps), /gatewayTxnRef/);
    await assert.rejects(() => grantPurchase({ ...base, credits: 0 }, deps), /positive credit/);
  });
});
