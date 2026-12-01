import { icsFileName, toIcs, toIcsCalendar, type CalendarEvent } from "./calendar";

// Browser-only: hands the user a file. Nothing is sent anywhere.

function saveFile(text: string, fileName: string) {
  const blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Saves the .ics locally (nothing is sent anywhere). */
export function downloadIcs(event: CalendarEvent, letterType: string) {
  saveFile(toIcs(event), icsFileName(event.dateIso, letterType));
}

/** LL-011: every saved deadline in one .ics, so they survive a cleared browser. `uid` = the deadline id. */
export function downloadAllIcs(events: { event: CalendarEvent; uid: string }[]) {
  saveFile(toIcsCalendar(events), "letterlens-deadlines.ics");
}
