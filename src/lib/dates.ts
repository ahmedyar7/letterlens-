import { differenceInCalendarDays, format } from "date-fns";

// Calendar dates in this app are "YYYY-MM-DD" strings meaning a LOCAL calendar day.
// Never round-trip them through UTC (new Date("2026-12-15") is UTC midnight → wrong day west of UTC).

/** Strict YYYY-MM-DD → local midnight. Rejects impossible dates ("2026-02-30") and other formats. */
export function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toIsoDate(d) === iso ? d : null; // round-trip catches 2026-02-30 → 2026-03-02
}

export function toIsoDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function isoFrom(y: number, m: number, d: number): string | null {
  const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return parseIsoDate(iso) ? iso : null;
}

// Numeric: 15.12.2026 / 5.1.2027 / 15.12.26. Not inside longer digit runs (IBANs, reference numbers).
const NUMERIC_RE = /(?<!\d)(?<!\d\.)(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)(?!\.\d)/g;

const MONTHS: [RegExp, number][] = [
  [/^jan/, 1], [/^feb/, 2], [/^(mär|maer|mrz)/, 3], [/^apr/, 4], [/^mai/, 5], [/^jun/, 6],
  [/^jul/, 7], [/^aug/, 8], [/^sep/, 9], [/^okt/, 10], [/^nov/, 11], [/^dez/, 12],
];
export const MONTH_NAMES =
  "Januar|Jan\\.?|Februar|Feb\\.?|März|Maerz|Mär\\.?|Mrz\\.?|April|Apr\\.?|Mai|Juni|Jun\\.?|Juli|Jul\\.?|" +
  "August|Aug\\.?|September|Sept\\.?|Sep\\.?|Oktober|Okt\\.?|November|Nov\\.?|Dezember|Dez\\.?";
// Written: "15. Dezember 2026", "1. Februar 2027", "15 Dezember 2026", "3. Jan. 2027"
const WRITTEN_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(\d{1,2})\.?\s*(${MONTH_NAMES})(?![\p{L}])\s*(\d{4})(?!\d)`,
  "giu",
);

/**
 * Regex source (no capture groups) for ONE date in a format findGermanDates() recognises, e.g. for "geb. <date>".
 * Use with the "iu" flags. Matches are not checked for validity: confirm with findGermanDates().
 */
export const GERMAN_DATE_PATTERN =
  String.raw`(?:\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2})(?!\d)(?!\.\d)` +
  String.raw`|\d{1,2}\.?\s*(?:${MONTH_NAMES})(?![\p{L}])\s*\d{4}(?!\d))`;

function monthNumber(name: string): number {
  const n = name.toLowerCase();
  return MONTHS.find(([re]) => re.test(n))?.[1] ?? 0;
}

/** Every valid German-format date in the text, as ISO strings, in order of appearance. */
export function findGermanDates(text: string): string[] {
  const found: { index: number; iso: string }[] = [];
  for (const m of text.matchAll(NUMERIC_RE)) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const iso = isoFrom(year, Number(m[2]), Number(m[1]));
    if (iso) found.push({ index: m.index, iso });
  }
  for (const m of text.matchAll(WRITTEN_RE)) {
    const iso = isoFrom(Number(m[3]), monthNumber(m[2]), Number(m[1]));
    if (iso) found.push({ index: m.index, iso });
  }
  return found.sort((a, b) => a.index - b.index).map((f) => f.iso);
}

/** Calendar days from `now` to the date; negative = overdue. NaN if the date is invalid. */
export function daysUntil(iso: string, now: Date): number {
  const d = parseIsoDate(iso);
  return d ? differenceInCalendarDays(d, now) : Number.NaN;
}

/** "15.12.2026" (invalid input is returned unchanged) */
export function formatDe(iso: string): string {
  const d = parseIsoDate(iso);
  return d ? format(d, "dd.MM.yyyy") : iso;
}

/** "Tue, 15 Dec 2026" (invalid input is returned unchanged) */
export function formatLong(iso: string): string {
  const d = parseIsoDate(iso);
  return d ? format(d, "EEE, d MMM yyyy") : iso;
}

export function relativeLabel(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days overdue`;
}
