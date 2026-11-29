// server/utils/tempMailMx.js
// Dynamic temp-mail.org check — it rotates a new domain roughly daily, so no
// static list can ever be complete. Its domains all send mail through the
// same infrastructure (verified 2026-11-29 via public DNS):
//   - MX host mail.wallywatts.com / mail.wabblywabble.com, or
//   - an MX host resolving to one of its mail-server IPs (newest domains use
//     mail.<domain> -> 159.203.157.224).
// Registration resolves the domain's MX records and rejects on a match.
// DNS failure or timeout fails OPEN (registration proceeds) — the static
// blocklist still covers known domains, and a DNS outage must never lock
// out real signups.
import dns from 'node:dns';
import logger from './logger.js';

const MX_HOSTS = new Set(['mail.wallywatts.com', 'mail.wabblywabble.com']);
const MX_IPS = new Set([
  '159.203.157.224', '46.101.111.206', '116.202.9.167',
  '142.132.166.12', '188.166.111.252', '157.230.65.184',
]);
const MX_TIMEOUT_MS = 3000;

const cleanHost = (host) => String(host || '').toLowerCase().replace(/\.$/, '');

// Pure: true when any MX exchange is (or sits under) a known temp-mail host.
export const isTempMailMxHost = (mxRecords) =>
  (mxRecords || []).some((r) => {
    const host = cleanHost(r?.exchange);
    if (MX_HOSTS.has(host)) return true;
    for (const known of MX_HOSTS) if (host.endsWith(`.${known}`)) return true;
    return false;
  });

const withTimeout = (promise, ms) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('MX lookup timed out')), ms);
    timer.unref?.();
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

// Resolves the domain's MX records and reports whether they point at
// temp-mail.org's mail infrastructure. `dnsApi` is injectable for tests.
export const hasTempMailMx = async (email, dnsApi = dns.promises) => {
  const at = String(email || '').lastIndexOf('@');
  if (at === -1) return false;
  const domain = email.slice(at + 1).toLowerCase();
  if (!domain) return false;
  try {
    const mx = await withTimeout(dnsApi.resolveMx(domain), MX_TIMEOUT_MS);
    if (isTempMailMxHost(mx)) return true;
    const hosts = [...new Set(mx.map((r) => cleanHost(r?.exchange)).filter(Boolean))];
    const resolved = await Promise.all(
      hosts.map((h) => withTimeout(dnsApi.resolve4(h), MX_TIMEOUT_MS).catch(() => [])),
    );
    return resolved.flat().some((ip) => MX_IPS.has(ip));
  } catch (err) {
    logger.warn({ err, domain }, 'temp-mail MX check failed open');
    return false;
  }
};
