import type { LetterType, Urgency } from "@/types";
import type { PiiKind } from "./redact";
import { plural, translate, type UiLang } from "./i18n";
import { normalizeCurrency } from "./text";

export const LETTER_TYPE_LABEL: Record<LetterType, string> = {
  broadcast_fee: "Broadcast fee (Rundfunkbeitrag)",
  residence_permit: "Residence permit (Ausländerbehörde)",
  health_insurance: "Health insurance (Krankenkasse)",
  tax: "Tax office (Finanzamt)",
  rent: "Rent (Miete)",
  utility: "Utilities (Stadtwerke)",
  university: "University (Hochschule)",
  bank: "Bank account (Bank)",
  debt_collection: "Debt collection (Inkasso)",
  fine: "Fine (Bußgeld)",
  jobcenter: "Jobcenter / employment agency",
  other: "Other letter",
};

export const URGENCY_LABEL: Record<Urgency, string> = {
  low: "Low urgency",
  medium: "Medium urgency",
  high: "High urgency",
};

const EUR = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

/** "55,08 €" for EUR (incl. "€" / "Euro"), otherwise "value currency". */
export function formatAmount(value: number, currency: string): string {
  if (normalizeCurrency(currency)) return EUR.format(value);
  return `${value} ${currency}`.trim();
}

const KIND_ORDER: PiiKind[] = ["name", "address", "dob", "iban", "id", "email", "phone"];

/** "Removed: 1 name, 2 address lines, …" — zero counts hidden; null if nothing was found. P-21: in the interface language. */
export function removedSummary(counts: Record<PiiKind, number>, lang: UiLang = "en"): string | null {
  const parts = KIND_ORDER.filter((k) => counts[k] > 0).map((k) => plural(lang, `kind.${k}`, counts[k]));
  return parts.length ? translate(lang, "rm.summary", { list: parts.join(", ") }) : null;
}
