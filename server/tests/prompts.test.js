import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompt, buildSEOPrompt, LANGUAGE_MAP, LANGUAGE_NAMES, EMAIL_SUBTYPES } from '../utils/prompts.js';

const base = { type: 'blog', prompt: 'drinking more water every day', tone: 'friendly' };

describe('language instructions', () => {
  it('every language has a non-empty instruction (no silent fallback)', () => {
    for (const [key, instruction] of Object.entries(LANGUAGE_MAP)) {
      assert.ok(instruction && instruction.trim().length > 0, `${key} has an empty instruction`);
    }
  });

  it('every language has a display name for the top anchor', () => {
    for (const key of Object.keys(LANGUAGE_MAP)) {
      assert.ok(LANGUAGE_NAMES[key], `${key} is missing from LANGUAGE_NAMES`);
    }
  });

  it('english_us explicitly asks for American English', () => {
    assert.match(LANGUAGE_MAP.english_us, /American English/);
    assert.match(LANGUAGE_MAP.english_us, /US spelling/);
  });

  it('the language anchor is at the very top of the prompt', () => {
    const prompt = buildPrompt({ ...base, language: 'english_us' });
    assert.ok(prompt.startsWith('OUTPUT LANGUAGE — CRITICAL: Write the ENTIRE response in American English.'));
  });

  it('a prompt written in another language still anchors the selected output language', () => {
    // User types the prompt in Roman Urdu but wants English output.
    const prompt = buildPrompt({ ...base, prompt: 'rozana zyada paani peene ke fayde', language: 'english_us' });
    assert.ok(prompt.startsWith('OUTPUT LANGUAGE — CRITICAL: Write the ENTIRE response in American English.'));
    assert.match(prompt, /American English/);
  });

  it('roman urdu anchor names Roman Urdu, not English', () => {
    const prompt = buildPrompt({ ...base, language: 'roman_urdu_karachi' });
    assert.ok(prompt.startsWith('OUTPUT LANGUAGE — CRITICAL: Write the ENTIRE response in Roman Urdu (Karachi street style).'));
  });

  it('urdu anchors Urdu script, not English', () => {
    const prompt = buildPrompt({ ...base, language: 'urdu' });
    assert.ok(prompt.startsWith('OUTPUT LANGUAGE — CRITICAL: Write the ENTIRE response in Urdu (Urdu script).'));
    assert.match(LANGUAGE_MAP.urdu, /اردو/);
    assert.doesNotMatch(prompt, /Write the ENTIRE response in American English/);
  });

  it('the seventy-five new languages anchor their own language, not English', () => {
    for (const [value, name, native] of [
      ['tamil', 'Tamil', /தமிழில்/],
      ['telugu', 'Telugu', /తెలుగులో/],
      ['marathi', 'Marathi', /मराठीत/],
      ['gujarati', 'Gujarati', /ગુજરાતીમાં/],
      ['kannada', 'Kannada', /ಕನ್ನಡದಲ್ಲಿ/],
      ['malayalam', 'Malayalam', /മലയാളത്തിൽ/],
      ['odia', 'Odia', /ଓଡ଼ିଆରେ/],
      ['assamese', 'Assamese', /অসমীয়াত/],
      ['nepali', 'Nepali', /नेपालीमा/],
      ['sinhala', 'Sinhala', /සිංහලෙන්/],
      ['khmer', 'Khmer', /ភាសាខ្មែរ/],
      ['lao', 'Lao', /ພາສາລາວ/],
      ['burmese', 'Burmese', /မြန်မာဘာသာဖြင့်/],
      ['javanese', 'Javanese', /basa Jawa/],
      ['sundanese', 'Sundanese', /basa Sunda/],
      ['cebuano', 'Cebuano', /Sinugbuanon/],
      ['cantonese', 'Cantonese', /廣東話/],
      ['mongolian', 'Mongolian', /монгол хэлээр/],
      ['tibetan', 'Tibetan', /བོད་སྐད/],
      ['uyghur', 'Uyghur', /ئۇيغۇرچە/],
      ['kazakh', 'Kazakh', /қазақ тілінде/],
      ['uzbek', 'Uzbek', /oʻzbek tilida/],
      ['kyrgyz', 'Kyrgyz', /кыргыз тилинде/],
      ['tajik', 'Tajik', /тоҷикӣ/],
      ['turkmen', 'Turkmen', /türkmen dilinde/],
      ['hebrew', 'Hebrew', /בעברית/],
      ['kurdish', 'Kurdish', /kurdî/],
      ['azerbaijani', 'Azerbaijani', /Azərbaycan dilində/],
      ['armenian', 'Armenian', /հայերեն/],
      ['georgian', 'Georgian', /ქართულად/],
      ['czech', 'Czech', /češtině/],
      ['slovak', 'Slovak', /slovenčine/],
      ['hungarian', 'Hungarian', /magyarul/],
      ['romanian', 'Romanian', /română/],
      ['bulgarian', 'Bulgarian', /български/],
      ['greek', 'Greek', /ελληνικά/],
      ['danish', 'Danish', /dansk/],
      ['finnish', 'Finnish', /suomeksi/],
      ['norwegian', 'Norwegian', /norsk/],
      ['swedish', 'Swedish', /svenska/],
      ['croatian', 'Croatian', /hrvatskom/],
      ['serbian', 'Serbian', /српском/],
      ['slovenian', 'Slovenian', /slovenščini/],
      ['lithuanian', 'Lithuanian', /lietuvių/],
      ['latvian', 'Latvian', /latviešu/],
      ['estonian', 'Estonian', /eesti keeles/],
      ['catalan', 'Catalan', /català/],
      ['welsh', 'Welsh', /Gymraeg/],
      ['irish', 'Irish', /Gaeilge/],
      ['maltese', 'Maltese', /bil-Malti/],
      ['bosnian', 'Bosnian', /bosanskom/],
      ['albanian', 'Albanian', /shqip/],
      ['macedonian', 'Macedonian', /македонски/],
      ['belarusian', 'Belarusian', /беларускай/],
      ['esperanto', 'Esperanto', /Esperanto/],
      ['latin', 'Latin', /Latine/],
      ['basque', 'Basque', /euskara batuan/],
      ['icelandic', 'Icelandic', /íslensku/],
      ['galician', 'Galician', /galego/],
      ['luxembourgish', 'Luxembourgish', /Lëtzebuergesch/],
      ['amharic', 'Amharic', /አማርኛ/],
      ['yoruba', 'Yoruba', /Yorùbá/],
      ['igbo', 'Igbo', /Igbo/],
      ['hausa', 'Hausa', /Hausa/],
      ['zulu', 'Zulu', /ngesiZulu/],
      ['xhosa', 'Xhosa', /ngesiXhosa/],
      ['somali', 'Somali', /Soomaali/],
      ['afrikaans', 'Afrikaans', /Afrikaans/],
      ['shona', 'Shona', /chiShona/],
      ['quechua', 'Quechua', /runasimipi/],
      ['guarani', 'Guarani', /guarani/],
      ['haitian_creole', 'Haitian Creole', /kreyòl ayisyen/],
      ['maori', 'Māori', /reo Māori/],
      ['samoan', 'Samoan', /gagana Sāmoa/],
      ['hawaiian', 'Hawaiian', /ʻōlelo Hawaiʻi/],
    ]) {
      const prompt = buildPrompt({ ...base, language: value });
      assert.ok(prompt.startsWith(`OUTPUT LANGUAGE — CRITICAL: Write the ENTIRE response in ${name}.`), value);
      assert.match(LANGUAGE_MAP[value], native);
      assert.doesNotMatch(prompt, /Write the ENTIRE response in American English/);
    }
  });

  it('unknown language falls back to American English', () => {
    const prompt = buildPrompt({ ...base, language: 'klingon' });
    assert.ok(prompt.startsWith('OUTPUT LANGUAGE — CRITICAL: Write the ENTIRE response in American English.'));
  });
});

