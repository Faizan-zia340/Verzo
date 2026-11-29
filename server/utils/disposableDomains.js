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
  // temp-mail.org's rotating domains (IsTempMail provider list, 2026-11-29).
  // None of these 100 were in any list before — temp-mail.org rotates a new
  // domain roughly daily, so this set needs refreshing over time.
  'atinjo.com', 'jparksky.com', 'gopicta.com', 'akixpres.com', 'deposin.com',
  'flemist.com', 'newtrea.com', 'muhaos.com', 'manupay.com', '2insp.com',
  'vluwork.com', 'amiralty.com', 'alibto.com', 'bitonc.com', 'shasaki.com',
  'bitoini.com', 'iaciu.com', 'fentaoba.com', 'advarm.com', 'esyline.com',
  'penesta.com', 'noxgem.com', 'lotbrush.com', 'ikaus.com', 'inraud.com',
  'iapapi.com', 'justnapa.com', 'inreur.com', 'kynninc.com', 'bitmah.com',
  'vektoru.com', 'matkind.com', 'taoxe.com', 'googxs.com', 'tikwel.com',
  'doreact.com', '4nly.com', 'alf5.com', 'trepolan.com', 'ifcoat.com',
  'muskarm.com', 'workpolo.com', 'dosbee.com', 'herojp.com', 'brixozu.com',
  'bncinema.com', 'aspensif.com', 'fanchatu.com', 'fixscal.com', 'preparmy.com',
  'lidugw.com', 'aratrin.com', 'afterdo.com', 'hotkev.com', 'synsky.com',
  'ocuser.com', 'woraco.com', 'dyleris.com', 'xgshare.com', 'adsprite.com',
  'ziniche.com', 'divahd.com', 'zemyai.com', 'soliset.com', 'pipkos.com',
  'vigayu.com', 'lovadio.com', 'homephit.com', 'heavty.com', 'kinws.com',
  'icotz.com', 'doefy.com', 'mitvec.com', 'fivejm.com', 'widenely.com',
  'rjsou.com', 'wproll.com', 'timewebx.com', 'duvips.com', 'dysonc.com',
  'buloan.com', 'acoxs.com', 'gouziben.com', 'fisedo.com', 'ezimb.com',
  'bevriz.com', 'gagbar.com', 'promcool.com', 'jphonet.com', 'sealjump.com',
  'sagarlic.com', 'luckfeed.com', 'rapplo.com', 'sudaley.com', 'suahi.com',
  'gicont.com', 'meikeya.com', 'xhseeds.com', 'tongtode.com', 'ywbin.com',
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
