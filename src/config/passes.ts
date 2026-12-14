import type { PassId } from '../lib/types.ts';

// Season passes shown on each resort page. Which resorts each one covers is in src/data/resorts.json.
// Adult prices in CHF. Check once a season against the links below. Last checked: 14 December 2026.
export const PASSES: { id: PassId; name: string; chf: number; url: string }[] = [
  { id: 'magic', name: 'Magic Pass', chf: 944, url: 'https://www.magicpass.ch/en/page/the-magic-pass-2642' },
  // The cheaper "Limited" version. It allows 4 visits a season to Zermatt and 4 to the 4 Vallées.
  { id: 'snowpass', name: 'Snowpass Valais Limited', chf: 1635, url: 'https://www.rmv-wbb.ch/produkte' },
];
/** The Snowpass version without a visit limit. */
export const SNOWPASS_UNLIMITED_CHF = 2100;
