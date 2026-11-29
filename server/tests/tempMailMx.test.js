// server/tests/tempMailMx.test.js
// Tests the dynamic temp-mail.org MX check (pure, no database, no live DNS
// — the resolver is injected).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isTempMailMxHost, hasTempMailMx } from '../utils/tempMailMx.js';

describe('isTempMailMxHost', () => {
  it('flags the shared temp-mail MX hosts', () => {
    for (const exchange of ['mail.wallywatts.com', 'mail.wabblywabble.com', 'mx1.mail.wallywatts.com']) {
      assert.equal(isTempMailMxHost([{ exchange, priority: 10 }]), true, exchange);
    }
  });

  it('is case-insensitive and tolerates a trailing dot', () => {
    assert.equal(isTempMailMxHost([{ exchange: 'MAIL.WALLYWATTS.COM.', priority: 10 }]), true);
  });

  it('ignores real mail hosts', () => {
    for (const exchange of ['alt1.gmail-smtp-in.l.google.com', 'mail.protection.outlook.com']) {
      assert.equal(isTempMailMxHost([{ exchange, priority: 10 }]), false, exchange);
    }
  });

  it('handles empty or missing records', () => {
    assert.equal(isTempMailMxHost([]), false);
    assert.equal(isTempMailMxHost(), false);
  });
});

describe('hasTempMailMx', () => {
  const fakeDns = (mxByDomain, ipByHost = {}) => ({
    resolveMx: async (domain) => mxByDomain[domain] ?? [],
    resolve4: async (host) => ipByHost[host] ?? [],
  });

  it('flags a domain whose MX host is shared temp-mail infra', async () => {
    const dnsApi = fakeDns({ 'atinjo.com': [{ exchange: 'mail.wallywatts.com.', priority: 10 }] });
    assert.equal(await hasTempMailMx('a@atinjo.com', dnsApi), true);
  });

  it('flags a domain whose MX host resolves to a temp-mail IP', async () => {
    const dnsApi = fakeDns(
      { 'rlburg.com': [{ exchange: 'mail.rlburg.com.', priority: 10 }] },
      { 'mail.rlburg.com': ['159.203.157.224'] },
    );
    assert.equal(await hasTempMailMx('a@rlburg.com', dnsApi), true);
  });

  it('passes a real domain', async () => {
    const dnsApi = fakeDns(
      { 'gmail.com': [{ exchange: 'alt1.gmail-smtp-in.l.google.com.', priority: 10 }] },
      { 'alt1.gmail-smtp-in.l.google.com': ['142.250.110.27'] },
    );
    assert.equal(await hasTempMailMx('a@gmail.com', dnsApi), false);
  });

  it('fails open when DNS throws', async () => {
    const dnsApi = {
      resolveMx: async () => { throw new Error('ENOTFOUND'); },
      resolve4: async () => [],
    };
    assert.equal(await hasTempMailMx('a@atinjo.com', dnsApi), false);
  });

  it('returns false for an address without a domain', async () => {
    assert.equal(await hasTempMailMx('not-an-email', fakeDns({})), false);
    assert.equal(await hasTempMailMx('', fakeDns({})), false);
  });
});
