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

import { findGermanDates, GERMAN_DATE_PATTERN, MONTH_NAMES } from "./dates";
import { looksLikeOrganisation } from "./orgs";
import { escapeRe } from "./text";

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

/**
 * The values a redaction removed, with their kind (LL-006). Lets a LATER redaction of restored model output catch
 * values that were found by context ("Frau Khan") and have lost it ("Reply to Khan"). Memory only, like the map.
 */
export function spansFromMap(map: RedactionMap): { text: string; kind: PiiKind }[] {
  const kindByLabel = new Map(Object.entries(LABEL).map(([kind, label]) => [label, kind as PiiKind]));
  return Object.entries(map)
    .map(([ph, text]) => ({ text, kind: kindByLabel.get(/^\[([A-Z]+)_\d+\]$/.exec(ph)?.[1] ?? "") ?? "id" }))
    .sort((a, b) => b.text.length - a.text.length);
}

/** Splits text into [literal, placeholder, literal, …]: odd indices are placeholders. */
export function splitPlaceholders(text: string): string[] {
  return text.split(new RegExp(`(${PLACEHOLDER_PATTERN})`));
}

// JS \b is ASCII-only (breaks on umlauts), so word edges use Unicode lookarounds.
const WB_START = String.raw`(?<![\p{L}\p{N}])`;
const WB_END = String.raw`(?![\p{L}\p{N}])`;

/** Case-insensitive, whitespace-tolerant, whole-word regex for a literal value. */
function literalRe(value: string): RegExp | null {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  return new RegExp(WB_START + parts.map(escapeRe).join(String.raw`\s+`) + WB_END, "giu");
}

// Case-insensitive ("de89 3704 …" too, LL-001); ≥ 10 digits required below, so ordinary words never match.
// A space or tab may follow the country code ("DE 89 3704 …", P-03): without it the bank code leaked.
const IBAN_RE = /\b[A-Z]{2}[ \t]?\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/gi;
// The same IBAN as OCR may read it: "DEOO 1234 …", "DE89 37O4 …" (O/Q/D for 0, I/l/| for 1, S for 5, B for 8, Z for 2).
// Found on Day 5 with sample 01. Needs ≥ 10 real digits, so ordinary words never match.
const IBAN_OCR_RE =
  /(?<![\p{L}\p{N}])[A-Z]{2}[ \t]?[\dOoQDIl|SBZ]{2}(?:[ \t]?[\dOoQDIl|SBZ]{4}){3,7}(?:[ \t]?[\dOoQDIl|SBZ]{1,3})?(?![\p{L}\p{N}])/gu;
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

// ---- LL-001: rules that work WITHOUT a Settings profile (Route B has no Gemini Nano to find names) ----

