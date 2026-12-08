import { format } from "date-fns";
import { useT } from "@/hooks/useT";
import { parseIsoDate } from "@/lib/dates";

export type DateTone = "normal" | "soon" | "past" | "muted";

const HEAD: Record<DateTone, string> = {
  normal: "bg-primary text-primary-foreground",
  soon: "bg-amber-800 text-white",
  past: "bg-red-800 text-white",
  muted: "bg-secondary text-muted-foreground",
};

/** Calendar leaf. Decorative: the full date is always written next to it (and read by screen readers there). */
export default function DateTile({ dateIso, tone = "normal" }: { dateIso: string; tone?: DateTone }) {
  const d = parseIsoDate(dateIso);
  const { t, dateLocale } = useT();
  return (
    <span aria-hidden className="block w-12 shrink-0 overflow-hidden rounded-lg border bg-card text-center shadow-soft">
      <span className={`block py-0.5 text-[11px] font-semibold tracking-wide ${HEAD[d ? tone : "muted"]}`}>{d ? format(d, "MMM", { locale: dateLocale }) : t("date.unknown")}</span>
      <span className="block py-1 text-xl leading-none font-semibold tabular-nums">{d ? d.getDate() : "?"}</span>
    </span>
  );
}
