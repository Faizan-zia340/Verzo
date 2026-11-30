// server/tests/imageService.test.js
// withoutTextPhotos rejects photos whose vision analysis found readable text
// (signboards, posters) — they mismatch the blog and break its one language.
// A failed analysis (empty extractedText) passes through rather than leaving
// the blog with no photos at all.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { withoutTextPhotos } from '../utils/imageService.js';

const photo = (overrides = {}) => ({ url: 'https://x.test/1.jpg', extractedText: '', ...overrides });

describe('withoutTextPhotos', () => {
  it('drops a photo with text on a signboard', () => {
    const kept = withoutTextPhotos([
      photo({ url: 'https://x.test/sign.jpg', extractedText: 'Do not pluck flowers' }),
      photo({ url: 'https://x.test/clean.jpg', extractedText: '' }),
    ]);
    assert.deepEqual(kept.map((p) => p.url), ['https://x.test/clean.jpg']);
  });

  it('keeps photos when vision found no text', () => {
    const kept = withoutTextPhotos([photo(), photo({ url: 'https://x.test/2.jpg' })]);
    assert.equal(kept.length, 2);
  });

  it('returns empty when every photo contains text', () => {
    assert.deepEqual(withoutTextPhotos([photo({ extractedText: 'I will never let you go' })]), []);
  });

  it('treats whitespace-only extractedText as clean', () => {
    assert.equal(withoutTextPhotos([photo({ extractedText: '  ' })]).length, 1);
  });
});
