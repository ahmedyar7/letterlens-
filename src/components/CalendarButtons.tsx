import { CalendarPlus, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import NeedsInternet from "@/components/NeedsInternet";
import { useOnline } from "@/hooks/useOnline";
import { buildEventText, googleCalendarUrl, type CalendarEvent } from "@/lib/calendar";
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
  const disabled = deadline.check.reasons.includes("date_unparseable");
  const amount = extraction.amounts.find((a) => a.value > 0) ?? null;

  // Metadata only, redacted (Part A, finding 6): never sourceQuote, OCR text or the summary.
  const event = (): CalendarEvent => ({
    dateIso: deadline.dateIso,
    ...buildEventText({ what: deadline.what, senderName: extraction.senderName, letterType: extraction.letterType, amount, profile }),
  });

  return (
    // "contents": the buttons line up with Save deadline in the parent row; the note gets its own line below.
    <div className="contents">
      <div className="contents">
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => downloadIcs(event(), extraction.letterType)}>
          <Download aria-hidden /> Download .ics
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
        <p className="basis-full text-xs text-muted-foreground">Google Calendar link: sends only the title and date to Google.</p>
      ) : (
        <NeedsInternet text="Google Calendar needs internet. The .ics download works offline." />
      )}
    </div>
  );
}
