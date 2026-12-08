import { useSyncExternalStore } from "react";
import { Activity, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useT } from "@/hooks/useT";
import { clearActivity, getActivity, subscribeActivity, type ActivityFeature } from "@/lib/activityLog";

// P-06: every finished AI call in this session — where it ran, how long, what left the device. Numbers only.

const FEATURE = { read: "act.read", explain: "act.explain", checklist: "act.checklist" } as const satisfies Record<ActivityFeature, string>;

export default function ActivityPanel() {
  const entries = useSyncExternalStore(subscribeActivity, getActivity);
  const { t, plural, lang } = useT();
  if (entries.length === 0) return null;
  const sent = entries.filter((e) => e.charsSent > 0).length;

  return (
    <Collapsible className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="group text-muted-foreground">
          <Activity aria-hidden /> {plural("act.summary", entries.length)}, {t("act.sentCount", { n: sent })}
          <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 rounded-xl border bg-card p-4 text-sm shadow-soft">
        <table className="w-full text-left">
          <caption className="sr-only">{t("act.caption")}</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">{t("act.time")}</th>
              <th className="py-1 font-medium">{t("act.feature")}</th>
              <th className="py-1 font-medium">{t("act.where")}</th>
              <th className="py-1 text-right font-medium">{t("act.seconds")}</th>
              <th className="py-1 font-medium pl-4">{t("act.sent")}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={entries.length - i} className="border-t">
                <td className="py-1.5 tabular-nums">{new Date(e.at).toLocaleTimeString(lang)}</td>
                <td className="py-1.5">{t(FEATURE[e.feature])}</td>
                <td className="py-1.5">{t(e.source === "on_device" ? "act.onDevice" : e.source === "in_cloud" ? "act.cloud" : "act.unknown")}</td>
                <td className="py-1.5 text-right tabular-nums">{e.ok ? (e.ms / 1000).toFixed(1) : t("act.failed")}</td>
                <td className="py-1.5 pl-4">
                  {e.charsSent === 0
                    ? t("act.nothing")
                    : t(e.ok ? "act.chars" : "act.upTo", { chars: e.charsSent.toLocaleString(lang), removed: e.removed ?? 0 })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{t("act.note")}</span>
          <Button variant="outline" size="sm" onClick={clearActivity}>
            {t("act.clear")}
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
