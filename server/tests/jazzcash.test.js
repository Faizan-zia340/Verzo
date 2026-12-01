// server/tests/jazzcash.test.js
// JazzCash REST (Mobile Wallet) signing + charge, with NO credentials and
// NO network: the HTTP call is a stubbed fetch, and the env vars are fake
// values set only for the tests that need them.
// The hash vector below is the documented construction (sorted non-empty
// pp_* values, Integrity Salt prepended and used as the HMAC key,
// uppercase hex) computed independently with node:crypto for a fixed
// Mobile Wallet field set — the expected value was produced outside this
// module, so the test pins the algorithm, not the module's own output.
// NOTE: the research vector (salt 9208s6wx05 -> 39ECAA...) could NOT be
// reproduced: its input field set is not in the workspace, not indexed
// anywhere reachable, and not in the mcp-jazzcash repo. The same salt is
// used here, so a future sandbox handshake can be checked against it.
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildSecureHash, verifySecureHash, buildMWalletFields, chargeMobileWallet,
  JAZZCASH_SANDBOX_BASE, JAZZCASH_PRODUCTION_BASE,
} from '../utils/jazzcash.js';

const SALT = '9208s6wx05';

// Independent oracle (node:crypto, not the module) for stub responses.
const oracleHash = (fields, salt) => {
  const keys = Object.keys(fields)
    .filter((k) => k.toLowerCase().startsWith('pp'))
    .filter((k) => k !== 'pp_SecureHash')
    .filter((k) => fields[k] !== undefined && fields[k] !== null && String(fields[k]).length > 0)
    .sort();
  const message = [salt, ...keys.map((k) => String(fields[k]))].join('&');
  return crypto.createHmac('sha256', salt).update(message, 'utf8').digest('hex').toUpperCase();
};

// The exact field set chargeMobileWallet sends for a Starter pack.
const walletFields = {
  pp_Version: '1.1',
  pp_TxnType: 'MWALLET',
  pp_Language: 'EN',
  pp_MerchantID: 'MC12345',
  pp_SubMerchantID: '',
  pp_Password: 'testpassword',
  pp_TxnRefNo: 'T20260101120000',
  pp_Amount: '49900',
  pp_DiscountedAmount: '',
  pp_TxnCurrency: 'PKR',
  pp_TxnDateTime: '20260101120000',
  pp_BillReference: 'PENLIX-TEST-1',
  pp_Description: 'Penlix Starter credits',
  pp_TxnExpiryDateTime: '20260102120000',
  pp_MobileNumber: '03001234567',
  pp_CNIC: '123456',
  ppmpf_1: '',
  ppmpf_2: '',
  ppmpf_3: '',
  ppmpf_4: '',
  ppmpf_5: '',
};

// Expected hash for the vector above, computed with node:crypto outside
// this module (see the note at the top of this file).
const VECTOR_HASH = '9CD6BD5C6B481ABBAB3FD0101D045998F326CB8AAC8A68AFDFC946CBDF8F9F9C';

