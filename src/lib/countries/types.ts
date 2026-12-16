import type { Country } from "@/types";
import type { LetterTypeHints } from "../prompts";

/**
 * Everything that depends on the country a letter comes from (plan.md step 1). Pure data: regexes and word lists,
 * no logic. The modules that use it (dates, redact, orgs, validate, ocr, models, prompts) take a pack, default DE.
 * A new country is a new pack (often `{ ...DE, overrides }`) plus tests. Regexes keep the flags they had in their
 * modules: `g` ones are used with matchAll/replace, the others with test/exec.
 */
export interface CountryPack {
  code: Country;
  /** Tesseract language data under public/tesseract/lang/ */
  ocrLang: string;
  /** The letter's language for Gemini Nano's expectedInputs (Chrome only accepts some; plan.md step 0). */
  nanoInputLang: "de" | "fr" | "es" | "it" | "nl";
  /** in English, for the model: "Letter (French, from France)" (plan.md step 4.6) */
  languageName: string;
  countryName: string;

  // ---- dates (dates.ts) ----
  /** one numeric date, groups: day, month, year */
  numericDateRe: RegExp;
  /** month names for regex sources (alternation, no groups) */
  monthNames: string;
  /** lower-cased month name → number */
  months: [RegExp, number][];
  /** one written date, groups: day, month name, year */
  writtenDateRe: RegExp;
  /** regex source for ONE date in any recognised format, no groups */
  datePattern: string;
  numberWords: Record<string, number>;
  /** relative deadline, groups: lead word, number, unit word, anchor word */
  periodRe: RegExp;
  /** any working-day unit ("Werktage", "Arbeitstage", "jours ouvrés", "días hábiles"): counted with `holidays` */
  workingDayUnitRe: RegExp;
  /** the working-day units where Saturday counts too ("Werktage", "jours ouvrables"); the others are Monday–Friday */
  saturdayWorkdayRe: RegExp;
  /**
   * National public holidays: fixed "MM-DD" dates and offsets in days from Easter Sunday. Regional holidays (German
   * states, Spanish communities) are left out on purpose, so a counted date can be early but never late.
   */
  holidays: { fixed: string[]; easter: number[] };
  weekUnitRe: RegExp;
  monthUnitRe: RegExp;
  /** anchor words meaning "from the letter's date" (others mean "from receipt") */
  letterDateAnchorRe: RegExp;
  letterDateLineRe: RegExp;

  // ---- redaction (redact.ts) ----
  phoneRe: RegExp;
  dobRe: RegExp;
  maidenNameRe: RegExp;
  salutationRe: RegExp;
  idLabelRe: RegExp;
  dateInValueRe: RegExp;
  taxNumberRe: RegExp;
  postcodeLineRe: RegExp;
  contactLineRe: RegExp;
  addressWordLineRe: RegExp;
  linePrefixRe: RegExp;
  anNameLineRe: RegExp;
  greetingRe: RegExp;
  notANameRe: RegExp;
  streetRe: RegExp;
  bodyStreetRe: RegExp;

  // ---- organisations (orgs.ts) ----
  orgWordRe: RegExp;
  orgSuffixRe: RegExp;

  // ---- red flags and letter types (validate.ts, prompts.ts) ----
  /** IBAN country code of this country; any other is a red flag */
  homeIban: string;
  unusualPaymentRe: RegExp;
  pressureRe: RegExp;
  letterTypeHints: LetterTypeHints;
}
