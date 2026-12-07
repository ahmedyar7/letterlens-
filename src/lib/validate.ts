import type { Amount, Deadline, Extraction } from "@/types";
import { addPeriod, daysUntil, findGermanDates, findLetterDate, findRelativePeriods, parseIsoDate, type RelativePeriod } from "./dates";
import { getConfig } from "./config";
import { HINT_TYPES, type HintType, type LetterTypeHints } from "./prompts";
import { escapeRe, normalizeCurrency } from "./text";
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

/** P-08: how a date was calculated from a relative deadline ("14 days after …"), never written in the letter. */
export interface Calculated {
  amount: number;
  unit: RelativePeriod["unit"];
  from: RelativePeriod["from"];
  /** the start date: the letter's date, or the date the user received it */
  fromIso: string;
}

export interface ValidatedDeadline extends Deadline {
  check: FieldCheck;
  daysLeft: number | null;
  calculated?: Calculated;
}

/** P-08: "within N days of receiving the letter". The model leaves these out; the user enters the date received. */
export interface ReceivedPeriod {
  amount: number;
  unit: RelativePeriod["unit"];
  span: TextSpan;
}

/** currency normalised to "EUR" when recognised */
export interface ValidatedAmount extends Amount {
  check: FieldCheck;
}

/** P-11: the model's letter type has none of its keywords in the letter, but another type's keyword is there. */
export interface TypeMismatch {
  /** the type the keyword points to */
  suggested: HintType;
  /** the keyword as written in the letter */
  word: string;
}

/**
 * P-18: wording in the letter that scam letters often use. A hint to double-check the sender, never a verdict.
 * `word` is the matched keyword, or only the country code for an IBAN (no account numbers kept here).
 */
export interface RedFlag {
  kind: "foreign_iban" | "unusual_payment" | "pressure";
  word: string;
}

