import { useId, useState } from "react";
import { CircleHelp, ListChecks, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import NeedsInternet from "@/components/NeedsInternet";
import StateMessage from "@/components/StateMessage";
import RouteBadge from "@/components/RouteBadge";
import { useChecklist } from "@/hooks/useChecklist";
import { useCloud } from "@/hooks/useCloud";
import { getNanoStatus, useNano } from "@/hooks/useNano";
import { toUserError, type AnalysisResult } from "@/lib/analysis";
import { CHECKLIST_BAD_JSON } from "@/lib/checklist";
import { chipClass } from "@/lib/chip";
import { PROMPT_API_NO_ANSWER } from "@/lib/nano";

// Checklist (D3.4), the "automatic hybrid" moment: the SDK runs it on Gemini Nano when it can, otherwise in the
// cloud. Only extracted facts are sent (buildChecklistInput), never the letter text. Runs on an explicit click.
// The ticks are local state only: never saved, never logged. The run (and its redaction map) is in useChecklist.

const HELP = {
  on_device: "Gemini Nano made this checklist on your device. Nothing was sent.",
  in_cloud:
    "Gemini Nano wasn't available, so Gemini in the cloud made this checklist from the dates, amounts and actions only (personal details removed), never the letter text.",
} as const;

function checklistError(e: unknown, onDevice: boolean): string {
  if (e instanceof Error && e.message === CHECKLIST_BAD_JSON) return "The checklist came back in a format we couldn't read. Try again.";
  if (e instanceof Error && e.message === PROMPT_API_NO_ANSWER) {
    return "Chrome's built-in AI isn't answering. Restart Chrome and try again. The rest of this page still works.";
  }
  // An on-device failure never falls back to the cloud (SDK behaviour, and we don't retry there either).
  if (onDevice) return "Couldn't make the checklist on this device. Try again.";
  return toUserError(e).message;
}

export default function ChecklistCard({ result }: { result: AnalysisResult }) {
  const nano = useNano();
  const cloud = useCloud();
  const { state, make: runMake, cancel } = useChecklist(result);
  const [checked, setChecked] = useState<boolean[]>([]);
  // Where the run started: an on-device failure gets its own message (it never falls back to the cloud).
  const [startedOnDevice, setStartedOnDevice] = useState(false);
  const ids = useId();

  const x = result.extraction;
  const nothingToUse = x.deadlines.length + x.amounts.length + x.actions.length === 0;
  // Without Gemini Nano the checklist needs the cloud.
  const blocked = nano.status !== "available" && cloud !== "ready" ? cloud : null;

  function make() {
    setStartedOnDevice(getNanoStatus() === "available");
    setChecked([]);
    runMake();
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <ListChecks className="size-5 text-primary" aria-hidden />
          Checklist
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Built from the dates, amounts and actions above, never the letter text. Runs on your device when possible.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {state.phase !== "done" && (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={make} disabled={state.phase === "running" || nothingToUse || blocked !== null}>
              {state.phase === "running" ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden /> Making the checklist…
                </>
              ) : (
                <>
                  <ListChecks aria-hidden /> {state.phase === "error" ? "Try again" : "Make a checklist"}
                </>
              )}
            </Button>
            {state.phase === "running" && (
              <Button variant="outline" onClick={cancel}>
                <X aria-hidden /> Cancel
              </Button>
            )}
            {state.phase === "running" && startedOnDevice && (
              <span className="text-xs text-muted-foreground">Can take a minute or more on laptops without a GPU.</span>
            )}
            {blocked && <NeedsInternet status={blocked} />}
            {nothingToUse && <span className="text-xs text-muted-foreground">No dates, amounts or actions to build from.</span>}
          </div>
        )}

        {state.phase === "error" && (
          <StateMessage variant="error" title="The checklist didn't work." body={checklistError(state.error, startedOnDevice)} />
        )}

        {state.phase === "done" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {state.source ? (
                <RouteBadge source={state.source} size="sm" help={HELP[state.source]} />
              ) : (
                <span className={chipClass("neutral", "sm")}>
                  <CircleHelp className="size-3.5" aria-hidden /> Source unknown
                </span>
              )}
              <span className="text-xs text-muted-foreground">made in {(state.ms / 1000).toFixed(1)} s</span>
            </div>
            <ul className="space-y-2">
              {state.items.map((item, i) => {
                const id = `${ids}-item-${i}`;
                return (
                  <li key={i} className="flex items-start gap-2">
                    <Checkbox
                      id={id}
                      className="mt-0.5"
                      checked={checked[i] ?? false}
                      onCheckedChange={(v) =>
                        setChecked((c) => {
                          const next = [...c];
                          next[i] = v === true;
                          return next;
                        })
                      }
                    />
                    <Label htmlFor={id} className={`text-sm leading-snug font-normal ${checked[i] ? "text-muted-foreground line-through" : ""}`}>
                      {item}
                    </Label>
                  </li>
                );
              })}
            </ul>
            {state.leftoverPlaceholders && (
              <p className="text-xs text-muted-foreground">Some details are still shown as placeholders like [NAME_1].</p>
            )}
            <p className="text-xs text-muted-foreground">Ticks are only kept on this page.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
