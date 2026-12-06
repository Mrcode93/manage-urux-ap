import { INTL_LOCALE, type Language } from '@/i18n/languages';

const EASTERN_DIGITS = /[٠-٩۰-۹]/g;

/**
 * The app always shows Western digits (0-9), in Arabic too. Converts
 * Arabic-Indic (٠-٩) and Persian (۰-۹) digits plus Arabic number punctuation.
 */
export function toLatinDigits(value: string): string {
  return value
    .replace(EASTERN_DIGITS, (d) => String((d.charCodeAt(0) & 0xf) % 10))
    .replace(/٪/g, '%')
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
}

const cache = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>();

// Privacy mode: money and counts render as a fixed mask. Set from the settings store at the root.
const MASK = '••••';
let masked = false;
export function setPrivacyMasking(on: boolean): void {
  masked = on;
}

function numberFormatter(language: Language, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `n|${language}|${JSON.stringify(options)}`;
  let f = cache.get(key) as Intl.NumberFormat | undefined;
  if (!f) {
    f = new Intl.NumberFormat(INTL_LOCALE[language], options);
    cache.set(key, f);
  }
  return f;
}

function dateFormatter(language: Language, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `d|${language}|${JSON.stringify(options)}`;
  let f = cache.get(key) as Intl.DateTimeFormat | undefined;
  if (!f) {
    f = new Intl.DateTimeFormat(INTL_LOCALE[language], options);
    cache.set(key, f);
  }
  return f;
}

/** Grouped integer: 12,480 */
export function formatCount(value: number | undefined, language: Language): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  if (masked) return MASK;
  return toLatinDigits(numberFormatter(language, { maximumFractionDigits: 0 }).format(value));
}

/** Money with the currency code after it, no decimals: 1,250,000 IQD */
export function formatMoney(value: number | undefined, currency: string, language: Language): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  return `${formatCount(value, language)} ${currency}`;
}

/** "19 Nov 2026, 3:40 PM" from an ISO timestamp. */
export function formatDateTime(iso: string | undefined, language: Language): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return toLatinDigits(
    dateFormatter(language, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date),
  );
}

/** "19 Nov 2026" */
export function formatDate(iso: string | undefined | null, language: Language): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return toLatinDigits(dateFormatter(language, { day: 'numeric', month: 'short', year: 'numeric' }).format(date));
}

/**
 * Wraps user content in Unicode first-strong isolates so a Latin name inside
 * Arabic text (or the reverse) can't flip the surrounding paragraph.
 */
export function isolate(text: string): string {
  return `⁨${text}⁩`;
}

/** "Nov 2026" from a 1-based month. */
export function formatMonth(year: number, month: number, language: Language): string {
  return toLatinDigits(dateFormatter(language, { month: 'short', year: 'numeric' }).format(new Date(year, month - 1, 1)));
}

/** Seconds → "3d 4h" / "4h 12m". */
export function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86_400);
  const h = Math.floor((seconds % 86_400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}
