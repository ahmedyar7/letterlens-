import { addDays, addMonths, addWeeks, differenceInCalendarDays, format, type Locale } from "date-fns";
import { DE } from "./countries/de";
import type { CountryPack } from "./countries/types";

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
// Country-specific patterns (formats, month names, deadline words) live in the country pack (plan.md step 1).
// The German exports below keep their names for the code that predates packs.
export const MONTH_NAMES = DE.monthNames;
/** Regex source (no capture groups) for ONE German date. Use with the "iu" flags. Confirm matches with findGermanDates(). */
export const GERMAN_DATE_PATTERN = DE.datePattern;

function monthNumber(name: string, pack: CountryPack): number {
  const n = name.toLowerCase();
  return pack.months.find(([re]) => re.test(n))?.[1] ?? 0;
}

/** Every valid date in the country's formats (German by default), as ISO strings, in order of appearance. */
export function findGermanDates(text: string, pack: CountryPack = DE): string[] {
  const found: { index: number; iso: string }[] = [];
  for (const m of text.matchAll(pack.numericDateRe)) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const iso = isoFrom(year, Number(m[2]), Number(m[1]));
    if (iso) found.push({ index: m.index, iso });
  }
  for (const m of text.matchAll(pack.writtenDateRe)) {
    const iso = isoFrom(Number(m[3]), monthNumber(m[2], pack), Number(m[1]));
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

function periodAmount(raw: string, pack: CountryPack): number | null {
  const word = pack.numberWords[raw.toLowerCase()];
  if (word) return word;
  const n = Number(raw.replace(/[lI|]/g, "1").replace(/O/g, "0"));
  return Number.isInteger(n) && n > 0 && n <= 366 ? n : null;
}

/**
 * Every relative deadline phrase in the text. Needs "innerhalb"/"binnen" or an anchor ("14 Tage nach Erhalt"), so
 * "seit 3 Monaten" or "2 Wochen Urlaub" don't count. No anchor counts as "received" (a German Frist usually runs
 * from receipt), so the user is asked for the date.
 */
export function findRelativePeriods(text: string, pack: CountryPack = DE): RelativePeriod[] {
  const out: RelativePeriod[] = [];
  for (const m of text.matchAll(pack.periodRe)) {
    const [, lead, num, unitWord, anchor] = m;
    if (!lead && !anchor) continue;
    if (pack.workingDayUnitRe.test(unitWord)) continue; // working days need a holiday calendar: leave those to the user
    const amount = periodAmount(num, pack);
    if (!amount) continue;
    const unit: PeriodUnit = pack.weekUnitRe.test(unitWord) ? "week" : pack.monthUnitRe.test(unitWord) ? "month" : "day";
    const from = anchor && pack.letterDateAnchorRe.test(anchor) ? "letter" : "received";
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

/** The date printed on the letter (the first date-only line), or null. */
export function findLetterDate(text: string, pack: CountryPack = DE): string | null {
  for (const line of text.split(/\r?\n/)) {
    if (pack.letterDateLineRe.test(line)) return findGermanDates(line, pack)[0] ?? null;
  }
  return null;
}
