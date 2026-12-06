import { useSyncExternalStore } from "react";
import { Activity, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { clearActivity, getActivity, subscribeActivity, type ActivityFeature } from "@/lib/activityLog";

// P-06: every finished AI call in this session — where it ran, how long, what left the device. Numbers only.

const FEATURE: Record<ActivityFeature, string> = { read: "Read letter", explain: "Explain more", checklist: "Checklist" };

export default function ActivityPanel() {
  const entries = useSyncExternalStore(subscribeActivity, getActivity);
  if (entries.length === 0) return null;
  const sent = entries.filter((e) => e.charsSent > 0).length;

  return (
    <Collapsible className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="group text-muted-foreground">
          <Activity aria-hidden /> AI activity this session: {entries.length} {entries.length === 1 ? "call" : "calls"},{" "}
          {sent} sent to the cloud
          <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 rounded-xl border bg-card p-4 text-sm shadow-soft">
        <table className="w-full text-left">
          <caption className="sr-only">AI calls in this session, newest first</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">Time</th>
              <th className="py-1 font-medium">Feature</th>
              <th className="py-1 font-medium">Where</th>
              <th className="py-1 text-right font-medium">Seconds</th>
              <th className="py-1 font-medium pl-4">Sent</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={entries.length - i} className="border-t">
                <td className="py-1.5 tabular-nums">{new Date(e.at).toLocaleTimeString()}</td>
                <td className="py-1.5">{FEATURE[e.feature]}</td>
                <td className="py-1.5">{e.source === "on_device" ? "On this device" : e.source === "in_cloud" ? "Cloud" : "Unknown"}</td>
                <td className="py-1.5 text-right tabular-nums">{e.ok ? (e.ms / 1000).toFixed(1) : "failed"}</td>
                <td className="py-1.5 pl-4">
                  {e.charsSent === 0
                    ? "Nothing"
                    : `${e.ok ? "" : "Up to "}${e.charsSent.toLocaleString()} characters, ${e.removed ?? 0} personal details removed first`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Kept in this tab's memory only. No letter text is listed. Gone when you reload.</span>
          <Button variant="outline" size="sm" onClick={clearActivity}>
            Clear
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
