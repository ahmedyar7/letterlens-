import type { Amount, Deadline, Extraction } from "@/types";
import { daysUntil, findGermanDates, parseIsoDate } from "./dates";
import { findQuote } from "./textmatch";

// Plan §4.4 + consistency checks (Part A, finding 3). Every model output passes through here before display.
// Failed fields are never dropped: they are shown with "Please verify".

export type VerifyReason =
  | "quote_missing"
  | "quote_not_found"
  | "date_unparseable"
  | "date_out_of_range"
  | "date_mismatch"
  | "date_not_in_quote"
  | "amount_not_positive"
  | "currency_unknown"
  | "amount_not_in_quote";

/** ORIGINAL text indices, end exclusive */
export interface TextSpan {
  start: number;
  end: number;
}

export interface FieldCheck {
  ok: boolean;
  reasons: VerifyReason[];
  span: TextSpan | null;
}

export interface ValidatedDeadline extends Deadline {
  check: FieldCheck;
  daysLeft: number | null;
}

/** currency normalised to "EUR" when recognised */
export interface ValidatedAmount extends Amount {
  check: FieldCheck;
}

export interface ValidatedExtraction extends Omit<Extraction, "deadlines" | "amounts"> {
  deadlines: ValidatedDeadline[];
  amounts: ValidatedAmount[];
  noDeadlineFound: boolean;
  allOk: boolean;
  /** One per action: false when it names an IBAN the letter doesn't contain (LL-008). */
  actionChecks: boolean[];
}

export const REASON_TEXT: Record<VerifyReason, string> = {
  quote_missing: "The model didn't say where in the letter it found this.",
  quote_not_found: "We couldn't find this in the letter text.",
  date_unparseable: "This date isn't a valid calendar date.",
  date_out_of_range: "This date is unusually far in the past or future.",
  date_mismatch: "The date in the letter doesn't match the date shown.",
  date_not_in_quote: "This date isn't written in the letter — it was calculated. Please check it.",
  amount_not_positive: "This amount isn't a positive number.",
  currency_unknown: "We don't recognise this currency.",
  amount_not_in_quote: "This amount doesn't match the number written in the letter.",
};

const MIN_DAYS = -365;
const MAX_DAYS = 730;

function quoteCheck(quote: string, ocrText: string, reasons: VerifyReason[]): TextSpan | null {
  if (!quote.trim()) {
    reasons.push("quote_missing");
    return null;
  }
  const match = findQuote(quote, ocrText);
  if (!match) {
    reasons.push("quote_not_found");
    return null;
  }
  return { start: match.start, end: match.end };
}

/**
 * The letter text the quote matched, widened to whole whitespace-separated tokens (a fuzzy match can start or end
 * inside "15.12.2026"). Dates and amounts are checked against THIS, never against the model's own sourceQuote: a
 * fuzzy match tolerates OCR noise, so a quote that differs from the letter only in a digit would otherwise pass (LL-002).
 */
function letterSlice(ocrText: string, span: TextSpan): string {
  let { start, end } = span;
  while (start > 0 && !/\s/.test(ocrText[start - 1])) start--;
  while (end < ocrText.length && !/\s/.test(ocrText[end])) end++;
  return ocrText.slice(start, end);
}

function check(reasons: VerifyReason[], span: TextSpan | null): FieldCheck {
  return { ok: reasons.length === 0, reasons, span };
}

function validateDeadline(d: Deadline, ocrText: string, now: Date): ValidatedDeadline {
  const reasons: VerifyReason[] = [];
  let daysLeft: number | null = null;
  const parsed = parseIsoDate(d.dateIso);
  if (!parsed) {
    reasons.push("date_unparseable");
  } else {
    daysLeft = daysUntil(d.dateIso, now);
    if (daysLeft < MIN_DAYS || daysLeft > MAX_DAYS) reasons.push("date_out_of_range");
  }
  const span = quoteCheck(d.sourceQuote, ocrText, reasons);
  if (parsed && span) {
    const written = findGermanDates(letterSlice(ocrText, span));
    if (written.length === 0) reasons.push("date_not_in_quote");
    else if (!written.includes(d.dateIso)) reasons.push("date_mismatch");
  }
  return { ...d, check: check(reasons, span), daysLeft };
}