const savedEnv = {};
const setJazzEnv = (overrides = {}) => {
  for (const k of ['JAZZCASH_MERCHANT_ID', 'JAZZCASH_PASSWORD', 'JAZZCASH_INTEGRITY_SALT', 'JAZZCASH_ENV']) {
    savedEnv[k] = process.env[k];
  }
  process.env.JAZZCASH_MERCHANT_ID = overrides.merchantId ?? 'MC12345';
  process.env.JAZZCASH_PASSWORD = overrides.password ?? 'testpassword';
  process.env.JAZZCASH_INTEGRITY_SALT = overrides.salt ?? SALT;
  if (overrides.env) process.env.JAZZCASH_ENV = overrides.env;
  else delete process.env.JAZZCASH_ENV;
};
afterEach(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe('buildSecureHash', () => {
  it('matches the independently computed vector (salt 9208s6wx05)', () => {
    assert.equal(buildSecureHash(walletFields, SALT), VECTOR_HASH);
    assert.equal(buildSecureHash(walletFields, SALT), oracleHash(walletFields, SALT));
  });

  it('is a 64-char uppercase hex string', () => {
    assert.match(buildSecureHash(walletFields, SALT), /^[0-9A-F]{64}$/);
  });

  it('excludes pp_SecureHash itself', () => {
    assert.equal(
      buildSecureHash({ ...walletFields, pp_SecureHash: 'whatever' }, SALT),
      VECTOR_HASH,
    );
  });

  it('skips empty values', () => {
    assert.equal(buildSecureHash({ ...walletFields, ppmpf_1: 'x' }, SALT) === VECTOR_HASH, false);
    const withoutEmpties = { ...walletFields };
    delete withoutEmpties.pp_SubMerchantID;
    delete withoutEmpties.pp_DiscountedAmount;
    assert.equal(buildSecureHash(withoutEmpties, SALT), VECTOR_HASH);
  });

  it('is order-independent (sorts by field name)', () => {
    const shuffled = Object.fromEntries(Object.entries(walletFields).reverse());
    assert.equal(buildSecureHash(shuffled, SALT), VECTOR_HASH);
  });
});

describe('verifySecureHash', () => {
  it('accepts a correct hash, even lowercase', () => {
    assert.equal(verifySecureHash({ ...walletFields, pp_SecureHash: VECTOR_HASH }, SALT), true);
    assert.equal(verifySecureHash({ ...walletFields, pp_SecureHash: VECTOR_HASH.toLowerCase() }, SALT), true);
  });

  it('rejects a tampered value and a missing hash', () => {
    assert.equal(verifySecureHash({ ...walletFields, pp_SecureHash: '00'.repeat(32) }, SALT), false);
    assert.equal(verifySecureHash({ ...walletFields, pp_Amount: '49901', pp_SecureHash: VECTOR_HASH }, SALT), false);
    assert.equal(verifySecureHash(walletFields, SALT), false);
  });
});

describe('chargeMobileWallet', () => {
  const chargeArgs = {
    amountPaisa: 49900, mobileNumber: '03001234567', cnicLast6: '123456',
    txnRefNo: 'T20260101120000', billReference: 'PENLIX-TEST-1',
    description: 'Penlix Starter credits',
  };
  const fixedNow = new Date('2026-01-01T12:00:00+05:00');

  const stubFetch = ({ responseCode = '000', tamper = false } = {}) => {
    const calls = [];
    const fetchImpl = async (url, opts) => {
      calls.push({ url, body: JSON.parse(opts.body) });
      const sent = JSON.parse(opts.body);
      const response = {
        pp_Amount: sent.pp_Amount,
        pp_BillReference: sent.pp_BillReference,
        pp_Language: 'EN',
        pp_MerchantID: sent.pp_MerchantID,
        pp_ResponseCode: responseCode,
        pp_ResponseMessage: responseCode === '000' ? 'Thank you for Using JazzCash, your transaction was successful.' : 'Transaction failed.',
        pp_RetrievalReferenceNo: '992837465012',
        pp_TxnCurrency: 'PKR',
        pp_TxnDateTime: sent.pp_TxnDateTime,
        pp_TxnRefNo: sent.pp_TxnRefNo,
        pp_MobileNumber: sent.pp_MobileNumber,
        pp_CNIC: sent.pp_CNIC,
      };
      response.pp_SecureHash = tamper ? '00'.repeat(32) : oracleHash(response, SALT);
      return { ok: true, json: async () => response };
    };
    return { fetchImpl, calls };
  };

  it('posts the signed MWALLET request to the sandbox URL', async () => {
    setJazzEnv();
    const { fetchImpl, calls } = stubFetch();
    await chargeMobileWallet(chargeArgs, { fetchImpl, now: fixedNow });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `${JAZZCASH_SANDBOX_BASE}/2.0/Purchase/DoMWalletTransaction`);
    const body = calls[0].body;
    assert.equal(body.pp_TxnType, 'MWALLET');
    assert.equal(body.pp_Amount, '49900');
    assert.equal(body.pp_MobileNumber, '03001234567');
    assert.equal(body.pp_CNIC, '123456');
    assert.equal(body.pp_SecureHash, buildSecureHash(body, SALT));
  });

  it('uses the production base when JAZZCASH_ENV=production', async () => {
    setJazzEnv({ env: 'production' });
    const { fetchImpl, calls } = stubFetch();
    await chargeMobileWallet(chargeArgs, { fetchImpl, now: fixedNow });
    assert.equal(calls[0].url, `${JAZZCASH_PRODUCTION_BASE}/2.0/Purchase/DoMWalletTransaction`);
  });

  it('success pp_ResponseCode 000 -> ok:true', async () => {
    setJazzEnv();
    const { fetchImpl } = stubFetch({ responseCode: '000' });
    const res = await chargeMobileWallet(chargeArgs, { fetchImpl, now: fixedNow });
    assert.equal(res.ok, true);
    assert.equal(res.responseCode, '000');
    assert.equal(res.retrievalReferenceNo, '992837465012');
  });

  it('non-000 response -> ok:false (no throw — the route marks it failed)', async () => {
    setJazzEnv();
    const { fetchImpl } = stubFetch({ responseCode: '999' });
    const res = await chargeMobileWallet(chargeArgs, { fetchImpl, now: fixedNow });
    assert.equal(res.ok, false);
    assert.equal(res.responseCode, '999');
  });

  it('rejects a response whose hash does not verify', async () => {
    setJazzEnv();
    const { fetchImpl } = stubFetch({ tamper: true });
    await assert.rejects(
      () => chargeMobileWallet(chargeArgs, { fetchImpl, now: fixedNow }),
      (err) => err.statusCode === 502 && /verification failed/i.test(err.message),
    );
  });

  it('throws 503 when JazzCash is not configured', async () => {
    setJazzEnv();
    delete process.env.JAZZCASH_INTEGRITY_SALT;
    const { fetchImpl } = stubFetch();
    await assert.rejects(
      () => chargeMobileWallet(chargeArgs, { fetchImpl, now: fixedNow }),
      (err) => err.statusCode === 503,
    );
  });

  it('buildMWalletFields sends amounts in paisa, no decimals', () => {
    const fields = buildMWalletFields({
      merchantId: 'MC1', password: 'pw', txnRefNo: 'T1', amountPaisa: 49900,
      mobileNumber: '03001234567', cnicLast6: '123456', billReference: 'B1',
      description: 'd', txnDateTime: '20260101120000', txnExpiryDateTime: '20260102120000',
    });
    assert.equal(fields.pp_Amount, '49900');
    assert.equal(fields.pp_TxnCurrency, 'PKR');
    assert.equal(fields.pp_TxnType, 'MWALLET');
  });
});
