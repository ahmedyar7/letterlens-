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
import { useT } from "@/hooks/useT";
import { getNanoStatus, useNano } from "@/hooks/useNano";
import { toUserError, type AnalysisResult } from "@/lib/analysis";
import { CHECKLIST_BAD_JSON } from "@/lib/checklist";
import { chipClass } from "@/lib/chip";
import { PROMPT_API_NO_ANSWER } from "@/lib/nano";

// Checklist (D3.4), the "automatic hybrid" moment: the SDK runs it on Gemini Nano when it can, otherwise in the
// cloud. Only extracted facts are sent (buildChecklistInput), never the letter text. Runs on an explicit click.
// The ticks are local state only: never saved, never logged. The run (and its redaction map) is in useChecklist.

const HELP = { on_device: "cl.helpDevice", in_cloud: "cl.helpCloud" } as const;

function checklistError(e: unknown, onDevice: boolean, t: ReturnType<typeof useT>["t"]): string {
  if (e instanceof Error && e.message === CHECKLIST_BAD_JSON) return t("cl.badJson");
  if (e instanceof Error && e.message === PROMPT_API_NO_ANSWER) return t("cl.noAnswer");
  // An on-device failure never falls back to the cloud (SDK behaviour, and we don't retry there either).
  if (onDevice) return t("cl.deviceFail");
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
  const { t } = useT();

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
          {t("cl.title")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {t("cl.lead")}
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {state.phase !== "done" && (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={make} disabled={state.phase === "running" || nothingToUse || blocked !== null}>
              {state.phase === "running" ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden /> {t("cl.making")}
                </>
              ) : (
                <>
                  <ListChecks aria-hidden /> {state.phase === "error" ? t("common.tryAgain") : t("cl.make")}
                </>
              )}
            </Button>
            {state.phase === "running" && (
              <Button variant="outline" onClick={cancel}>
                <X aria-hidden /> {t("cancel")}
              </Button>
            )}
            {state.phase === "running" && startedOnDevice && (
              <span className="text-xs text-muted-foreground">{t("cl.slow")}</span>
            )}
            {blocked && <NeedsInternet status={blocked} />}
            {nothingToUse && <span className="text-xs text-muted-foreground">{t("cl.nothing")}</span>}
          </div>
        )}

        {state.phase === "error" && (
          <StateMessage variant="error" title={t("cl.failed")} body={checklistError(state.error, startedOnDevice, t)} />
        )}

        {state.phase === "done" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {state.source ? (
                <RouteBadge source={state.source} size="sm" help={t(HELP[state.source])} />
              ) : (
                <span className={chipClass("neutral", "sm")}>
                  <CircleHelp className="size-3.5" aria-hidden /> {t("common.sourceUnknown")}
                </span>
              )}
              <span className="text-xs text-muted-foreground">{t("cl.madeIn", { s: (state.ms / 1000).toFixed(1) })}</span>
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
              <p className="text-xs text-muted-foreground">{t("common.placeholders")}</p>
            )}
            <p className="text-xs text-muted-foreground">{t("cl.ticks")}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