function normalizeCurrency(currency: string): string | null {
  const c = currency.trim().toLowerCase();
  return c === "eur" || c === "€" || c === "euro" ? "EUR" : null;
}

const groupInt = (int: string, sep: string) => int.replace(/\B(?=(\d{3})+(?!\d))/g, sep);

/** How a value can be written in German or English notation: 1234.5 → "1.234,50", "1234,50", "1,234.50", … */
export function amountSpellings(value: number): string[] {
  const cents = Math.round(Math.abs(value) * 100);
  const int = String(Math.floor(cents / 100));
  const frac = String(cents % 100).padStart(2, "0");
  const de = [int, groupInt(int, ".")];
  const en = [int, groupInt(int, ",")];
  const out = new Set<string>();
  for (const i of de) {
    out.add(`${i},${frac}`);
    if (frac.endsWith("0")) out.add(`${i},${frac[0]}`);
  }
  for (const i of en) {
    out.add(`${i}.${frac}`);
    if (frac.endsWith("0")) out.add(`${i}.${frac[0]}`);
  }
  if (frac === "00") for (const i of [...de, ...en]) out.add(i);
  return [...out];
}

function amountInQuote(value: number, quote: string): boolean {
  const q = quote.replace(/\s+/g, " ");
  return amountSpellings(value).some((s) => {
    const escaped = s.replace(/[.,]/g, "\\$&");
    // whole number only: "40" must not match inside "140", "40,00" or "4.040"
    return new RegExp(String.raw`(?<!\d)(?<!\d[.,])${escaped}(?!\d)(?![.,]\d)`).test(q);
  });
}

function validateAmount(a: Amount, ocrText: string): ValidatedAmount {
  const reasons: VerifyReason[] = [];
  if (!(Number.isFinite(a.value) && a.value > 0)) reasons.push("amount_not_positive");
  const currency = normalizeCurrency(a.currency);
  if (!currency) reasons.push("currency_unknown");
  const span = quoteCheck(a.sourceQuote, ocrText, reasons);
  if (span && Number.isFinite(a.value) && !amountInQuote(a.value, letterSlice(ocrText, span))) {
    reasons.push("amount_not_in_quote");
  }
  return { ...a, currency: currency ?? a.currency, check: check(reasons, span) };
}

const ACTION_IBAN_RE = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/gi;
const compact = (s: string) => s.replace(/\s+/g, "").toUpperCase();

/** LL-008: an action may only name an account number that is printed in the letter. */
function actionOk(action: string, ocrCompact: string): boolean {
  return [...action.matchAll(ACTION_IBAN_RE)].every((m) => ocrCompact.includes(compact(m[0])));
}

/** Deadlines sorted by date ascending; unparseable ones last. */
function byDate(a: ValidatedDeadline, b: ValidatedDeadline): number {
  const ua = a.check.reasons.includes("date_unparseable");
  const ub = b.check.reasons.includes("date_unparseable");
  if (ua !== ub) return ua ? 1 : -1;
  return ua ? 0 : a.dateIso.localeCompare(b.dateIso);
}

export function validate(extraction: Extraction, ocrText: string, now: Date = new Date()): ValidatedExtraction {
  const deadlines = extraction.deadlines.map((d) => validateDeadline(d, ocrText, now)).sort(byDate);
  const amounts = extraction.amounts.map((a) => validateAmount(a, ocrText));
  return {
    ...extraction,
    actions: [...extraction.actions],
    piiSpans: extraction.piiSpans.map((p) => ({ ...p })),
    deadlines,
    amounts,
    noDeadlineFound: deadlines.length === 0,
    allOk: deadlines.every((d) => d.check.ok) && amounts.every((a) => a.check.ok),
    actionChecks: extraction.actions.map((a) => actionOk(a, compact(ocrText))),
  };
}
