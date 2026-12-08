import type { SampleOracle } from "@/types";
import type { ValidatedExtraction } from "./validate";

// P-09: accuracy per route on the fictional sample letters (DevLab). Pure; scores what the user SEES: the
// validated result, so "verified" means the badge said "Found in letter" (or "Calculated from letter").

export interface Score {
  typeOk: boolean;
  /** the expected deadline is among the shown dates (or none expected and none shown) */
  deadlineOk: boolean;
  /** …and it passed validation */
  deadlineVerified: boolean;
  amountOk: boolean;
  amountVerified: boolean;
}

export function scoreRow(expected: SampleOracle, v: ValidatedExtraction): Score {
  const d = expected.expectedDeadline === null ? undefined : v.deadlines.find((x) => x.dateIso === expected.expectedDeadline);
  const a = expected.expectedAmount === null ? undefined : v.amounts.find((x) => Math.abs(x.value - expected.expectedAmount!) < 0.005);
  const noDeadline = expected.expectedDeadline === null && v.deadlines.length === 0;
  const noAmount = expected.expectedAmount === null;
  return {
    typeOk: v.letterType === expected.expectedLetterType,
    deadlineOk: noDeadline || d !== undefined,
    deadlineVerified: noDeadline || d?.check.ok === true,
    amountOk: noAmount || a !== undefined,
    amountVerified: noAmount || a?.check.ok === true,
  };
}

export interface ScoredRun {
  label: string;
  score: Score | null; // null: the run failed
  source?: string;
  ms?: number;
}

const count = (runs: ScoredRun[], key: keyof Score) => `${runs.filter((r) => r.score?.[key]).length}/${runs.length}`;
const tick = (ok: boolean | undefined) => (ok === undefined ? "error" : ok ? "✅" : "❌");

/** A Markdown table of one route's run, plus a totals row. Labels and numbers only: no letter text. */
export function toMarkdown(route: "A" | "B", runs: ScoredRun[]): string {
  const head = `| Route ${route} sample | Type | Deadline | Deadline verified | Amount | Amount verified | Source | Model ms |`;
  const sep = "|---|---|---|---|---|---|---|---|";
  const rows = runs.map((r) => {
    const s = r.score;
    return `| ${r.label} | ${tick(s?.typeOk)} | ${tick(s?.deadlineOk)} | ${tick(s?.deadlineVerified)} | ${tick(s?.amountOk)} | ${tick(s?.amountVerified)} | ${r.source ?? "–"} | ${r.ms ?? "–"} |`;
  });
  const ms = runs.map((r) => r.ms).filter((m): m is number => m !== undefined).sort((a, b) => a - b);
  const median = ms.length ? ms[Math.floor(ms.length / 2)] : "–";
  const total = `| **Total** | ${count(runs, "typeOk")} | ${count(runs, "deadlineOk")} | ${count(runs, "deadlineVerified")} | ${count(runs, "amountOk")} | ${count(runs, "amountVerified")} | | median ${median} |`;
  return [head, sep, ...rows, total].join("\n");
}
