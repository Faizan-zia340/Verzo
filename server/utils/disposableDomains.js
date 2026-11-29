// server/utils/disposableDomains.js
// Disposable / temporary email providers — registration with one of these
// domains is rejected, so the free signup credits cannot be farmed with
// throwaway addresses.
//
// Two sources merged into one Set:
// 1. The maintained `disposable-email-domains` package (its index + wildcard
//    lists, ~121k domains) — refresh with `npm update`.
// 2. A small curated extra list: providers the package misses, including
//    temp-mail.org's rotating domains. Add here when a new provider shows up
//    (the check is in one place so every registration path picks it up).
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const maintainedDomains = require('disposable-email-domains');
const wildcardDomains = require('disposable-email-domains/wildcard.json');

// Curated extras the maintained package misses (checked 2026-11-29).
const EXTRA_DOMAINS = new Set([
  // Mailinator family
  'mailinator.com', 'mailinator.net', 'mailinator.org', 'mailinator2.com',
  // Guerrilla Mail family (sharklasers is their domain)
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamail.biz',
  'guerrillamail.de', 'sharklasers.com', 'guerrillamailblock.com',
  // 10 Minute Mail family
  '10minutemail.com', '10minutemail.net', '10minutemail.org', '10minutemail.co.uk',
  // Temp Mail family
  'temp-mail.org', 'temp-mail.com', 'temp-mail.net', 'temp-mail.io',
  'tempmail.com', 'tempmail.org', 'tempmail.net', 'tempmailaddress.com',
  'temp-mail.de', 'tempail.com', 'tempail.net', 'tempinbox.com',
  // Yopmail family
  'yopmail.com', 'yopmail.net', 'yopmail.fr', 'yopmail.org',
  // Getnada / Nada
  'getnada.com', 'getnada.net',
  // Maildrop
  'maildrop.cc', 'maildrop.com',
  // Throwaway Mail
  'throwawaymail.com', 'throwawaymail.net', 'throwawayemail.com',
  // Other well-known throwaway providers
  'fakeinbox.com', 'trashmail.com', 'trashmail.net', 'trashmail.org',
  'mailnesia.com', 'spamgourmet.com', 'mailcatch.com', 'jetable.org',
  'dispostable.com', 'emailondeck.com', 'mohmal.com', '33mail.com',
  'anonbox.net', 'burnermail.io', 'emailfake.com', 'mytemp.email',
  'minuteinbox.com', 'temp-mail.ru', 'tempmailo.com', 'mail-temp.com',
  'guerrillamail.info', 'pokemail.net', 'spambox.us', 'tempemail.net',
  'tempemail.com', 'tmpmail.org', 'tmpmail.com', 'tmpmail.net',
  'mail-tester.com', 'emailtemporanea.com', 'tempr.email', 'maildax.com',
  // temp-mail.org's rotating domains — lazago.com is theirs: a test account
  // (wefol37360@lazago.com) registered with it on 2026-11-29 because no
  // list covered it. goldvester.com is another of their domains.
  'lazago.com', 'goldvester.com',
  // Other providers the maintained package misses.
  'mail.tm', 'tmail.com',
]);

export const DISPOSABLE_DOMAINS = new Set([...maintainedDomains, ...wildcardDomains, ...EXTRA_DOMAINS]);

// True when the address belongs to a known disposable provider.
// The domain is matched exactly, and subdomains of a blocked provider
// (e.g. sub.mailinator.com) are blocked too. Non-strings and addresses
// without a domain are not disposable (the email-format validator rejects
// those separately). Parent domains are checked by stripping labels, so the
// check stays fast even with ~121k entries in the set.
export const isDisposableEmail = (email) => {
  if (typeof email !== 'string') return false;
  const at = email.lastIndexOf('@');
  if (at === -1) return false;
  const domain = email.slice(at + 1).trim().toLowerCase();
  if (!domain) return false;
  let suffix = domain;
  while (suffix) {
    if (DISPOSABLE_DOMAINS.has(suffix)) return true;
    const dot = suffix.indexOf('.');
    if (dot === -1) return false;
    suffix = suffix.slice(dot + 1);
  }
  return false;
};
