import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import {
  buildEventText,
  EVENT_FOOTER,
  escapeIcsText,
  foldLine,
  googleCalendarUrl,
  googleDisclosure,
  icsFileName,
  safeSenderName,
  toIcs,
  toIcsCalendar,
} from "./calendar";

const now = new Date(Date.UTC(2026, 10, 27, 8, 30, 0));
const event = { dateIso: "2026-12-15", title: "Pay broadcast fee", description: "Line 1\nLine 2" };
const bytes = (s: string) => new TextEncoder().encode(s).length;

describe("toIcs", () => {
  const ics = toIcs(event, now, "test-uid");

  it("uses CRLF only", () => {
    expect(ics).not.toMatch(/(?<!\r)\n/);
    expect(ics.endsWith("\r\n")).toBe(true);
  });

  it("has floating 9:00–9:30, a UTC stamp and a 3-day alarm", () => {
    const lines = ics.split("\r\n");
    expect(lines).toContain("DTSTART:20261215T090000");
    expect(lines).toContain("DTEND:20261215T093000");
    expect(lines).toContain("DTSTAMP:20261127T083000Z");
    expect(lines).toContain("UID:test-uid@letterlens");
    expect(lines).toContain("TRIGGER:-P3D");
    expect(lines).toContain("DESCRIPTION:Line 1\\nLine 2");
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
  });

  it("rejects an invalid date", () => {
    expect(() => toIcs({ ...event, dateIso: "2026-02-30" }, now, "x")).toThrow("INVALID_DATE");
  });
});

describe("escaping and folding", () => {
  it("escapes backslash, semicolon, comma", () => {
    expect(escapeIcsText("a,b;c\\d")).toBe("a\\,b\\;c\\\\d");
  });

  it("folds long umlaut lines at 75 bytes and unfolds exactly", () => {
    const line = `SUMMARY:${"Überweisung für Rundfunkbeitrag – Gebühr äöüß ".repeat(5)}`;
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(bytes(p)).toBeLessThanOrEqual(75);
    for (const p of parts.slice(1)) expect(p.startsWith(" ")).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });

  it("never splits a multi-byte character", () => {
    const folded = foldLine("X".repeat(74) + "ü".repeat(10));
    expect(folded.replace(/\r\n /g, "")).toBe("X".repeat(74) + "ü".repeat(10));
    expect(folded).not.toContain("�");
  });
});

describe("googleCalendarUrl", () => {
  it("uses the timed form with no ctz", () => {
    const url = googleCalendarUrl(event);
    expect(url.startsWith("https://calendar.google.com/calendar/render?")).toBe(true);
    expect(url).toContain("action=TEMPLATE");
    expect(url).toContain("dates=20261215T090000%2F20261215T093000");
    expect(url).not.toContain("ctz");
    expect(new URL(url).searchParams.get("text")).toBe("Pay broadcast fee");
  });
});

