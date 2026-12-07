import { addDays, addMonths, addWeeks, differenceInCalendarDays, format, type Locale } from "date-fns";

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
/** P-21: `locale` (date-fns) for German or Turkish day and month names; English by default. */
export function formatLong(iso: string, locale?: Locale): string {
  const d = parseIsoDate(iso);
  return d ? format(d, "EEE, d MMM yyyy", { locale }) : iso;
}

export function relativeLabel(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days overdue`;
}

// ---- P-08: relative deadlines ("innerhalb von 14 Tagen nach Zugang") ----

export type PeriodUnit = "day" | "week" | "month";

export interface RelativePeriod {
  amount: number;
  unit: PeriodUnit;
  /** "letter": counted from the date printed on the letter. "received": from the day the user received it. */
  from: "letter" | "received";
  /** where the phrase is in the text (index, end exclusive) */
  start: number;
  end: number;
}

const NUMBER_WORDS: Record<string, number> = {
  ein: 1, eine: 1, einer: 1, eines: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8,
  neun: 9, zehn: 10, elf: 11, zwölf: 12, vierzehn: 14, einundzwanzig: 21, dreißig: 30,
};
// Digits as OCR may read them: "l4" / "I4" / "|4" (1), "O" (0).
const PERIOD_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:(innerhalb|binnen)[ \t]+(?:von[ \t]+)?)?` +
    String.raw`([\dlI|O]{1,3}|${Object.keys(NUMBER_WORDS).join("|")})[ \t]+` +
    String.raw`(Kalendertag(?:e|en)?|Werktag(?:e|en)?|Tag(?:e|en)?|Woche(?:n)?|Monat(?:s|e|en)?)(?![\p{L}])` +
    // the anchor: "nach Zugang", "ab Datum dieses Schreibens", … (up to 40 characters later, same sentence; line
    // breaks allowed: OCR splits "innerhalb von 14 Tagen\n\nnach Datum dieses Schreibens", sample 03)
    String.raw`(?:[^.]{0,40}?(?<![\p{L}])(?:nach|ab|seit)\s+(?:(?:dem|der|des|diesem)\s+)?` +
    String.raw`(Datum|Briefdatum|Ausstellungsdatum|Rechnungsdatum|Zugang|Erhalt|Zustellung|Bekanntgabe|Empfang|Eingang))?`,
  "giu",
);

function periodAmount(raw: string): number | null {
  const word = NUMBER_WORDS[raw.toLowerCase()];
  if (word) return word;
  const n = Number(raw.replace(/[lI|]/g, "1").replace(/O/g, "0"));
  return Number.isInteger(n) && n > 0 && n <= 366 ? n : null;
}

/**
 * Every relative deadline phrase in the text. Needs "innerhalb"/"binnen" or an anchor ("14 Tage nach Erhalt"), so
 * "seit 3 Monaten" or "2 Wochen Urlaub" don't count. No anchor counts as "received" (a German Frist usually runs
 * from receipt), so the user is asked for the date.
 */
export function findRelativePeriods(text: string): RelativePeriod[] {
  const out: RelativePeriod[] = [];
  for (const m of text.matchAll(PERIOD_RE)) {
    const [, lead, num, unitWord, anchor] = m;
    if (!lead && !anchor) continue;
    if (/^werktag/i.test(unitWord)) continue; // working days need a holiday calendar: leave those to the user
    const amount = periodAmount(num);
    if (!amount) continue;
    const unit: PeriodUnit = /^woche/i.test(unitWord) ? "week" : /^monat/i.test(unitWord) ? "month" : "day";
    const from = anchor && /datum/i.test(anchor) ? "letter" : "received";
    out.push({ amount, unit, from, start: m.index, end: m.index + m[0].length });
  }
  return out;
}

/**
 * The date + period. shortcut: no §193 BGB shift (a Frist ending on a weekend or holiday moves to the next working
 * day), so the result can be up to 3 days early, never late. Upgrade if users report it.
 */
export function addPeriod(iso: string, p: Pick<RelativePeriod, "amount" | "unit">): string | null {
  const d = parseIsoDate(iso);
  if (!d) return null;
  return toIsoDate(p.unit === "day" ? addDays(d, p.amount) : p.unit === "week" ? addWeeks(d, p.amount) : addMonths(d, p.amount));
}

// A line that is only the letter's date: "Datum: 25.11.2026", "Musterstadt, 20.11.2026", "Berlin, den 3. Mai 2026".
const LETTER_DATE_LINE_RE = new RegExp(
  String.raw`^[ \t]*(?:Datum:?[ \t]*|[\p{L}][\p{L} .()-]*,[ \t]*(?:den[ \t]+)?)?(?:${GERMAN_DATE_PATTERN})[ \t]*$`,
  "iu",
);

/** The date printed on the letter (the first date-only line), or null. */
export function findLetterDate(text: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    if (LETTER_DATE_LINE_RE.test(line)) return findGermanDates(line)[0] ?? null;
  }
  return null;
}
