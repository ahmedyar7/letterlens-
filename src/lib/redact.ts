// Redaction layer 1: deterministic, always runs before any text goes to the cloud (plan §4.5).
// Pure module: no React, no Firebase, no logging. The RedactionMap must stay in memory only.
//
// Layer 2 (validated model piiSpans from Route A) comes in through `extraSpans`; build it with
// redactForCloud() in pii.ts, never by hand. Route B has no local model, so layer 1 must also catch the
// recipient's surname on its own and names after Frau / Herr / Herrn.
//
// Dates are never redacted, with ONE exception: a date of birth directly after "geb." / "geboren am" /
// "Geburtsdatum" / "Geb.-Datum" / "Geburtstag" becomes [DOB_n] (Day 4 Part A, finding 7). Deadlines, letter dates
// and periods always stay, because the explanation needs them.

import { findGermanDates, GERMAN_DATE_PATTERN } from "./dates";

export type PiiKind = "name" | "address" | "iban" | "id" | "email" | "phone" | "dob";

/** placeholder (e.g. "[IBAN_1]") → original text */
export type RedactionMap = Record<string, string>;

export interface UserProfile {
  fullName?: string;
  address?: string;
}

export interface RedactOptions {
  profile?: UserProfile;
  extraSpans?: { text: string; kind: PiiKind }[];
}

export interface RedactResult {
  redacted: string;
  map: RedactionMap;
  /** number of distinct values replaced, per kind */
  counts: Record<PiiKind, number>;
}

const LABEL: Record<PiiKind, string> = {
  name: "NAME",
  address: "ADDRESS",
  iban: "IBAN",
  id: "ID",
  email: "EMAIL",
  phone: "PHONE",
  dob: "DOB",
};

/** The words used inside placeholders ("NAME", "IBAN", …). */
export const PLACEHOLDER_LABELS: readonly string[] = Object.values(LABEL);

/** Regex source for one placeholder such as "[NAME_1]". The single definition used across the app. */
export const PLACEHOLDER_PATTERN = String.raw`\[(?:${PLACEHOLDER_LABELS.join("|")})_\d+\]`;

/** Splits text into [literal, placeholder, literal, …]: odd indices are placeholders. */
export function splitPlaceholders(text: string): string[] {
  return text.split(new RegExp(`(${PLACEHOLDER_PATTERN})`));
}

// JS \b is ASCII-only (breaks on umlauts), so word edges use Unicode lookarounds.
const WB_START = String.raw`(?<![\p{L}\p{N}])`;
const WB_END = String.raw`(?![\p{L}\p{N}])`;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Case-insensitive, whitespace-tolerant, whole-word regex for a literal value. */
function literalRe(value: string): RegExp | null {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  return new RegExp(WB_START + parts.map(escapeRe).join(String.raw`\s+`) + WB_END, "giu");
}

const IBAN_RE = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/g;
// The same IBAN as OCR may read it: "DEOO 1234 …", "DE89 37O4 …" (O/Q/D for 0, I/l/| for 1, S for 5, B for 8, Z for 2).
// Found on Day 5 with sample 01. Needs ≥ 10 real digits, so ordinary words never match.
const IBAN_OCR_RE =
  /(?<![\p{L}\p{N}])[A-Z]{2}[\dOoQDIl|SBZ]{2}(?:[ \t]?[\dOoQDIl|SBZ]{4}){3,7}(?:[ \t]?[\dOoQDIl|SBZ]{1,3})?(?![\p{L}\p{N}])/gu;
