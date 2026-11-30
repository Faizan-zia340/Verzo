// server/tests/blogKeywords.test.js
// blogKeywords picks the Unsplash search terms: SEO imageKeywords first,
// then the user's keywords, then words from the prompt. Unsplash search is
// English-only, so any keyword with non-Latin characters must be dropped —
// it would return unrelated photos (e.g. a mosque for a blog about speaking).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { blogKeywords } from '../controllers/generatorController.js';

describe('blogKeywords — English only for the photo search', () => {
  it('keeps English SEO imageKeywords', () => {
    assert.deepEqual(
      blogKeywords({ imageKeywords: ['public speaking', 'microphone'] }, 'irrelevant prompt', {}),
      ['public speaking', 'microphone']
    );
  });

  it('drops non-English SEO keywords, keeps the English ones', () => {
    assert.deepEqual(
      blogKeywords({ imageKeywords: ['انداز بیان', 'public speaking', 'مسجد'] }, 'prompt', {}),
      ['public speaking']
    );
  });

  it('drops Urdu user keywords, keeps the English ones', () => {
    assert.deepEqual(
      blogKeywords({}, 'prompt', { keywords: 'انداز بیان, public speaking, شاعر' }),
      ['public speaking']
    );
  });

  it('falls back to prompt words when every keyword is non-English', () => {
    assert.deepEqual(
      blogKeywords({ imageKeywords: ['انداز بیان'] }, 'Write about public speaking skills', { keywords: 'شاعر' }),
      ['public', 'speaking', 'skills']
    );
  });

  it('SEO keywords win over user keywords', () => {
    assert.deepEqual(
      blogKeywords({ imageKeywords: ['microphone'] }, 'prompt', { keywords: 'public speaking' }),
      ['microphone']
    );
  });
});
