// server/tests/easypaisa.test.js
// Easypaisa hosted redirect (v1) signing + callback verification, with NO
// credentials and NO network. The expected hashes below were computed
// independently with node:crypto from the fixed field orders in the task
// (request: amount, postBackURL, orderRefNum, storeId, transactionType;
// callback: orderRefNumber, responseCode, responseDesc, storeId) — the
// test pins the formulas, not this module's own output.
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRequestHash, buildCallbackHash, verifyCallback, buildPaymentForm,
  resolveEasypaisaCallback, EASYPAISA_SANDBOX_URL, EASYPAISA_PRODUCTION_URL,
} from '../utils/easypaisa.js';

const HASH_KEY = 'test-hash-key';
const reqInput = {
  amount: '499',
  postBackURL: 'https://verzo-backend.onrender.com/api/billing/easypaisa/callback',
  orderRefNum: 'EP-TEST-1',
  storeId: 'TESTSTORE',
  transactionType: 'MA',
};
// Expected request hash for reqInput, computed with node:crypto outside
// this module.
const REQ_HASH = 'HkrqY0FvlJna3fVWxVvJy2yFJI+pANytVXZTd50sqAs=';
const cbBase = {
  orderRefNumber: 'EP-TEST-1',
  responseCode: '0000',
  responseDesc: 'Paid',
  storeId: 'TESTSTORE',
};
// Expected callback hash for cbBase, computed with node:crypto outside
// this module.
const CB_HASH = 'VOevxvzRFrExncNZPcm5rytAr+QlJQ8oN9ZF3myCMHU=';
// Expected callback hash for the OTC voucher-issued callback.
const CB_OTC_HASH = 'w//gtHoozNdnbFzg6RPseQye7ujeMLe1O3g5NkdP8cE=';

const savedEnv = {};
afterEach(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});
const setEnv = (k, v) => {
  if (!(k in savedEnv)) savedEnv[k] = process.env[k];
  if (v === undefined) delete process.env[k];
  else process.env[k] = v;
};

describe('buildRequestHash', () => {
  it('matches the independently computed vector', () => {
    assert.equal(buildRequestHash(reqInput, HASH_KEY), REQ_HASH);
  });

  it('is base64 (44 chars, ends with =)', () => {
    assert.match(buildRequestHash(reqInput, HASH_KEY), /^[A-Za-z0-9+/]{43}=$/);
  });

  it('changes when any field changes (order is fixed, not sorted)', () => {
    assert.notEqual(buildRequestHash({ ...reqInput, amount: '500' }, HASH_KEY), REQ_HASH);
    assert.notEqual(buildRequestHash({ ...reqInput, transactionType: 'OTC' }, HASH_KEY), REQ_HASH);
  });
});

describe('buildCallbackHash / verifyCallback', () => {
  it('matches the independently computed vector', () => {
    assert.equal(buildCallbackHash(cbBase, HASH_KEY), CB_HASH);
  });

  it('accepts a correct merchantHashedResp', () => {
    assert.equal(verifyCallback({ ...cbBase, merchantHashedResp: CB_HASH }, HASH_KEY), true);
  });

  it('rejects a tampered responseDesc and a missing hash', () => {
    assert.equal(verifyCallback({ ...cbBase, responseDesc: 'Failed', merchantHashedResp: CB_HASH }, HASH_KEY), false);
    assert.equal(verifyCallback({ ...cbBase, responseCode: '0001', merchantHashedResp: CB_HASH }, HASH_KEY), false);
    assert.equal(verifyCallback(cbBase, HASH_KEY), false);
    assert.equal(verifyCallback({ ...cbBase, merchantHashedResp: 'AAAA' }, HASH_KEY), false);
  });

  it('the OTC voucher callback has its own hash', () => {
    assert.equal(
      buildCallbackHash({ ...cbBase, responseDesc: 'Voucher issued' }, HASH_KEY),
      CB_OTC_HASH,
    );
    assert.equal(
      verifyCallback({ ...cbBase, responseDesc: 'Voucher issued', merchantHashedResp: CB_OTC_HASH }, HASH_KEY),
      true,
    );
  });
});

describe('buildPaymentForm', () => {
  it('returns the sandbox action URL and the signed fields', () => {
    setEnv('EASYPAISA_ENV', undefined);
    const { actionUrl, fields } = buildPaymentForm({
      amountPkr: 499,
      postBackURL: reqInput.postBackURL,
      orderRefNum: 'EP-TEST-1',
      storeId: 'TESTSTORE',
    }, HASH_KEY);
    assert.equal(actionUrl, EASYPAISA_SANDBOX_URL);
    assert.equal(fields.storeId, 'TESTSTORE');
    assert.equal(fields.amount, '499');
    assert.equal(fields.postBackURL, reqInput.postBackURL);
    assert.equal(fields.orderRefNum, 'EP-TEST-1');
    assert.equal(fields.transactionType, 'MA');
    assert.equal(fields.merchantHashedReq, REQ_HASH);
  });

  it('uses the production URL when EASYPAISA_ENV=production', () => {
    setEnv('EASYPAISA_ENV', 'production');
    const { actionUrl } = buildPaymentForm({
      amountPkr: 499, postBackURL: reqInput.postBackURL, orderRefNum: 'EP-TEST-1', storeId: 'TESTSTORE',
    }, HASH_KEY);
    assert.equal(actionUrl, EASYPAISA_PRODUCTION_URL);
  });
});

describe('resolveEasypaisaCallback', () => {
  it('0000 + mobile account -> paid', () => {
    assert.equal(resolveEasypaisaCallback({ responseCode: '0000', paymentMethod: 'MA' }), 'paid');
    assert.equal(resolveEasypaisaCallback({ responseCode: '0000', paymentMethod: undefined }), 'paid');
  });

  it('0000 + OTC -> voucher-issued (first callback: no money moved yet)', () => {
    assert.equal(resolveEasypaisaCallback({ responseCode: '0000', paymentMethod: 'OTC' }), 'voucher-issued');
  });

  it('anything but 0000 -> failed', () => {
    assert.equal(resolveEasypaisaCallback({ responseCode: '0001', paymentMethod: 'MA' }), 'failed');
    assert.equal(resolveEasypaisaCallback({ responseCode: '0000', paymentMethod: 'OTC' }), 'voucher-issued');
    assert.equal(resolveEasypaisaCallback({ responseCode: '', paymentMethod: 'MA' }), 'failed');
  });
});