// Labelled identifiers: "Kundennummer: 4711", "Kunden-Nr. 12-34", "Aktenzeichen 123/45678-2026", "Az.: 3 K 512/26",
// "Mietkonto: 55 66 77 88 99", "Ihr Zeichen: AB/123", "Steuer-ID …". Any length: the label says it's an identifier.
const ID_LABEL_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:\p{L}*(?:nummer|zeichen|konto)|[\p{L}.]*-?nr\.?|az\.?|steuer-?id|id-?nr\.?)(?![\p{L}\p{N}])`,
  "giu",
);
// One token of an identifier: contains a digit, or is 1–3 capitals ("K" in "12 150385 K 123").
const ID_TOKEN = String.raw`(?:[\p{L}\p{N}]*\d[\p{L}\p{N}./-]*|\p{Lu}{1,3})`;
// The value right after the label (sticky). Case-sensitive, so "vom" / "über" end it. Never ends right before
// ",08" or ".5", so an amount like "55,08" can't be split. Dates inside are cut off in redactLabelledIds().
const ID_VALUE_RE = new RegExp(
  String.raw`([ \t]*[:#]?[ \t]*(?:\r?\n[ \t]*)?)(${ID_TOKEN}(?:(?:[ \t]?[-/][ \t]?|[ \t])${ID_TOKEN})*)(?![\p{L}\p{N}]|[.,]\d)`,
  "uy",
);
const DATE_IN_VALUE_RE = new RegExp(String.raw`(?:^|[ \t])(?:${GERMAN_DATE_PATTERN})`, "u");
// Steuernummer without a label: "21/815/08150".
const STEUERNUMMER_RE = /(?<![\d/])\d{2,3}\/\d{3,4}\/\d{4,5}(?![\d/])/g;

// Address block: a line that is ONLY "12345 City" (also "D-12345"), plus the 1–3 lines right above it.
const POSTCODE_LINE_RE = /^[ \t]*(?:D-)?\d{5}[ \t]+(?!(?:Euro|EUR)\b)\p{Lu}[\p{L}.' ()-]*?[ \t]*$/u;
const BLOCK_LINES_ABOVE = 3;
const CONTACT_LINE_RE = /@|\b(?:Tel|Telefon|Fax|Mail|E-Mail|www)\b/iu;
// Lines that are only a salutation or "An": kept as they are.
const ADDRESS_WORD_LINE_RE = /^[ \t]*(?:Frau|Herrn?|An(?:[ \t]+(?:die|den|das))?|Familie|z\.[ \t]?Hd\.?)[ \t]*$/u;
// A leading "Frau " / "Herrn " / "An " / "Familie " on a name line is kept; only the rest is replaced.
const LINE_PREFIX_RE = /^([ \t]*(?:(?:Frau|Herrn?|An|Familie|c\/o)[ \t]+)?)(.*?)([ \t,.]*)$/u;
// Single line "An Max Mustermann" (not "An die …").
const AN_NAME_LINE_RE = /^([ \t]*An[ \t]+)(?!(?:die|den|das|der)\b)(\p{Lu}[\p{L}'’.-]*(?:[ \t]+\p{Lu}[\p{L}'’.-]*){1,3})[ \t]*$/gmu;
// Greeting names: "Hallo Lena Hoffmann," / "Liebe Lena,". Not "Liebe Grüße", "Hallo Frau …" (SALUTATION_RE does that).
const GREETING_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(Hallo|Guten Tag|Moin|Liebe[rs]?)([ \t]+)(?!(?:Frau|Herrn?|Damen|Dr|Prof|Grüße|Grüßen|Gruß|Alle)(?![\p{L}]))` +
    // Group greetings ("Liebe Studierende,", "Hallo Team,") are not names; else propagateNames spreads them.
    String.raw`(?!(?:Studierende|Student|Team|Mieter|Kund|Mitglied|Kolleg|Nutzer|Bewohner|Teilnehm|Versichert|Eltern|Nachbar))` +
    String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?=[ \t]*[,!]|[ \t]*$)`,
  "gmu",
);
// Capitalised words that can follow a name in a sentence ("wie Frau Weber Ihnen mitteilte") but are never names.
// Months too, so a surname rule can never take "Mai" out of "15. Mai 2026". Used only for propagation (P-02).
const NOT_A_NAME_RE = new RegExp(
  String.raw`^(?:${MONTH_NAMES}|Frau|Herrn?|Familie|Sie|Ihnen|Ihr[emnrs]?|Wir|Uns|Und|Oder|D(?:er|ie|as|en|em|es)|Ein[emnrs]?)$`,
  "u",
);

class Redactor {
  text: string;
  map: RedactionMap = {};
  counts: Record<PiiKind, number> = { name: 0, address: 0, iban: 0, id: 0, email: 0, phone: 0, dob: 0 };
  /** Every name a pattern rule found; propagateNames() replaces them elsewhere in the letter too. */
  names: string[] = [];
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

  /** A name found by a pattern rule: its placeholder, remembered for propagateNames(). */
  name(original: string): string {
    this.names.push(original);
    return this.placeholder("name", original);
  }

