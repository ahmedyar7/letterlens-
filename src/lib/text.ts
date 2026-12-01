// Small shared text helpers (LL-013: previously copied in several modules). Pure, no dependencies.

/** Escapes a string for use inside a RegExp. */
export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "EUR" for "EUR" / "€" / "Euro" (any case, trimmed), otherwise null. */
export function normalizeCurrency(currency: string): "EUR" | null {
  const c = currency.trim().toLowerCase();
  return c === "eur" || c === "€" || c === "euro" ? "EUR" : null;
}
