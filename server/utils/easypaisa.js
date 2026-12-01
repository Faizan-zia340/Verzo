// server/utils/easypaisa.js
// Easypaisa hosted redirect (v1 — the REST variant's URLs are unverified,
// so it is NOT built here). The customer is sent to Easypaisa's page with
// a signed form; Easypaisa POSTs the result back to our callback URL.
// Sandbox by default; production only when EASYPAISA_ENV=production.
// Credentials live in env vars only — never in code, logs, or client bundles.
import crypto from 'node:crypto';

export const EASYPAISA_SANDBOX_URL = 'https://easypaystg.easypaisa.com.pk/easypay/Index.jsf';
export const EASYPAISA_PRODUCTION_URL = 'https://easypay.easypaisa.com.pk/easypay/Index.jsf';

export const isEasypaisaConfigured = () =>
  Boolean(process.env.EASYPAISA_STORE_ID && process.env.EASYPAISA_HASH_KEY);

export const easypaisaActionUrl = () =>
  process.env.EASYPAISA_ENV === 'production' ? EASYPAISA_PRODUCTION_URL : EASYPAISA_SANDBOX_URL;

// Easypaisa hashes are base64 HMAC-SHA256 over a FIXED field order —
// NOT sorted. The request hash covers amount, postBackURL, orderRefNum,
// storeId, transactionType, in that order. The amount string in the hash
// must be identical to the amount field in the form.
export const buildRequestHash = ({ amount, postBackURL, orderRefNum, storeId, transactionType }, hashKey) => {
  const message = `amount=${amount}&postBackURL=${postBackURL}&orderRefNum=${orderRefNum}&storeId=${storeId}&transactionType=${transactionType}`;
  return crypto.createHmac('sha256', hashKey).update(message, 'utf8').digest('base64');
};

// The callback hash covers orderRefNumber, responseCode, responseDesc,
// storeId, in that order. Note the field name difference: the request uses
// orderRefNum, the callback uses orderRefNumber.
export const buildCallbackHash = ({ orderRefNumber, responseCode, responseDesc, storeId }, hashKey) => {
  const message = `orderRefNumber=${orderRefNumber}&responseCode=${responseCode}&responseDesc=${responseDesc}&storeId=${storeId}`;
  return crypto.createHmac('sha256', hashKey).update(message, 'utf8').digest('base64');
};

export const verifyCallback = (fields, hashKey) => {
  const provided = fields?.merchantHashedResp;
  if (typeof provided !== 'string' || !provided) return false;
  const expected = buildCallbackHash({
    orderRefNumber: fields.orderRefNumber || '',
    responseCode: fields.responseCode || '',
    responseDesc: fields.responseDesc || '',
    storeId: fields.storeId || '',
  }, hashKey);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Builds the signed hosted-checkout form fields. amount is the PKR amount
// as a whole-rupee string, identical in the form and in the hash.
// transactionType 'MA' = Easypaisa Mobile Account (the wallet parallel to
// JazzCash MWALLET). The customer pays on Easypaisa's page.
export const buildPaymentForm = ({ amountPkr, postBackURL, orderRefNum, storeId, transactionType = 'MA' }, hashKey) => {
  const amount = String(amountPkr);
  const fields = {
    storeId,
    amount,
    postBackURL,
    orderRefNum,
    transactionType,
    merchantHashedReq: buildRequestHash({ amount, postBackURL, orderRefNum, storeId, transactionType }, hashKey),
  };
  return { actionUrl: easypaisaActionUrl(), fields };
};

// What a verified callback means. '0000' is success — but for OTC the
// FIRST '0000' only means the voucher was issued: no money has moved yet,
// so the payment stays pending until a SECOND '0000' callback confirms
// it was paid. (The route tells the two apart with the voucherIssued flag
// on the Payment row.)
export const resolveEasypaisaCallback = ({ responseCode, paymentMethod }) => {
  if (responseCode !== '0000') return 'failed';
  if (paymentMethod === 'OTC') return 'voucher-issued';
  return 'paid';
};
