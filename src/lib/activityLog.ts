import type { Source } from "@/types";

// P-06: what the AI did in this session, for the "AI activity" panel. Memory only: never storage, Firestore or logs,
// and gone on reload. Numbers and fixed labels only: an entry has NO text field (privacy invariant R10), so no letter
// text, redacted text, explanation or redaction map can end up here.

export type ActivityFeature = "read" | "explain" | "checklist";

export interface ActivityEntry {
  feature: ActivityFeature;
  /** where the SDK says the model ran */
  source: Source | undefined;
  ms: number;
  /** characters that left the device (0 on the device) */
  charsSent: number;
  /** personal details replaced by placeholders before sending (null when nothing was sent) */
  removed: number | null;
  /** false: no usable answer (error or timeout). A cloud request may still have sent its text, so it's listed. */
  ok: boolean;
  at: number;
}

const MAX_ENTRIES = 50;
let entries: readonly ActivityEntry[] = [];
const listeners = new Set<() => void>();

export function logActivity(entry: Omit<ActivityEntry, "at">): void {
  entries = [{ ...entry, at: Date.now() }, ...entries].slice(0, MAX_ENTRIES);
  listeners.forEach((l) => l());
}

export function clearActivity(): void {
  entries = [];
  listeners.forEach((l) => l());
}

/** Newest first. The same array until something changes (for useSyncExternalStore). */
export const getActivity = (): readonly ActivityEntry[] => entries;

export function subscribeActivity(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Sum of a redactor's per-kind counts. */
export const removedCount = (counts: Record<string, number>): number => Object.values(counts).reduce((a, b) => a + b, 0);
