import { useCallback, useEffect, useState } from 'react';

// One font list per script. Each list holds the 5 most-used Google Fonts for
// that script; `defaultFont: null` means the site's system stack (no webfont
// is loaded, so the page looks exactly as before until the user picks one).
export const SCRIPT_GROUPS = {
  latin: {
    label: 'Latin',
    rtl: false,
    fallback: 'ui-sans-serif, system-ui, sans-serif',
    defaultFont: null,
    fonts: ['Inter', 'Roboto', 'Open Sans', 'Lora', 'Merriweather'],
  },
  arabic: {
    label: 'Arabic',
    rtl: true,
    fallback: 'serif',
    defaultFont: 'Noto Nastaliq Urdu',
    fonts: ['Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'Gulzar', 'Amiri', 'Almarai'],
  },
  devanagari: {
    label: 'Devanagari',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Devanagari',
    fonts: ['Noto Sans Devanagari', 'Tiro Devanagari Hindi', 'Rozha One', 'Yatra One', 'Baloo 2'],
  },
  bengali: {
    label: 'Bengali',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Bengali',
    fonts: ['Noto Sans Bengali', 'Noto Serif Bengali', 'Baloo Da 2', 'Hind Siliguri', 'Anek Bangla'],
  },
  cyrillic: {
    label: 'Cyrillic',
    rtl: false,
    fallback: 'ui-sans-serif, system-ui, sans-serif',
    defaultFont: null,
    // The five Latin fonts all ship Cyrillic subsets, so they cover Russian.
    fonts: ['Inter', 'Roboto', 'Open Sans', 'Lora', 'Merriweather'],
  },
  chinese: {
    label: 'Chinese',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans SC',
    fonts: ['Noto Sans SC', 'Noto Serif SC', 'ZCOOL XiaoWei', 'Ma Shan Zheng', 'Zhi Mang Xing'],
  },
  japanese: {
    label: 'Japanese',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans JP',
    fonts: ['Noto Sans JP', 'Noto Serif JP', 'Zen Kaku Gothic New', 'Shippori Mincho', 'Kosugi Maru'],
  },
  korean: {
    label: 'Korean',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans KR',
    fonts: ['Noto Sans KR', 'Noto Serif KR', 'Gowun Dodum', 'Gowun Batang', 'Black Han Sans'],
  },
  thai: {
    label: 'Thai',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Thai',
    fonts: ['Noto Sans Thai', 'Noto Serif Thai', 'Kanit', 'Sarabun', 'Prompt'],
  },
  tamil: {
    label: 'Tamil',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Tamil',
    fonts: ['Noto Sans Tamil', 'Noto Serif Tamil', 'Catamaran', 'Mukta Malar', 'Hind Madurai'],
  },
  telugu: {
    label: 'Telugu',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Telugu',
    fonts: ['Noto Sans Telugu', 'Noto Serif Telugu', 'Mallanna', 'Mandali', 'Tenali Ramakrishna'],
  },
  gujarati: {
    label: 'Gujarati',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Gujarati',
    fonts: ['Noto Sans Gujarati', 'Noto Serif Gujarati', 'Mukta Vaani', 'Hind Vadodara', 'Rasa'],
  },
  kannada: {
    label: 'Kannada',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Kannada',
    fonts: ['Noto Sans Kannada', 'Noto Serif Kannada', 'Baloo Tamma 2', 'Anek Kannada', 'Tiro Kannada'],
  },
  malayalam: {
    label: 'Malayalam',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Malayalam',
    fonts: ['Noto Sans Malayalam', 'Noto Serif Malayalam', 'Baloo Chettan 2', 'Manjari', 'Chilanka'],
  },
  odia: {
    label: 'Odia',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Oriya',
    fonts: ['Noto Sans Oriya', 'Noto Serif Oriya', 'Baloo Bhaina 2', 'Anek Odia', 'Alkatra'],
  },
  sinhala: {
    label: 'Sinhala',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Sinhala',
    fonts: ['Noto Sans Sinhala', 'Noto Serif Sinhala', 'Abhaya Libre', 'Yaldevi', 'Gemunu Libre'],
  },
  khmer: {
    label: 'Khmer',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Khmer',
    fonts: ['Noto Sans Khmer', 'Noto Serif Khmer', 'Battambang', 'Siemreap', 'Kantumruy Pro'],
  },
  lao: {
    label: 'Lao',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Lao',
    fonts: ['Noto Sans Lao', 'Noto Serif Lao', 'Noto Sans Lao Looped', 'Phetsarath'],
  },
  myanmar: {
    label: 'Myanmar',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Myanmar',
    fonts: ['Noto Sans Myanmar', 'Noto Serif Myanmar', 'Padauk'],
  },
  tibetan: {
    label: 'Tibetan',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Serif Tibetan',
    fonts: ['Noto Serif Tibetan', 'Jomolhari', 'Uchen'],
  },
  hebrew: {
    label: 'Hebrew',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Hebrew',
    fonts: ['Noto Sans Hebrew', 'Noto Serif Hebrew', 'Heebo', 'Rubik', 'Assistant'],
  },
  armenian: {
    label: 'Armenian',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Armenian',
    fonts: ['Noto Sans Armenian', 'Noto Serif Armenian', 'Handjet', 'Iosevka Charon', 'Tiny5'],
  },
  georgian: {
    label: 'Georgian',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Georgian',
    fonts: ['Noto Sans Georgian', 'Noto Serif Georgian'],
  },
  ethiopic: {
    label: 'Ethiopic',
    rtl: false,
    fallback: 'sans-serif',
    defaultFont: 'Noto Sans Ethiopic',
    fonts: ['Noto Sans Ethiopic', 'Noto Serif Ethiopic', 'Abyssinica SIL', 'Agbalumo', 'Menbere'],
  },
  greek: {
    label: 'Greek',
    rtl: false,
    fallback: 'sans-serif',
    // The five Latin fonts all ship Greek subsets, so they cover Greek.
    defaultFont: null,
    fonts: ['Inter', 'Roboto', 'Open Sans', 'Lora', 'Merriweather'],
  },
};

// Generation languages (Generator.jsx) + blog post `language` frontmatter.
export const LANGUAGE_SCRIPT = {
  english_us: 'latin', english_uk: 'latin',
  roman_urdu_karachi: 'latin', roman_urdu_lahore: 'latin',
  arabic_msa: 'arabic', arabic_gulf: 'arabic', persian: 'arabic',
  punjabi: 'arabic', pashto: 'arabic', sindhi: 'arabic',
  spanish_latam: 'latin', spanish_spain: 'latin', french: 'latin',
  german: 'latin', portuguese_brazil: 'latin', italian: 'latin',
  dutch: 'latin', turkish: 'latin', indonesian: 'latin', swahili: 'latin',
  vietnamese: 'latin', malay: 'latin', tagalog: 'latin', polish: 'latin',
  russian: 'cyrillic', ukrainian: 'cyrillic',
  hindi: 'devanagari', bengali: 'bengali',
  chinese_simplified: 'chinese', japanese: 'japanese', korean: 'korean',
  thai: 'thai',
  tamil: 'tamil',
  telugu: 'telugu',
  gujarati: 'gujarati',
  kannada: 'kannada',
  malayalam: 'malayalam',
  odia: 'odia',
  sinhala: 'sinhala',
  khmer: 'khmer',
  lao: 'lao',
  burmese: 'myanmar',
  tibetan: 'tibetan',
  hebrew: 'hebrew',
  armenian: 'armenian',
  georgian: 'georgian',
  amharic: 'ethiopic',
  greek: 'greek',
  marathi: 'devanagari', nepali: 'devanagari',
  assamese: 'bengali',
  cantonese: 'chinese',
  mongolian: 'cyrillic', kazakh: 'cyrillic', kyrgyz: 'cyrillic', tajik: 'cyrillic', bulgarian: 'cyrillic', serbian: 'cyrillic', macedonian: 'cyrillic', belarusian: 'cyrillic',
  uyghur: 'arabic', kurdish: 'arabic',
  javanese: 'latin', sundanese: 'latin', cebuano: 'latin', uzbek: 'latin', turkmen: 'latin', azerbaijani: 'latin', czech: 'latin', slovak: 'latin', hungarian: 'latin', romanian: 'latin', danish: 'latin', finnish: 'latin', norwegian: 'latin', swedish: 'latin', croatian: 'latin', slovenian: 'latin', lithuanian: 'latin', latvian: 'latin', estonian: 'latin', catalan: 'latin', welsh: 'latin', irish: 'latin', maltese: 'latin', bosnian: 'latin', albanian: 'latin', yoruba: 'latin', igbo: 'latin', hausa: 'latin', zulu: 'latin', xhosa: 'latin', somali: 'latin', afrikaans: 'latin', shona: 'latin', quechua: 'latin', guarani: 'latin', haitian_creole: 'latin', maori: 'latin', samoan: 'latin', hawaiian: 'latin', esperanto: 'latin', latin: 'latin', basque: 'latin', icelandic: 'latin', galician: 'latin', luxembourgish: 'latin',
  english: 'latin', 'roman-urdu': 'latin', urdu: 'arabic',
};

export const scriptOf = (language) => LANGUAGE_SCRIPT[language] || 'latin';
export const groupOf = (script) => SCRIPT_GROUPS[script] || SCRIPT_GROUPS.latin;

const storageKey = (script) => `penlix-font-${script}`;

export function getFontChoice(script) {
  try {
    const saved = localStorage.getItem(storageKey(script));
    return saved && groupOf(script).fonts.includes(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function resolveFont(script) {
  return getFontChoice(script) || groupOf(script).defaultFont;
}

export function fontStack(script, family) {
  const group = groupOf(script);
  return family ? `'${family}', ${group.fallback}` : group.fallback;
}

export function googleFontsUrl(family) {
  return `https://fonts.googleapis.com/css2?family=${family.split(' ').join('+')}&display=swap`;
}

// Loads a font on demand — only the chosen/default font is ever fetched,
// never the whole list.
const loadedFonts = new Set();
export function ensureFontLoaded(family) {
  if (!family || loadedFonts.has(family) || typeof document === 'undefined') return;
  loadedFonts.add(family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = googleFontsUrl(family);
  document.head.appendChild(link);
}

// Content font for one script: persisted choice, on-demand loading, and the
// CSS values (stack, direction, line height) a reader needs. RTL scripts
// (Urdu, Arabic, Persian) get a taller line height — Nastaliq needs it.
export function useContentFont(script) {
  const group = groupOf(script);
  const [font, setFontState] = useState(() => resolveFont(script));
  useEffect(() => { setFontState(resolveFont(script)); }, [script]);
  useEffect(() => { ensureFontLoaded(font); }, [font]);
  const setFont = useCallback((name) => {
    try { localStorage.setItem(storageKey(script), name || ''); } catch {}
    setFontState(name || group.defaultFont);
  }, [script, group.defaultFont]);
  return {
    font, setFont,
    fonts: group.fonts,
    stack: fontStack(script, font),
    dir: group.rtl ? 'rtl' : 'ltr',
    lineHeight: group.rtl ? 2 : undefined,
  };
}
