import en from './en.json';
import de from './de.json';
import fr from './fr.json';
import it from './it.json';
import type { DayTicket, Reason } from '../lib/types.ts';

export const LANGS = ['en', 'de', 'fr', 'it'] as const;
export type Lang = (typeof LANGS)[number];
export type Key = keyof typeof en;
// The type check fails if a language misses a text.
const TEXTS: Record<Lang, Record<Key, string>> = { en, de, fr, it };
const LOCALES: Record<Lang, string> = { en: 'en-GB', de: 'de-CH', fr: 'fr-CH', it: 'it-CH' };

export const langPaths = () => LANGS.map((lang) => ({ params: { lang } }));

/** A link inside the site, e.g. href('de', 'compare/'). */
export const href = (lang: Lang, path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${lang}/${path}`;

export function useLang(lang: Lang) {
  const locale = LOCALES[lang];
  const tz = 'Europe/Zurich';
  const t = (key: Key, values: Record<string, string | number> = {}) =>
    TEXTS[lang][key].replace(/\{(\w+)\}/g, (_, name: string) => {
      const v = values[name];
      if (v === undefined) throw new Error(`Text "${key}" needs a value for {${name}}`);
      return typeof v === 'number' ? num(v) : v;
    });
  const num = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n || 0); // "|| 0" turns -0 into 0
  const noon = (date: string) => new Date(`${date}T12:00:00Z`);
  return {
    t,
    /** "Label: value", with the space French puts before a colon. */
    pair: (label: string, value: string) => `${label}${lang === 'fr' ? '\u00a0' : ''}: ${value}`,
    num,
    /** "CHF 75", "CHF 53–84" or "from CHF 89". */
    chf: ({ min, max }: DayTicket) => (max === null ? t('price.from', { min }) : max === min ? `CHF ${min}` : `CHF ${min}–${max}`),
    reason: (r: Reason) => t(`reason.${r.key}`, r.value === undefined ? {} : { value: r.value }),
    weekday: (date: string, style: 'long' | 'short' = 'long') =>
      new Intl.DateTimeFormat(locale, { weekday: style, timeZone: tz }).format(noon(date)),
    dayMonth: (date: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: tz }).format(noon(date)),
    fullDate: (date: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(noon(date)),
    dateTime: (iso: string) =>
      new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(new Date(iso)),
    hour: (h: number) => `${String(h).padStart(2, '0')}:00`,
  };
}
