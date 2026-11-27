import { splitPlaceholders } from "./redact";

// Pure helper for the side-by-side redaction preview (D3.2; Day 3 Part A, finding 13).
// It finds what was removed from the original WITHOUT the redaction map, so the map never has to leave the hook
// that owns it (CLAUDE.md rule 5). redact() only replaces substrings with placeholders and keeps everything else
// byte-for-byte, so the literal parts of the redacted text appear in the original, in order.

export interface RedactionSegment {
  text: string;
  /** true = this part of the original was replaced by a placeholder */
  removed: boolean;
}

/**
 * Splits `original` into kept and removed segments by walking the literal parts of `redacted`.
 * Returns null if the two texts don't line up. The segments always join back to `original` exactly.
 *
 * Literals are matched greedily (earliest occurrence). With adjacent placeholders separated by a short literal
 * (e.g. "[NAME_1] [ID_1]") the boundary between two removed values can be off by a word; every removed character
 * is still marked removed.
 */
export function alignRedaction(original: string, redacted: string): RedactionSegment[] | null {
  const parts = splitPlaceholders(redacted);
  const literals = parts.filter((_, i) => i % 2 === 0); // one more literal than placeholders

  if (literals.length === 1) {
    if (original !== redacted) return null;
    return original ? [{ text: original, removed: false }] : [];
  }

  const out: RedactionSegment[] = [];
  const push = (text: string, removed: boolean) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.removed === removed) last.text += text;
    else out.push({ text, removed });
  };

  const first = literals[0];
  const last = literals[literals.length - 1];
  const lastStart = original.length - last.length;
  if (!original.startsWith(first) || !original.endsWith(last)) return null;

  push(first, false);
  let pos = first.length;

  for (let i = 1; i < literals.length - 1; i++) {
    const literal = literals[i];
    if (!literal) continue; // placeholders directly next to each other: one removed gap
    // A placeholder replaced at least one character, so search from pos + 1.
    const at = original.indexOf(literal, pos + 1);
    // The next placeholder also needs at least one character before the last literal.
    if (at < 0 || at + literal.length > lastStart - 1) return null;
    push(original.slice(pos, at), true);
    push(literal, false);
    pos = at + literal.length;
  }

  if (lastStart < pos + 1) return null;
  push(original.slice(pos, lastStart), true);
  push(last, false);
  return out;
}
