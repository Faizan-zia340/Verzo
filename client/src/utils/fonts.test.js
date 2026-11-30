import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCRIPT_GROUPS, scriptOf, resolveFont, fontStack, googleFontsUrl,
} from './fonts.js';

const ALL_108 = [
  'english_us', 'english_uk', 'urdu', 'roman_urdu_karachi', 'roman_urdu_lahore', 'punjabi',
  'pashto', 'sindhi', 'hindi', 'bengali', 'tamil', 'telugu',
  'marathi', 'gujarati', 'kannada', 'malayalam', 'odia', 'assamese',
  'nepali', 'sinhala', 'vietnamese', 'thai', 'malay', 'tagalog',
  'indonesian', 'khmer', 'lao', 'burmese', 'javanese', 'sundanese',
  'cebuano', 'chinese_simplified', 'japanese', 'korean', 'cantonese', 'mongolian',
  'tibetan', 'uyghur', 'kazakh', 'uzbek', 'kyrgyz', 'tajik',
  'turkmen', 'arabic_msa', 'arabic_gulf', 'persian', 'turkish', 'hebrew',
  'kurdish', 'azerbaijani', 'armenian', 'georgian', 'spanish_spain', 'french',
  'german', 'italian', 'dutch', 'russian', 'polish', 'ukrainian',
  'czech', 'slovak', 'hungarian', 'romanian', 'bulgarian', 'greek',
  'danish', 'finnish', 'norwegian', 'swedish', 'croatian', 'serbian',
  'slovenian', 'lithuanian', 'latvian', 'estonian', 'catalan', 'welsh',
  'irish', 'maltese', 'bosnian', 'albanian', 'macedonian', 'belarusian',
  'esperanto', 'latin', 'basque', 'icelandic', 'galician', 'luxembourgish',
  'swahili', 'amharic', 'yoruba', 'igbo', 'hausa', 'zulu',
  'xhosa', 'somali', 'afrikaans', 'shona', 'spanish_latam', 'portuguese_brazil',
  'quechua', 'guarani', 'haitian_creole', 'maori', 'samoan', 'hawaiian',
];

// Most scripts ship 5 Google Fonts, but Lao, Myanmar, Tibetan and Georgian
// only ship 2-4 real families — never list a font that does not exist.
test('every script group lists at least 2 unique fonts', () => {
  for (const [key, group] of Object.entries(SCRIPT_GROUPS)) {
    assert.ok(group.fonts.length >= 2, `${key} should list at least 2 fonts`);
    assert.equal(new Set(group.fonts).size, group.fonts.length, `${key} fonts must be unique`);
    if (group.defaultFont) assert.ok(group.fonts.includes(group.defaultFont), `${key} default must be in its list`);
  }
});

test('all 108 generation languages map to a script group', () => {
  assert.equal(ALL_108.length, 108);
  for (const lang of ALL_108) assert.ok(SCRIPT_GROUPS[scriptOf(lang)], `${lang} has no script group`);
});

test('Thai maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('thai'), 'thai');
  assert.equal(resolveFont('thai'), 'Noto Sans Thai');
});

test('Tamil maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('tamil'), 'tamil');
  assert.equal(resolveFont('tamil'), 'Noto Sans Tamil');
});

test('Telugu maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('telugu'), 'telugu');
  assert.equal(resolveFont('telugu'), 'Noto Sans Telugu');
});

test('Gujarati maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('gujarati'), 'gujarati');
  assert.equal(resolveFont('gujarati'), 'Noto Sans Gujarati');
});

test('Kannada maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('kannada'), 'kannada');
  assert.equal(resolveFont('kannada'), 'Noto Sans Kannada');
});

test('Malayalam maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('malayalam'), 'malayalam');
  assert.equal(resolveFont('malayalam'), 'Noto Sans Malayalam');
});

test('Odia maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('odia'), 'odia');
  assert.equal(resolveFont('odia'), 'Noto Sans Oriya');
});

test('Sinhala maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('sinhala'), 'sinhala');
  assert.equal(resolveFont('sinhala'), 'Noto Sans Sinhala');
});

test('Khmer maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('khmer'), 'khmer');
  assert.equal(resolveFont('khmer'), 'Noto Sans Khmer');
});

test('Lao maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('lao'), 'lao');
  assert.equal(resolveFont('lao'), 'Noto Sans Lao');
});

test('Myanmar maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('burmese'), 'myanmar');
  assert.equal(resolveFont('myanmar'), 'Noto Sans Myanmar');
});

test('Tibetan maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('tibetan'), 'tibetan');
  assert.equal(resolveFont('tibetan'), 'Noto Serif Tibetan');
});

test('Hebrew maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('hebrew'), 'hebrew');
  assert.equal(resolveFont('hebrew'), 'Noto Sans Hebrew');
});

test('Armenian maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('armenian'), 'armenian');
  assert.equal(resolveFont('armenian'), 'Noto Sans Armenian');
});

test('Georgian maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('georgian'), 'georgian');
  assert.equal(resolveFont('georgian'), 'Noto Sans Georgian');
});

test('Ethiopic maps to its own script group with a Noto default', () => {
  assert.equal(scriptOf('amharic'), 'ethiopic');
  assert.equal(resolveFont('ethiopic'), 'Noto Sans Ethiopic');
});

test('Greek maps to its own script group with no webfont default', () => {
  assert.equal(scriptOf('greek'), 'greek');
  assert.equal(resolveFont('greek'), null);
});

test('blog post languages map to a script group', () => {
  assert.equal(scriptOf('urdu'), 'arabic');
  assert.equal(scriptOf('roman-urdu'), 'latin');
  assert.equal(scriptOf('english'), 'latin');
});

test('Urdu defaults to Noto Nastaliq Urdu, Latin to the system stack', () => {
  assert.equal(resolveFont('arabic'), 'Noto Nastaliq Urdu');
  assert.equal(resolveFont('latin'), null);
});

test('font stack falls back gracefully', () => {
  assert.match(fontStack('arabic', 'Noto Nastaliq Urdu'), /Noto Nastaliq Urdu/);
  assert.equal(fontStack('latin', null), SCRIPT_GROUPS.latin.fallback);
});

test('Google Fonts URL is well-formed', () => {
  assert.equal(
    googleFontsUrl('Noto Nastaliq Urdu'),
    'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu&display=swap',
  );
});