export interface ValidatedExtraction extends Omit<Extraction, "deadlines" | "amounts"> {
  typeMismatch: TypeMismatch | null;
  redFlags: RedFlag[];
  deadlines: ValidatedDeadline[];
  amounts: ValidatedAmount[];
  noDeadlineFound: boolean;
  receivedPeriods: ReceivedPeriod[];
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

/**
 * P-08: "innerhalb von 14 Tagen nach Datum dieses Schreibens". Both facts are printed in the letter, so the date is
 * computed here, not taken from the model (which may count wrong). Only when the quote has no date of its own.
 */
function calculateFromLetter(slice: string, letterDate: string | null): { dateIso: string; calculated: Calculated } | null {
  if (!letterDate || findGermanDates(slice).length > 0) return null;
  const p = findRelativePeriods(slice).find((r) => r.from === "letter");
  const dateIso = p && addPeriod(letterDate, p);
  return p && dateIso ? { dateIso, calculated: { amount: p.amount, unit: p.unit, from: "letter", fromIso: letterDate } } : null;
}

function validateDeadline(model: Deadline, ocrText: string, letterDate: string | null, now: Date): ValidatedDeadline {
  const quoteReasons: VerifyReason[] = [];
  const span = quoteCheck(model.sourceQuote, ocrText, quoteReasons);
  const calc = span ? calculateFromLetter(letterSlice(ocrText, span), letterDate) : null;
  const d = calc ? { ...model, dateIso: calc.dateIso } : model;

  const reasons: VerifyReason[] = [];
  let daysLeft: number | null = null;
  const parsed = parseIsoDate(d.dateIso);
  if (!parsed) {
    reasons.push("date_unparseable");
  } else {
    daysLeft = daysUntil(d.dateIso, now);
    if (daysLeft < MIN_DAYS || daysLeft > MAX_DAYS) reasons.push("date_out_of_range");
  }
  reasons.push(...quoteReasons);
  if (parsed && span && !calc) {
    const written = findGermanDates(letterSlice(ocrText, span));
    if (written.length === 0) reasons.push("date_not_in_quote");
    else if (!written.includes(d.dateIso)) reasons.push("date_mismatch");
  }
  return { ...d, check: check(reasons, span), daysLeft, ...(calc && { calculated: calc.calculated }) };
}

/**
 * P-08: the deadline for a "within N days of receipt" period, from the date the user typed. Only a date from the
 * past year counts (audit): a typo like 2062 or 0202 must not become a far-off deadline that looks verified.
 */
export function deadlineFromReceived(period: ReceivedPeriod, receivedIso: string, now: Date): ValidatedDeadline | null {
  const ago = -daysUntil(receivedIso, now);
  if (!(ago >= 0 && ago <= -MIN_DAYS)) return null;
  const dateIso = addPeriod(receivedIso, period);
  if (!dateIso) return null;
  const calculated: Calculated = { amount: period.amount, unit: period.unit, from: "received", fromIso: receivedIso };
  return { dateIso, what: "", sourceQuote: "", check: { ok: true, reasons: [], span: period.span }, daysLeft: daysUntil(dateIso, now), calculated };
}

/** "Received"-anchored periods in the letter that no deadline quote already covers. */
function receivedPeriods(ocrText: string, deadlines: ValidatedDeadline[]): ReceivedPeriod[] {
  const covered = (s: number, e: number) => deadlines.some((d) => d.check.span && d.check.span.start < e && s < d.check.span.end);
  const seen = new Set<string>(); // one row per period: a notice often repeats it in the Rechtsbehelfsbelehrung
  return findRelativePeriods(ocrText)
    .filter((p) => p.from === "received" && !covered(p.start, p.end))
    .filter((p) => !seen.has(`${p.amount}${p.unit}`) && seen.add(`${p.amount}${p.unit}`))
    .map((p) => ({ amount: p.amount, unit: p.unit, span: { start: p.start, end: p.end } }));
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

/**
 * The first keyword of this type in the text, at the start of a word ("Steuer" in "Steuerbescheid"), or null.
 * Keywords of 3 letters or fewer must be whole words: "Gas", not "Gasse" or "Gast".
 */
function keywordIn(text: string, words: string[] = []): string | null {
  for (const w of words) {
    const end = w.length <= 3 ? "(?![\\p{L}])" : "";
    const m = new RegExp(`(?<![\\p{L}])${escapeRe(w)}${end}`, "iu").exec(text);
    if (m) return m[0];
  }
  return null;
}

/**
 * P-11: a cheap cross-check of the letter type against the German keywords from the prompt (Remote Config can change
 * them). Only flags a clear contradiction, never "no keyword at all": a letter can name its type in other words.
 */
export function checkLetterType(letterType: Extraction["letterType"], ocrText: string, hints: LetterTypeHints): TypeMismatch | null {
  // "other" (university, bank, Jobcenter …) letters often name other types' words ("Nachweis Ihrer Krankenkasse").
  if (letterType === "other" || keywordIn(ocrText, hints[letterType])) return null;
  for (const type of HINT_TYPES) {
    if (type === letterType) continue;
    const word = keywordIn(ocrText, hints[type]);
    if (word) return { suggested: type, word };
  }
  return null;
}

// German offices and companies ask for bank transfers to German IBANs, never for vouchers, crypto or cash transfers.
const UNUSUAL_PAYMENT_RE =
  /\b(?:paysafe\s?card|google[\s-]?play|i[Tt]unes|apple[\s-]?(?:gift|geschenk)\w*|amazon[\s-]?(?:gutschein|geschenk)\w*|steam[\s-]?(?:karte|guthaben)|guthabenkarte\w*|geschenkkarte\w*|gutscheinkarte\w*|gutscheincode\w*|bitcoin|krypto\w*|western\s+union|moneygram)\b/i;
// Threats real offices don't make in a letter: arrest, or a deadline counted in hours.
const PRESSURE_RE = /\b(?:haftbefehl\w*|festnahme|verhaftung|festgenommen|innerhalb\s+(?:von\s+)?\d{1,2}\s+stunden)\b/i;

/** P-18: red-flag hints from the letter text (runs locally on the OCR text, nothing is sent anywhere). */
export function redFlags(ocrText: string): RedFlag[] {
  const flags: RedFlag[] = [];
  const countries = new Set([...ocrText.matchAll(ACTION_IBAN_RE)].map((m) => m[0].slice(0, 2).toUpperCase()));
  for (const c of countries) if (c !== "DE") flags.push({ kind: "foreign_iban", word: c });
  const payment = UNUSUAL_PAYMENT_RE.exec(ocrText);
  if (payment) flags.push({ kind: "unusual_payment", word: payment[0] });
  const pressure = PRESSURE_RE.exec(ocrText);
  if (pressure) flags.push({ kind: "pressure", word: pressure[0] });
  return flags;
}

export function validate(
  extraction: Extraction,
  ocrText: string,
  now: Date = new Date(),
  hints: LetterTypeHints = getConfig().letterTypeHints,
): ValidatedExtraction {
  const letterDate = findLetterDate(ocrText);
  const deadlines = extraction.deadlines.map((d) => validateDeadline(d, ocrText, letterDate, now)).sort(byDate);
  const received = receivedPeriods(ocrText, deadlines);
  const amounts = extraction.amounts.map((a) => validateAmount(a, ocrText));
  return {
    ...extraction,
    actions: [...extraction.actions],
    piiSpans: extraction.piiSpans.map((p) => ({ ...p })),
    deadlines,
    amounts,
    noDeadlineFound: deadlines.length === 0 && received.length === 0,
    receivedPeriods: received,
    typeMismatch: checkLetterType(extraction.letterType, ocrText, hints),
    redFlags: redFlags(ocrText),
    allOk: deadlines.every((d) => d.check.ok) && amounts.every((a) => a.check.ok),
    actionChecks: extraction.actions.map((a) => actionOk(a, compact(ocrText))),
  };
}
