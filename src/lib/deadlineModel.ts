import type { InferenceSource } from "firebase/ai";
import type { Country, LetterType } from "@/types";
import { buildEventText, EVENT_FOOTER, safeSenderName, type CalendarEvent } from "./calendar";
import { packFor } from "./countries";
import { formatAmount, LETTER_TYPE_LABEL } from "./labels";
import { redact, type UserProfile } from "./redact";
import type { ValidatedDeadline, ValidatedExtraction } from "./validate";

// PURE deadline model (no Firebase runtime import, unit-tested). Firestore I/O is in deadlines.ts.
// Firestore stores METADATA ONLY (CLAUDE.md rule 4). Never OCR text, images, redaction maps, explanations,
// sourceQuotes, summaries, actions or piiSpans. firestore.rules enforces the same allow-list with hasOnly().

export type DeadlineStatus = "open" | "done";

/** Everything stored except the two Firestore timestamps (dueDate, createdAt). */
export interface DeadlineData {
  /** ≤ 120 chars, built by buildEventText (redacted) */
  title: string;
  letterType: LetterType;
  /** ≤ 100 chars, redacted */
  senderName: string;
  /** "YYYY-MM-DD", local calendar day: the source of truth for display (Part A, finding 7) */
  dueDateIso: string;
  amount: { value: number; currency: string } | null;
  status: DeadlineStatus;
  /** "on_device" | "in_cloud" (Part A, finding 8) */
  inferenceSource: InferenceSource;
  /** false: the date failed validation and the user confirmed it by hand before saving (LL-003) */
  verified: boolean;
  /** the letter's country (plan.md step 2). Documents saved before it existed read as "de". */
  country: Country;
}

/** Exactly the fields firestore.rules allows. Keep in sync with firestore.rules. */
export const DEADLINE_FIELDS = [
  "title",
  "letterType",
  "senderName",
  "dueDateIso",
  "dueDate",
  "amount",
  "status",
  "inferenceSource",
  "verified",
  "country",
  "createdAt",
] as const;

export const SENDER_MAX = 100;

export function toDeadlineData(input: {
  deadline: ValidatedDeadline;
  extraction: ValidatedExtraction;
  source: InferenceSource;
  profile?: UserProfile;
}): DeadlineData {
  const { deadline, extraction, source, profile } = input;
  const pack = packFor(extraction.country);
  // LL-003 / LL-016: only an amount that passed validation (found in the letter, currency normalised to "EUR").
  const first = extraction.amounts.find((a) => a.check.ok && Number.isFinite(a.value) && a.value > 0);
  const amount = first ? { value: first.value, currency: first.currency } : null;
  // LL-007: a private sender's name is never stored; see safeSenderName().
  const senderName = redact(safeSenderName(extraction.senderName, extraction.letterType, pack), { profile, pack }).redacted.slice(0, SENDER_MAX);
  const { title } = buildEventText({
    what: deadline.what,
    senderName,
    letterType: extraction.letterType,
    amount,
    profile,
    pack,
  });
  // Explicit object literal: only allow-listed fields can ever reach Firestore.
  return {
    title,
    letterType: extraction.letterType,
    senderName,
    dueDateIso: deadline.dateIso,
    amount,
    status: "open",
    inferenceSource: source,
    verified: deadline.check.ok,
    country: extraction.country,
  };
}

/** 32-bit FNV-1a, hex. Stable, tiny, not cryptographic (only used for a deterministic doc id). */
export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(s)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Deterministic id, so saving the same deadline twice overwrites instead of duplicating. Built from facts that stay
 * the same when the letter is read again (audit 3): not the model-worded title. The sender is reduced to lower-case
 * letters and digits, so "Stadtwerke Musterstadt GmbH," and "stadtwerke musterstadt gmbh" match; the amount is
 * validated against the letter text.
 */
export function deadlineId(data: Pick<DeadlineData, "dueDateIso" | "letterType" | "senderName" | "amount">): string {
  const sender = data.senderName.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return `${data.dueDateIso}_${data.letterType}_${fnv1a(`${sender}|${data.amount?.value ?? ""}`)}`;
}

/** 12:00 UTC of the calendar day: used ONLY for ordering. Display always uses dueDateIso. */
export function noonUtcMillis(dueDateIso: string): number {
  const [y, m, d] = dueDateIso.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 12, 0, 0);
}

export const UNVERIFIED_PREFIX = "Please verify: ";
export const UNVERIFIED_NOTE = "Please verify this date against the letter: LetterLens couldn't confirm it.";

/** Calendar event for a SAVED deadline (title and sender were redacted before they were stored). */
export function storedToEvent(d: DeadlineData): CalendarEvent {
  const typeLabel = LETTER_TYPE_LABEL[d.letterType] ?? LETTER_TYPE_LABEL.other;
  const lines = d.verified ? [] : [UNVERIFIED_NOTE, ""];
  lines.push(`Letter: ${typeLabel}`);
  if (d.senderName && d.senderName !== typeLabel) lines.push(`From: ${d.senderName}`);
  if (d.amount) lines.push(`Amount: ${formatAmount(d.amount.value, d.amount.currency)}`);
  lines.push("", EVENT_FOOTER);
  const title = d.verified ? d.title : `${UNVERIFIED_PREFIX}${d.title}`;
  return { dateIso: d.dueDateIso, title, description: lines.join("\n") };
}
