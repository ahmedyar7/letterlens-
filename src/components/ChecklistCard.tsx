import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, CircleHelp, ListChecks, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import NeedsInternet from "@/components/NeedsInternet";
import RouteBadge from "@/components/RouteBadge";
import { useCloud } from "@/hooks/useCloud";
import { getNanoStatus, useNano } from "@/hooks/useNano";
import { toUserError, type AnalysisResult } from "@/lib/analysis";
import { buildChecklistInput, CHECKLIST_BAD_JSON } from "@/lib/checklist";
import { runChecklist, type ChecklistResult } from "@/lib/checklistRun";
import { profileFor } from "@/lib/profile";
import { PLACEHOLDER_PATTERN } from "@/lib/redact";

// Checklist (D3.4), the "automatic hybrid" moment: the SDK runs it on Gemini Nano when it can, otherwise in the
// cloud. Only extracted facts are sent (buildChecklistInput), never the letter text. Runs on an explicit click.
// The ticks are local state only: never saved, never logged.

type State =
  | { phase: "idle" }
  | { phase: "running" }
  | ({ phase: "done" } & ChecklistResult)
  | { phase: "error"; message: string };

const HELP = {
  on_device: "Gemini Nano made this checklist on your device. Nothing was sent.",
  in_cloud:
    "Gemini Nano wasn't available, so Gemini in the cloud made this checklist from the dates, amounts and actions only (personal details removed), never the letter text.",
} as const;

const HAS_PLACEHOLDER = new RegExp(PLACEHOLDER_PATTERN);

function checklistError(e: unknown, onDevice: boolean): string {
  if (e instanceof Error && e.message === CHECKLIST_BAD_JSON) return "The checklist came back in a format we couldn't read. Try again.";
  // An on-device failure never falls back to the cloud (SDK behaviour, and we don't retry there either).
  if (onDevice) return "Couldn't make the checklist on this device. Try again.";
  return toUserError(e).message;
}

export default function ChecklistCard({ result }: { result: AnalysisResult }) {
  const nano = useNano();
  const cloud = useCloud();
  const [state, setState] = useState<State>({ phase: "idle" });
  const [checked, setChecked] = useState<boolean[]>([]);
  const runIdRef = useRef(0);
  const ids = useId();
  useEffect(
    () => () => {
      runIdRef.current += 1; // a result arriving after unmount ("Read another letter") is ignored
    },
    [],
  );

  const x = result.extraction;
  const nothingToUse = x.deadlines.length + x.amounts.length + x.actions.length === 0;
  // Without Gemini Nano the checklist needs the cloud.
  const blocked = nano.status !== "available" && cloud !== "ready" ? cloud : null;

  async function make() {
    const runId = ++runIdRef.current;
    const onDevice = getNanoStatus() === "available";
    setState({ phase: "running" });
    try {
      const input = buildChecklistInput(x, { profile: profileFor(result.input), piiSpans: result.piiSpans, text: result.text });
      const r = await runChecklist(input);
      if (runId !== runIdRef.current) return;
      setChecked(r.items.map(() => false));
      setState({ phase: "done", ...r });
    } catch (e) {
      if (runId !== runIdRef.current) return;
      setState({ phase: "error", message: checklistError(e, onDevice) });
    }
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2 text-base">
          <ListChecks className="size-4" aria-hidden />
          Checklist
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Built from the dates, amounts and actions above, never the letter text. Runs on your device when possible.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {state.phase !== "done" && (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => void make()} disabled={state.phase === "running" || nothingToUse || blocked !== null}>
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
            {blocked && <NeedsInternet status={blocked} />}
            {nothingToUse && <span className="text-xs text-muted-foreground">No dates, amounts or actions to build from.</span>}
          </div>
        )}

        {state.phase === "error" && (
          <Alert variant="destructive">
            <AlertCircle aria-hidden />
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}

        {state.phase === "done" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {state.source ? (
                <RouteBadge source={state.source} size="sm" help={HELP[state.source]} />
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium">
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
                      onCheckedChange={(v) => setChecked((c) => c.map((old, j) => (j === i ? v === true : old)))}
                    />
                    <Label htmlFor={id} className={`text-sm leading-snug font-normal ${checked[i] ? "text-muted-foreground line-through" : ""}`}>
                      {item}
                    </Label>
                  </li>
                );
              })}
            </ul>
            {state.items.some((item) => HAS_PLACEHOLDER.test(item)) && (
              <p className="text-xs text-muted-foreground">
                Personal details are shown as placeholders like [IBAN_1]: they were removed before the checklist was made.
              </p>
            )}
            <p className="text-xs text-muted-foreground">Ticks are only kept on this page.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
