// Right-to-left explanations (Urdu, Arabic). The Unicode bidi algorithm shows the groups of a spaced number in
// reverse order inside RTL text: "512 345 678" appears as "678 345 512". For a reference number or an IBAN that is a
// wrong number, so those runs are rendered in their own left-to-right element (<bdi dir="ltr">). The text itself is
// never changed, so copying still gives the original. Pure module.

// Two or more groups of capitals/digits separated by single spaces: reference numbers, phone numbers, IBANs
// (also "DEOO 1234 …" as OCR may read it). Dots and commas never join groups, so "1. 55,08" (list number + amount),
// dates and amounts are left to the normal algorithm, which already shows them correctly.
const RUN_RE = /(?<![\p{L}\p{N}.,])\+?[A-Z0-9]{1,34}(?:[  ][A-Z0-9]{1,34})+(?![\p{L}\p{N}]|[.,]\d)/gu;

const groupsWithDigits = (run: string) => run.split(/[  ]/).filter((g) => /\d/.test(g)).length;

/** Splits text into [text, run, text, …]: odd indices must be shown left to right. */
export function splitLtrRuns(text: string): string[] {
  const out: string[] = [];
  let last = 0;
  for (const m of text.matchAll(RUN_RE)) {
    if (groupsWithDigits(m[0]) < 2) continue;
    out.push(text.slice(last, m.index), m[0]);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}
