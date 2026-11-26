import type { LetterType, Urgency } from "@/types";

export const LETTER_TYPE_LABEL: Record<LetterType, string> = {
  broadcast_fee: "Broadcast fee (Rundfunkbeitrag)",
  residence_permit: "Residence permit (Ausländerbehörde)",
  health_insurance: "Health insurance (Krankenkasse)",
  tax: "Tax office (Finanzamt)",
  rent: "Rent (Miete)",
  utility: "Utilities (Stadtwerke)",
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
  const c = currency.trim().toLowerCase();
  if (c === "eur" || c === "€" || c === "euro") return EUR.format(value);
  return `${value} ${currency}`.trim();
}
