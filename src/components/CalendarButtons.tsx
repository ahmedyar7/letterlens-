import { CalendarPlus, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import NeedsInternet from "@/components/NeedsInternet";
import { useOnline } from "@/hooks/useOnline";
import { useT } from "@/hooks/useT";
import { buildEventText, googleCalendarUrl, googleDisclosure, type CalendarEvent } from "@/lib/calendar";
import { packFor } from "@/lib/countries";
import { UNVERIFIED_NOTE, UNVERIFIED_PREFIX } from "@/lib/deadlineModel";
import { downloadIcs } from "@/lib/download";
import type { UserProfile } from "@/lib/redact";
import type { ValidatedDeadline, ValidatedExtraction } from "@/lib/validate";

interface Props {
  deadline: ValidatedDeadline;
  extraction: ValidatedExtraction;
  profile?: UserProfile;
}

export default function CalendarButtons({ deadline, extraction, profile }: Props) {
  const online = useOnline();
  const { t, lang } = useT();
  const disabled = deadline.check.reasons.includes("date_unparseable");
  // LL-003: only an amount that passed validation.
  const amount = extraction.amounts.find((a) => a.check.ok && a.value > 0) ?? null;

  // Metadata only, redacted (Part A, finding 6): never sourceQuote, OCR text or the summary.
  const event = (): CalendarEvent => {
    const text = buildEventText({ what: deadline.what, senderName: extraction.senderName, letterType: extraction.letterType, amount, profile, pack: packFor(extraction.country) });
    // LL-003: an unverified date is marked in the title and the note.
    if (deadline.check.ok) return { dateIso: deadline.dateIso, ...text };
    return { dateIso: deadline.dateIso, title: UNVERIFIED_PREFIX + text.title, description: `${UNVERIFIED_NOTE}\n\n${text.description}` };
  };

  return (
    // "contents": the buttons line up with Save deadline in the parent row; the note gets its own line below.
    <div className="contents">
      <div className="contents">
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => downloadIcs(event(), extraction.letterType)}>
          <Download aria-hidden /> {t("cal.ics")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled || !online}
          onClick={() => window.open(googleCalendarUrl(event()), "_blank", "noopener,noreferrer")}
        >
          <CalendarPlus aria-hidden /> Google Calendar
        </Button>
      </div>
      {online ? (
        <p className="basis-full text-xs text-muted-foreground">{googleDisclosure(event(), lang)}</p>
      ) : (
        <NeedsInternet text={t("cal.offline")} />
      )}
    </div>
  );
}