describe("buildEventText", () => {
  it("builds metadata-only text with the footer", () => {
    const { title, description } = buildEventText({
      what: "Pay the broadcast fee",
      senderName: "ARD ZDF Deutschlandradio Beitragsservice",
      letterType: "broadcast_fee",
      amount: { value: 55.08, currency: "EUR" }, pack: DE
    });
    expect(title).toBe("Pay the broadcast fee — ARD ZDF Deutschlandradio Beitragsservice");
    expect(description).toContain("Broadcast fee (Rundfunkbeitrag)");
    expect(description).toContain("55,08");
    expect(description.endsWith(EVENT_FOOTER)).toBe(true);
  });

  it("redacts IBANs, reference numbers and profile names", () => {
    const { title, description } = buildEventText({
      what: "Pay to DE00 1234 5678 9012 3456 78, Beitragsnummer 512 345 678, for Ayesha Khan",
      letterType: "broadcast_fee",
      profile: { fullName: "Ayesha Khan" }, pack: DE
    });
    for (const s of [title, description]) {
      expect(s).not.toContain("DE00");
      expect(s).not.toContain("512 345 678");
      expect(s).not.toContain("Khan");
    }
    expect(title).toContain("[IBAN_1]");
    expect(title).toContain("[ID_1]");
  });

  it("caps the title at 120 chars without half a placeholder", () => {
    const { title } = buildEventText({ what: `${"x".repeat(110)} DE00 1234 5678 9012 3456 78`, letterType: "other", pack: DE });
    expect(title.length).toBeLessThanOrEqual(120);
    expect(title).not.toMatch(/\[[A-Z_\d]*…$/);
  });
});

it("icsFileName", () => {
  expect(icsFileName("2026-12-15", "broadcast_fee")).toBe("letterlens-broadcast_fee-2026-12-15.ics");
});

// LL-007: a private person's name (e.g. a landlord) is never stored or sent to Google; the disclosure says what is sent.
describe("safeSenderName / googleDisclosure (LL-007)", () => {
  it("keeps an organisation's name", () => {
    expect(safeSenderName("Stadtwerke Musterstadt GmbH", "utility", DE)).toBe("Stadtwerke Musterstadt GmbH");
    expect(safeSenderName("Finanzamt Musterstadt", "tax", DE)).toBe("Finanzamt Musterstadt");
  });

  it("uses the letter-type label for a rent letter, even from a company", () => {
    expect(safeSenderName("Musterhaus Immobilien GmbH", "rent", DE)).toBe("Rent (Miete)");
  });

  it("uses the letter-type label for a sender that is not clearly an organisation", () => {
    expect(safeSenderName("Klaus Beispiel", "other", DE)).toBe("Other letter");
    expect(safeSenderName("Jonas Schäfer", "utility", DE)).toBe("Utilities (Stadtwerke)");
  });

  it("never puts a private landlord's name in the event text", () => {
    const { title, description } = buildEventText({ what: "Reply to the rent increase", senderName: "Klaus Beispiel", letterType: "rent", pack: DE });
    expect(title + description).not.toContain("Klaus");
    expect(title).toBe("Reply to the rent increase");
    expect(description).not.toContain("From:");
  });

  it("lists exactly the fields in the Google Calendar link", () => {
    const withAll = buildEventText({
      what: "Pay",
      senderName: "Stadtwerke Musterstadt GmbH",
      letterType: "utility",
      amount: { value: 89.9, currency: "EUR" }, pack: DE
    });
    expect(googleDisclosure({ dateIso: "2026-12-08", ...withAll })).toBe(
      "Google Calendar link: sends the date, the title and a note with the letter type, sender, amount and task to Google.",
    );
    const bare = buildEventText({ what: "Reply", senderName: "Klaus Beispiel", letterType: "rent", pack: DE });
    expect(googleDisclosure({ dateIso: "2026-12-08", ...bare })).toBe(
      "Google Calendar link: sends the date, the title and a note with the letter type and task to Google.",
    );
  });
});

// LL-011: saved deadlines live under an anonymous account; "Download all" keeps a copy outside the browser.
describe("toIcsCalendar (LL-011)", () => {
  const now = new Date(Date.UTC(2026, 11, 1, 8, 0, 0));
  const a = { dateIso: "2026-12-15", title: "Pay broadcast fee", description: "Line 1" };
  const b = { dateIso: "2027-01-31", title: "Please verify: Reply to rent increase", description: "Line 2" };

  it("puts every event in ONE calendar with stable UIDs", () => {
    const ics = toIcsCalendar([{ event: a, uid: "d-1" }, { event: b, uid: "d-2" }], now);
    expect(ics.match(/BEGIN:VCALENDAR/g)).toHaveLength(1);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:d-1@letterlens");
    expect(ics).toContain("UID:d-2@letterlens");
    expect(ics).toContain("DTSTART:20270131T090000");
    expect(ics).toContain("SUMMARY:Please verify: Reply to rent increase");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("produces the same event block as the single-event file", () => {
    const one = toIcs(a, now, "d-1");
    const all = toIcsCalendar([{ event: a, uid: "d-1" }], now);
    expect(all).toBe(one);
  });
});
