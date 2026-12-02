import { distance } from "fastest-levenshtein";

// Matching runs on normalised text, but highlights need positions in the ORIGINAL OCR text.
// So the normaliser keeps an index map back to the original (Part A, finding 4).

export interface Normalized {
  norm: string;
  /** map[i] = index in the ORIGINAL text of norm[i] */
  map: number[];
}

interface NormalizedFull extends Normalized {
  /** ends[i] = exclusive end index in the ORIGINAL text of the segment that produced norm[i] */
  ends: number[];
}

const DOUBLE_QUOTES = /[„“”«»]/u;
const SINGLE_QUOTES = /[‚‘’]/u;
const DASHES = /[–—]/u;
// One base character plus any combining marks after it, so NFC can compose "a" + U+0308 → "ä".
const SEGMENT_RE = /\P{M}\p{M}*|\p{M}+/gu;

function normalizeFull(text: string): NormalizedFull {
  let norm = "";
  const map: number[] = [];
  const ends: number[] = [];
  const push = (s: string, start: number, end: number) => {
    for (const ch of s) {
      // keep map/ends aligned with UTF-16 code units of norm
      for (let k = 0; k < ch.length; k++) {
        map.push(start);
        ends.push(end);
      }
      norm += ch;
    }
  };

  for (const m of text.matchAll(SEGMENT_RE)) {
    const start = m.index;
    const end = start + m[0].length;
    const seg = m[0];
    if (/^\s+$/u.test(seg)) {
      if (norm.length > 0 && !norm.endsWith(" ")) push(" ", start, end);
      continue;
    }
    let out = seg.normalize("NFC").toLowerCase();
    if (DOUBLE_QUOTES.test(out)) out = '"';
    else if (SINGLE_QUOTES.test(out)) out = "'";
    else if (DASHES.test(out)) out = "-";
    push(out, start, end);
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
    ends.pop();
  }
  return { norm, map, ends };
}

/**
 * NFC, lowercase, typographic quotes → plain quotes, en/em dashes → "-",
 * every whitespace run (incl. newlines and NBSP) → one space, trimmed.
 */
export function normalizeWithMap(text: string): Normalized {
  const { norm, map } = normalizeFull(text);
  return { norm, map };
}

export interface QuoteMatch {
  /** index in the ORIGINAL text */
  start: number;
  /** exclusive end index in the ORIGINAL text */
  end: number;
  exact: boolean;
  distance: number;
}

// LL-009: validate() calls findQuote once per deadline, amount and PII span, always with the same letter. Normalising
// it once (one-entry cache, compared by value) saves that work. Memory only; holds at most one letter.
let cachedText: string | null = null;
let cachedNorm: NormalizedFull | null = null;
function normalizedText(text: string): NormalizedFull {
  if (cachedText !== text || !cachedNorm) {
    cachedNorm = normalizeFull(text);
    cachedText = text;
  }
  return cachedNorm;
}

const FUZZY_MIN_CHARS = 8;
const FUZZY_MAX_RATIO = 0.1;

/** Finds the model's sourceQuote in the OCR text: exact on normalised text, else Levenshtein ≤ 10 %. */
export function findQuote(quote: string, text: string): QuoteMatch | null {
  const q = normalizeFull(quote).norm;
  if (!q) return null;
  const t = normalizedText(text);
  const L = q.length;

  const exactAt = t.norm.indexOf(q);
  if (exactAt >= 0) {
    return { start: t.map[exactAt], end: t.ends[exactAt + L - 1], exact: true, distance: 0 };
  }

  if (L < FUZZY_MIN_CHARS || t.norm.length < L) return null;
  const maxDistance = Math.floor(FUZZY_MAX_RATIO * L);
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;

  // LL-009: a cheap lower bound skips most windows. For equal-length strings, Levenshtein ≥ the number of quote
  // characters the window lacks ("deficit", from character counts). A window can only become the new best if
  // deficit < bestDistance, and only matters if deficit ≤ maxDistance. So the result is the same as checking every window.
  const need = new Map<number, number>();
  for (let k = 0; k < L; k++) need.set(q.charCodeAt(k), (need.get(q.charCodeAt(k)) ?? 0) + 1);
  const have = new Map<number, number>();
  let deficit = L;
  const add = (c: number) => {
    const h = have.get(c) ?? 0;
    if (h < (need.get(c) ?? 0)) deficit--;
    have.set(c, h + 1);
  };
  const drop = (c: number) => {
    const h = (have.get(c) ?? 0) - 1;
    have.set(c, h);
    if (h < (need.get(c) ?? 0)) deficit++;
  };
  for (let k = 0; k < L; k++) add(t.norm.charCodeAt(k));

  for (let i = 0; i + L <= t.norm.length; i++) {
    if (i > 0) {
      drop(t.norm.charCodeAt(i - 1));
      add(t.norm.charCodeAt(i + L - 1));
    }
    if (deficit > maxDistance || deficit >= bestDistance) continue;
    const d = distance(q, t.norm.slice(i, i + L));
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
      if (d <= 1) break; // can't do better than 1 (0 would have been an exact match)
    }
  }
  if (best < 0 || bestDistance > maxDistance) return null;
  return { start: t.map[best], end: t.ends[best + L - 1], exact: false, distance: bestDistance };
}