  replace(re: RegExp | null, kind: PiiKind, accept: (match: string) => boolean = () => true) {
    if (!re) return;
    this.text = this.text.replace(re, (m) => (accept(m) ? this.placeholder(kind, m) : m));
  }

  /** Replaces the parts of a line that aren't placeholders yet, keeping a "Frau " / "An " prefix (never nests placeholders). */
  line(line: string, kind: PiiKind): string {
    return splitPlaceholders(line)
      .map((part, i) => {
        if (i % 2 === 1) return part;
        const [, prefix, core, suffix] = LINE_PREFIX_RE.exec(part) ?? ["", "", part, ""];
        return (core.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2 ? prefix + this.placeholder(kind, core) + suffix : part;
      })
      .join("");
  }
}

const hasDigit = (s: string) => /\d/.test(s);

function redactLabelledIds(r: Redactor) {
  let out = "";
  let last = 0;
  for (const m of r.text.matchAll(ID_LABEL_RE)) {
    const labelEnd = m.index + m[0].length;
    if (m.index < last) continue;
    ID_VALUE_RE.lastIndex = labelEnd;
    const v = ID_VALUE_RE.exec(r.text);
    if (!v) continue;
    let value = v[2];
    const date = DATE_IN_VALUE_RE.exec(value);
    if (date) value = value.slice(0, date.index);
    value = value.replace(/[ \t./-]+$/, "");
    if (!hasDigit(value)) continue;
    const valueStart = labelEnd + v[1].length;
    out += r.text.slice(last, valueStart) + r.placeholder("id", value);
    last = valueStart + value.length;
  }
  r.text = out + r.text.slice(last);
}

const STREET_RE =
  /(?:straße|strasse|str\.|weg|platz|allee|gasse|ring|damm|ufer|chaussee|steig|pfad|markt|hof|park|berg|garten|zeile|bogen|wall|graben|kamp)(?!\p{L})/iu;

// A street address inside a sentence: "Beispielstraße 12", "Berliner Straße 5a", optionally ", 10115 Berlin".
// Only after another word on the same line: an address on its own lines is a block (redactAddressBlocks). An office's
// address stays, as in blocks: see redactBodyStreets().
const BODY_STREET_RE = new RegExp(
  String.raw`(?<=\S[ \t]+)(?:(?!(?:Der|Die|Das|Den|Dem|Des|Ein|Eine[mnrs]?|Kein|Keine[mnrs]?)[ \t])\p{Lu}[\p{L}-]*[ \t]+(?:Straße|Strasse|Str\.|Weg|Platz|Allee|Gasse|Ring|Damm|Ufer|Chaussee)` +
    String.raw`|\p{Lu}[\p{L}-]*(?:straße|strasse|str\.|weg|platz|allee|gasse|ring|damm|ufer|chaussee))` +
    String.raw`[ \t]+\d{1,4}[a-zA-Z]?(?![\p{L}\p{N}])(?:[ \t]*,?[ \t]*(?:D-)?\d{5}[ \t]+\p{Lu}[\p{L}-]*)?`,
  "gu",
);

/**
 * P-04: a street address inside a sentence ("Ihre Wohnung in der Beispielstraße 12"). Kept when the text before it on
 * the same line names an organisation (letterhead "Finanzamt Musterstadt · Steuerstraße 9", "zur Ausländerbehörde,
 * Rathausplatz 1"): an office's address is where the user must go, not personal data.
 * shortcut: an org word earlier in a private sentence ("…der Stadt, in der Beispielstraße 12") keeps it; tighten if seen.
 */
function redactBodyStreets(r: Redactor) {
  r.text = r.text.replace(BODY_STREET_RE, (m: string, offset: number, all: string) =>
    looksLikeOrganisation(all.slice(all.lastIndexOf("\n", offset) + 1, offset)) ? m : r.placeholder("address", m),
  );
}

/** Recipient (or private sender) address blocks. An organisation's block is left alone: it isn't personal data. */
function redactAddressBlocks(r: Redactor) {
  const lines = r.text.split(/(?<=\n)/);
  const bare = (l: string) => l.replace(/\r?\n$/, "");
  for (let i = 0; i < lines.length; i++) {
    if (!POSTCODE_LINE_RE.test(bare(lines[i]))) continue;
    const above: number[] = [];
    for (let j = i - 1; j >= 0 && above.length < BLOCK_LINES_ABOVE && bare(lines[j]).trim(); j--) {
      if (!ADDRESS_WORD_LINE_RE.test(bare(lines[j]))) above.push(j);
    }
    // An organisation's block, or a contact footer ("Tel. … / Mail …"), is not the recipient.
    if (above.some((j) => looksLikeOrganisation(bare(lines[j])) || CONTACT_LINE_RE.test(bare(lines[j])))) continue;
    for (const j of [i, ...above]) {
      const text = bare(lines[j]);
      const kind: PiiKind = j === i || hasDigit(text) || STREET_RE.test(text) ? "address" : "name";
      if (kind === "name") r.names.push(LINE_PREFIX_RE.exec(text)?.[2] ?? text);
      lines[j] = r.line(text, kind) + lines[j].slice(text.length);
    }
  }
  r.text = lines.join("");
}

/**
 * The same name elsewhere in the letter gets the same placeholder: a private landlord's sign-off, or "Anna
 * Musterfrau" in the body after "Sehr geehrte Frau Musterfrau" (P-02). The whole name first, then each part.
 */
function propagateNames(r: Redactor) {
  for (const name of r.names) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length > 1) r.replace(literalRe(name), "name");
    for (const part of parts) {
      if ((part.match(/\p{L}/gu)?.length ?? 0) >= 3 && !NOT_A_NAME_RE.test(part)) r.replace(literalRe(part), "name");
    }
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
  r.text = r.text.replace(MAIDEN_NAME_RE, (_m, geb: string, gap: string, name: string) => geb + gap + r.name(name));