describe('email subtypes', () => {
  it('cold outreach and newsletter prompts are different', () => {
    const cold = buildPrompt({ ...base, type: 'email', subtype: 'cold_outreach' });
    const news = buildPrompt({ ...base, type: 'email', subtype: 'newsletter' });
    assert.notEqual(cold, news);
    assert.match(cold, /COLD OUTREACH/);
    assert.match(news, /NEWSLETTER/);
  });

  it('unknown email subtype falls back to the general structure', () => {
    const prompt = buildPrompt({ ...base, type: 'email', subtype: 'nonsense' });
    assert.match(prompt, /subject line, greeting, body/);
  });

  it('subtype passed inside details still applies', () => {
    const prompt = buildPrompt({ ...base, type: 'email', details: { subtype: 'apology' } });
    assert.match(prompt, /APOLOGY/);
  });

  it('all documented email subtypes exist', () => {
    for (const key of ['general', 'cold_outreach', 'follow_up', 'newsletter', 'welcome', 'apology', 'job_application', 'thank_you', 'meeting_request']) {
      assert.ok(EMAIL_SUBTYPES[key], `missing email subtype ${key}`);
    }
  });
});

describe('new content types', () => {
  it('cover letter template uses the provided details and never invents experience', () => {
    const prompt = buildPrompt({
      ...base,
      type: 'cover_letter',
      details: { company: 'Acme Corp', role: 'Frontend Developer', senderName: 'Faizan Zia', skills: 'React, TypeScript' },
    });
    assert.match(prompt, /cover letter/i);
    assert.match(prompt, /Acme Corp/);
    assert.match(prompt, /React, TypeScript/);
    assert.match(prompt, /never invent experience/);
  });

  it('resume summary template is short (60-90 words)', () => {
    const prompt = buildPrompt({ ...base, type: 'resume_summary', details: { role: 'Designer', skills: 'Figma' } });
    assert.match(prompt, /60-90 words/);
  });

  it('linkedin template asks for hashtags', () => {
    const prompt = buildPrompt({ ...base, type: 'linkedin' });
    assert.match(prompt, /LinkedIn post/);
    assert.match(prompt, /hashtags/);
  });

  it('social captions subtype returns 3 caption options', () => {
    const prompt = buildPrompt({ ...base, type: 'social', subtype: 'captions' });
    assert.match(prompt, /3 short caption options/);
  });

  it('user keywords reach the prompt as a Keywords line', () => {
    const prompt = buildPrompt({ ...base, details: { keywords: 'real estate investing, first-time buyers', audience: 'First-time investors' } });
    assert.match(prompt, /- Keywords: real estate investing, first-time buyers/);
  });

  it('no Keywords line when the user leaves keywords blank', () => {
    const prompt = buildPrompt({ ...base, details: { keywords: '', audience: 'First-time investors' } });
    assert.doesNotMatch(prompt, /Keywords:/);
  });
});

describe('buildSEOPrompt', () => {
  it('requires imageKeywords in English even for non-English content', () => {
    const prompt = buildSEOPrompt('اندازِ بیاں: بات کہنے کا سلیقہ۔ شاعر اور لکھنے والے اکثر ایسے ہی راستے تلاش کرتے ہیں۔');
    assert.match(prompt, /imageKeywords must be in English/);
  });
});
