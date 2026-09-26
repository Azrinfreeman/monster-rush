import { LOCALES, DEFAULT_LOCALE } from '../data/localization.js';

let current = DEFAULT_LOCALE;

export function setLocale(code) {
  if (LOCALES[code]) {
    current = code;
    document.documentElement.lang = code;
  }
}

/** The one localization service: t('key', {n: 3}) */
export function t(key, vars) {
  let s = LOCALES[current]?.[key] ?? LOCALES[DEFAULT_LOCALE][key];
  if (s === undefined) {
    if (import.meta.env?.DEV) console.warn(`[i18n] missing key: ${key}`);
    return key;
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** Render a fact label produced by the question generators. */
export function factLabelText(label) {
  if (label.kind === 'table') return t('results.table', { n: label.n });
  return label.text;
}
