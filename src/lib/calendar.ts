import type { LetterType } from "@/types";
import { DE } from "./countries/de";
import type { CountryPack } from "./countries/types";
import { parseIsoDate } from "./dates";
import { translate, type MsgKey, type UiLang } from "./i18n";
import { formatAmount, LETTER_TYPE_LABEL } from "./labels";
import { looksLikeOrganisation } from "./orgs";
import { redact, type UserProfile } from "./redact";

// Hand-written iCalendar (RFC 5545); no `ics` dependency (Part A, finding 13).
// Privacy (finding 6): event text is built ONLY from metadata and redacted. A Google Calendar link sends
// its text to Google, so sourceQuote, OCR text and the summary are never included.

export interface CalendarEvent {
  dateIso: string;
  title: string;
  description: string;
}

export const EVENT_FOOTER = "Created with LetterLens — check the original letter.";
const TITLE_MAX = 120;

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  // Don't leave half a placeholder ("[IBA…") behind.
  const cut = s.slice(0, max - 1).replace(/\[[A-Z_\d]*$/, "").trimEnd();
  return `${cut}…`;
}

/**
 * The sender as stored (Firestore) and sent (Google Calendar), LL-007. A rent letter, or a sender that isn't clearly
 * an organisation, can be a private person (a landlord): then the letter-type label is used instead of the name.
 */
export function safeSenderName(senderName: string, letterType: string, pack: CountryPack = DE): string {
  const typeLabel = LETTER_TYPE_LABEL[letterType as LetterType] ?? LETTER_TYPE_LABEL.other;
  const name = senderName.trim();
  if (!name || letterType === "rent" || !looksLikeOrganisation(name, pack)) return typeLabel;
  return name;
}

export function buildEventText(input: {
  what: string;
  senderName?: string;
  letterType: string;
  amount?: { value: number; currency: string } | null;
  profile?: UserProfile;
  /** the letter's country rules (plan.md step 2); default Germany */
  pack?: CountryPack;
}): { title: string; description: string } {
  const typeLabel = LETTER_TYPE_LABEL[input.letterType as LetterType] ?? LETTER_TYPE_LABEL.other;
  const what = input.what.trim() || typeLabel;
  // The label is already in "Letter: …"; don't repeat it as the sender.
  const safe = safeSenderName(input.senderName ?? "", input.letterType, input.pack);
  const sender = safe === typeLabel ? "" : safe;
  const clean = (s: string) => redact(s, { profile: input.profile, pack: input.pack }).redacted;

  const title = truncate(clean(sender ? `${what} — ${sender}` : what), TITLE_MAX);
  const lines = [`Letter: ${typeLabel}`];
  if (sender) lines.push(`From: ${sender}`);
  if (input.amount && input.amount.value > 0) {
    lines.push(`Amount: ${formatAmount(input.amount.value, input.amount.currency)}`);
  }
  lines.push(`To do: ${what}`, "", EVENT_FOOTER);
  return { title, description: clean(lines.join("\n")) };
}

const compactDate = (dateIso: string) => {
  if (!parseIsoDate(dateIso)) throw new Error(`INVALID_DATE: ${dateIso}`);
  return dateIso.replaceAll("-", "");
};

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** RFC 5545 TEXT escaping: backslash, semicolon, comma, newline. */
export function escapeIcsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

const utf8Bytes = (cp: number) => (cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4);

/** Folds a content line at 75 octets (UTF-8 bytes) with CRLF + space; never splits a character. */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = 75; // continuation lines start with a space, which counts toward their 75
  for (const ch of line) {
    const b = utf8Bytes(ch.codePointAt(0) ?? 0);
    if (bytes + b > limit) {
      out.push(current);
      current = "";
      bytes = 0;
      limit = 74;
    }
    current += ch;
    bytes += b;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function toIcs(e: CalendarEvent, now: Date = new Date(), uid: string = crypto.randomUUID()): string {
  return toIcsCalendar([{ event: e, uid }], now);
}

/** One .ics with several events (LL-011, "Download all"). A stable uid (the deadline id) lets a re-import update, not duplicate. */
export function toIcsCalendar(events: { event: CalendarEvent; uid: string }[], now: Date = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LetterLens//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events.flatMap(({ event, uid }) => veventLines(event, now, uid)),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

function veventLines(e: CalendarEvent, now: Date, uid: string): string[] {
  const day = compactDate(e.dateIso);
  return [
    "BEGIN:VEVENT",
    `UID:${uid}@letterlens`,
    `DTSTAMP:${utcStamp(now)}`,
    // Floating local time (no Z, no TZID): 9:00 in the user's own calendar time zone.
    `DTSTART:${day}T090000`,
    `DTEND:${day}T093000`,
    `SUMMARY:${escapeIcsText(e.title)}`,
    `DESCRIPTION:${escapeIcsText(e.description)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Reminder",
    "TRIGGER:-P3D",
    "END:VALARM",
    "END:VEVENT",
  ];
}

/** Timed 9:00–9:30 (an all-day end date is exclusive, so dates=D/D would be zero-length; finding 5). No ctz → matches the floating .ics. */
export function googleCalendarUrl(e: CalendarEvent): string {
  const day = compactDate(e.dateIso);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${day}T090000/${day}T093000`,
    details: e.description,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** "letterlens-broadcast_fee-2026-12-15.ics" */
/** The note under the Google Calendar button: exactly the parts googleCalendarUrl() sends for this event (LL-007). */
export function googleDisclosure(e: CalendarEvent, lang: UiLang = "en"): string {
  const parts: MsgKey[] = ["gd.type"];
  if (/^From: /m.test(e.description)) parts.push("gd.sender");
  if (/^Amount: /m.test(e.description)) parts.push("gd.amount");
  parts.push("gd.task");
  const words = parts.map((k) => translate(lang, k));
  const list = `${words.slice(0, -1).join(", ")} ${translate(lang, "gd.and")} ${words.at(-1)}`;
  return translate(lang, "gd.text", { list });
}

export function icsFileName(dateIso: string, letterType: string): string {
  const safeType = letterType.replace(/[^a-z0-9_]/gi, "") || "other";
  return `letterlens-${safeType}-${dateIso}.ics`;
}
