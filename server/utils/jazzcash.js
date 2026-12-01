// server/utils/jazzcash.js
// JazzCash REST API (Mobile Wallet charge). Sandbox by default; production
// only when JAZZCASH_ENV=production. Credentials live in env vars only —
// never in code, logs, client bundles, or tests (the tests use fake values).
import crypto from 'node:crypto';
import logger from './logger.js';

export const JAZZCASH_SANDBOX_BASE = 'https://sandbox.jazzcash.com.pk/ApplicationAPI/API';
export const JAZZCASH_PRODUCTION_BASE = 'https://payments.jazzcash.com.pk/ApplicationAPI/API';

export const isJazzCashConfigured = () =>
  Boolean(process.env.JAZZCASH_MERCHANT_ID && process.env.JAZZCASH_PASSWORD && process.env.JAZZCASH_INTEGRITY_SALT);

export const jazzCashBaseUrl = () =>
  process.env.JAZZCASH_ENV === 'production' ? JAZZCASH_PRODUCTION_BASE : JAZZCASH_SANDBOX_BASE;

// JazzCash secure hash: sort the pp_* fields alphabetically, drop empty
// values (and pp_SecureHash itself), join the VALUES with '&', prepend the
// Integrity Salt, and HMAC-SHA256 the whole string with the salt as the key.
// Uppercase hex. The same construction is used for requests and for
// verifying responses — the response is hashed over its own pp_* fields.
export const buildSecureHash = (fields, integritySalt) => {
  const keys = Object.keys(fields)
    .filter((k) => k.toLowerCase().startsWith('pp'))
    .filter((k) => k !== 'pp_SecureHash')
    .filter((k) => fields[k] !== undefined && fields[k] !== null && String(fields[k]).length > 0)
    .sort();
  const message = [integritySalt, ...keys.map((k) => String(fields[k]))].join('&');
  return crypto.createHmac('sha256', integritySalt).update(message, 'utf8').digest('hex').toUpperCase();
};

export const verifySecureHash = (fields, integritySalt) => {
  const provided = fields?.pp_SecureHash;
  if (typeof provided !== 'string' || !provided) return false;
  const expected = buildSecureHash(fields, integritySalt);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided.toUpperCase(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// yyyyMMddHHmmss in Asia/Karachi — JazzCash expects merchant local time.
export const jazzCashDateTime = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, hourCycle: 'h23',
  }).formatToParts(date);
  const v = (t) => parts.find((x) => x.type === t).value;
  return `${v('year')}${v('month')}${v('day')}${v('hour')}${v('minute')}${v('second')}`;
};

// The exact pp_* field set for a Mobile Wallet charge. Amount is in paisa
// (minor units, no decimal point). pp_DiscountedAmount / pp_SubMerchantID
// are sent empty, as in the gateway's own example — empty values are
// excluded from the hash either way.
export const buildMWalletFields = ({
  merchantId, password, txnRefNo, amountPaisa, mobileNumber, cnicLast6,
  billReference, description, txnDateTime, txnExpiryDateTime,
}) => ({
  pp_Version: '1.1',
  pp_TxnType: 'MWALLET',
  pp_Language: 'EN',
  pp_MerchantID: merchantId,
  pp_SubMerchantID: '',
  pp_Password: password,
  pp_TxnRefNo: txnRefNo,
  pp_Amount: String(amountPaisa),
  pp_DiscountedAmount: '',
  pp_TxnCurrency: 'PKR',
  pp_TxnDateTime: txnDateTime,
  pp_BillReference: billReference,
  pp_Description: description,
  pp_TxnExpiryDateTime: txnExpiryDateTime,
  pp_MobileNumber: mobileNumber,
  pp_CNIC: cnicLast6,
  ppmpf_1: '',
  ppmpf_2: '',
  ppmpf_3: '',
  ppmpf_4: '',
  ppmpf_5: '',
});

// Charges a JazzCash mobile wallet. The customer authorizes with their MPIN
// on their phone; the call returns once they confirm or it times out.
// Returns { ok, responseCode, responseMessage, retrievalReferenceNo, txnRefNo }.
// Throws on transport failure or on a response whose hash does not verify —
// an unverified response is never trusted, even when it claims success.
export const chargeMobileWallet = async (
  { amountPaisa, mobileNumber, cnicLast6, txnRefNo, billReference, description },
  { fetchImpl = fetch, now = new Date() } = {},
) => {
  const merchantId = process.env.JAZZCASH_MERCHANT_ID;
  const password = process.env.JAZZCASH_PASSWORD;
  const salt = process.env.JAZZCASH_INTEGRITY_SALT;
  if (!merchantId || !password || !salt) {
    const err = new Error('JazzCash is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  const txnDateTime = jazzCashDateTime(now);
  const expiry = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const fields = buildMWalletFields({
    merchantId, password, txnRefNo, amountPaisa, mobileNumber, cnicLast6,
    billReference, description, txnDateTime, txnExpiryDateTime: jazzCashDateTime(expiry),
  });
  const signed = { ...fields, pp_SecureHash: buildSecureHash(fields, salt) };

  const url = `${jazzCashBaseUrl()}/2.0/Purchase/DoMWalletTransaction`;
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(signed),
    });
  } catch (err) {
    const e = new Error('Could not reach JazzCash. Please try again in a moment.');
    e.statusCode = 502;
    e.cause = err;
    throw e;
  }
  if (!res.ok) {
    logger.warn({ txnRefNo, status: res.status }, 'JazzCash charge request failed');
    const err = new Error('JazzCash did not accept the payment. Please try again in a moment.');
    err.statusCode = 502;
    throw err;
  }
  const data = await res.json();
  if (!verifySecureHash(data, salt)) {
    logger.warn({ txnRefNo }, 'JazzCash response hash mismatch — refusing to trust it');
    const err = new Error('Payment verification failed. If money was taken from your JazzCash wallet, contact support with the transaction reference.');
    err.statusCode = 502;
    throw err;
  }
  return {
    ok: data.pp_ResponseCode === '000',
    responseCode: data.pp_ResponseCode || '',
    responseMessage: data.pp_ResponseMessage || '',
    retrievalReferenceNo: data.pp_RetrievalReferenceNo || '',
    txnRefNo: data.pp_TxnRefNo || txnRefNo,
  };
};