const EMAIL_RE = /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g;
// Spaces/tabs only (not newlines), so a phone number can't swallow the next line's postcode.
const PHONE_RE = /(?:\+49|\b0)[\d \t/()-]{7,}\d/g;
// ≥ 9 digits (spec: 9–11; longer runs are redacted too rather than leaked), single spaces allowed between
// groups ("512 345 678"). Dots/commas never match, so dates and amounts are safe.
const ID_DIGITS_RE = new RegExp(String.raw`(?<![\p{L}\p{N}])(?<!\d )\d(?: ?\d){8,}(?![\p{L}\p{N}])`, "gu");
// Alphanumeric references: "K123456789", "A-2026-48812". Filtered to ≥ 6 digits below.
const ID_ALNUM_RE = new RegExp(String.raw`(?<![\p{L}\p{N}])[A-Z]{1,3}(?:[-/]?\d+){1,4}(?![\p{L}\p{N}])`, "gu");
// Salutation names: "Frau Khan", "Herrn Max Mustermann", "Frau Dr. Schmidt". "Herren" (Damen und Herren) never matches.
// Date of birth: the trigger stays, only the date is replaced. Longer triggers first ("Geb.-Datum" before "geb.").
const DOB_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(Geb\.-Datum|Geburtsdatum|Geburtstag|geboren\s+am|geb\.(?:\s*am)?)(\s*:?\s*)` +
    `(${GERMAN_DATE_PATTERN})`,
  "giu",
);
// Maiden name: "geb. Malik" / "geb. Malik-Wagner" (one or two capitalised words on the same line, not a date).
const MAIDEN_NAME_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])([Gg]eb\.)([ \t]+)(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?![\p{L}\p{N}])`,
  "gu",
);
const SALUTATION_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(Frau|Herrn?)(\s+(?:(?:Prof|Dr|med)\.\s*)*)` +
    String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)` +
    WB_END,
  "gu",
);

class Redactor {
  text: string;
  map: RedactionMap = {};
  counts: Record<PiiKind, number> = { name: 0, address: 0, iban: 0, id: 0, email: 0, phone: 0, dob: 0 };
  private byValue = new Map<string, string>();

  constructor(text: string) {
    this.text = text;
  }

  /** Same original value (exact text) → same placeholder. */
  placeholder(kind: PiiKind, original: string): string {
    const key = `${kind}\u0000${original}`;
    let ph = this.byValue.get(key);
    if (!ph) {
      this.counts[kind] += 1;
      ph = `[${LABEL[kind]}_${this.counts[kind]}]`;
      this.byValue.set(key, ph);
      this.map[ph] = original;
    }
    return ph;
  }

  replace(re: RegExp | null, kind: PiiKind, accept: (match: string) => boolean = () => true) {
    if (!re) return;
    this.text = this.text.replace(re, (m) => (accept(m) ? this.placeholder(kind, m) : m));
  }
}

export function redact(text: string, opts: RedactOptions = {}): RedactResult {
  const r = new Redactor(text);
  const { profile, extraSpans = [] } = opts;

  // a. Profile: full name first (one placeholder), then address lines, then each name part on its own.
  if (profile?.fullName?.trim()) r.replace(literalRe(profile.fullName), "name");
  for (const line of profile?.address?.split(/\r?\n/) ?? []) {
    if (line.trim()) r.replace(literalRe(line), "address");
  }
  for (const part of profile?.fullName?.trim().split(/\s+/) ?? []) {
    if ((part.match(/\p{L}/gu)?.length ?? 0) >= 3) r.replace(literalRe(part), "name");
  }

  // b. Extra spans (layer 2, Day 3). Very short spans are ignored so they can't shred the text.
  for (const span of extraSpans) {
    if (span.text.trim().length >= 3) r.replace(literalRe(span.text), span.kind);
  }

  // Date of birth and maiden name, before the generic number rules. Only a valid date counts as a DOB.
  r.text = r.text.replace(DOB_RE, (m, trigger: string, gap: string, date: string) =>
    findGermanDates(date).length === 1 ? trigger + gap + r.placeholder("dob", date) : m,
  );
  r.text = r.text.replace(MAIDEN_NAME_RE, (_m, geb: string, gap: string, name: string) => geb + gap + r.placeholder("name", name));

  // Salutation names: keep "Frau" / "Herrn" and any title, replace only the name.
  r.text = r.text.replace(SALUTATION_RE, (_m, salutation: string, gap: string, name: string) => {
    return salutation + gap + r.placeholder("name", name);
  });

  // c–f. Pattern rules, longest / most specific first.
  r.replace(IBAN_RE, "iban");
  r.replace(IBAN_OCR_RE, "iban", (m) => (m.match(/\d/g)?.length ?? 0) >= 10);
  r.replace(EMAIL_RE, "email");
  r.replace(PHONE_RE, "phone");
  r.replace(ID_DIGITS_RE, "id");
  r.replace(ID_ALNUM_RE, "id", (m) => (m.match(/\d/g)?.length ?? 0) >= 6);

  return { redacted: r.text, map: r.map, counts: r.counts };
}

/** Puts the original values back. Unknown placeholders are left as they are. */
export function restore(text: string, map: RedactionMap): string {
  return text.replace(new RegExp(PLACEHOLDER_PATTERN, "g"), (ph) => map[ph] ?? ph);
}
