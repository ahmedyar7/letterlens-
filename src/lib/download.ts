import { icsFileName, toIcs, type CalendarEvent } from "./calendar";

// Browser-only: hands the user a file. Nothing is sent anywhere.

/** Saves the .ics locally (nothing is sent anywhere). */
export function downloadIcs(event: CalendarEvent, letterType: string) {
  const blob = new Blob([toIcs(event)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = icsFileName(event.dateIso, letterType);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