  // Salutation names: keep "Frau" / "Herrn" and any title, replace only the name.
  r.text = r.text.replace(SALUTATION_RE, (_m, salutation: string, gap: string, name: string) => salutation + gap + r.name(name));

  // c–f. Pattern rules, longest / most specific first.
  r.replace(IBAN_RE, "iban", (m) => (m.match(/\d/g)?.length ?? 0) >= 10);
  r.replace(IBAN_OCR_RE, "iban", (m) => (m.match(/\d/g)?.length ?? 0) >= 10);
  r.replace(EMAIL_RE, "email");

  // LL-001: without a profile, the recipient's name, address and labelled numbers must still go.
  redactLabelledIds(r);
  r.replace(STEUERNUMMER_RE, "id");
  redactAddressBlocks(r);
  redactBodyStreets(r); // after the blocks, so a block line keeps its own placeholder
  r.text = r.text.replace(AN_NAME_LINE_RE, (m, an: string, name: string) =>
    looksLikeOrganisation(name) ? m : an + r.name(name),
  );
  r.text = r.text.replace(GREETING_RE, (_m, greeting: string, gap: string, name: string) => greeting + gap + r.name(name));
  propagateNames(r);

  r.replace(PHONE_RE, "phone");
  r.replace(ID_DIGITS_RE, "id");
  r.replace(ID_ALNUM_RE, "id", (m) => (m.match(/\d/g)?.length ?? 0) >= 6);

  return { redacted: r.text, map: r.map, counts: r.counts };
}

/** Puts the original values back. Unknown placeholders are left as they are. */
export function restore(text: string, map: RedactionMap): string {
  return text.replace(new RegExp(PLACEHOLDER_PATTERN, "g"), (ph) => map[ph] ?? ph);
}
