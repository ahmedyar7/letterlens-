import { useCallback, useEffect, useRef, useState } from "react";
import type { AnalysisResult } from "@/lib/analysis";
import { buildChecklistRequest, restoreChecklistItems } from "@/lib/checklist";
import { logActivity } from "@/lib/activityLog";
import { runChecklist } from "@/lib/checklistRun";
import { profileFor } from "@/lib/profile";
import type { RedactionMap } from "@/lib/redact";
import type { Source } from "@/types";

// Checklist run (D3.4; Day 4 Part A, finding 8).
// PRIVACY (CLAUDE.md rules 3 + 5):
//  - runChecklist only ever gets buildChecklistRequest().input: extracted facts, redacted, never letter text.
//  - The RedactionMap lives ONLY in pendingRef for one run: never in state, props, storage or logs. It's cleared
//    when the run finishes (success or error), on a new run, on cancel and on unmount.
//  - Items are restored here, on the device, so the card shows real details instead of [ID_1].
//  - Nothing here is logged or stored; the card keeps the ticks in its own state.

export type ChecklistState =
  | { phase: "idle" }
  | { phase: "running"; runId: number }
  | {
      phase: "done";
      items: string[];
      /** a placeholder the map couldn't restore is still shown */
      leftoverPlaceholders: boolean;
      /** the SDK's inferenceSource: where the checklist was REALLY made (undefined if the SDK didn't say) */
      source: Source | undefined;
      ms: number;
    }
  | { phase: "error"; error: unknown };

export function useChecklist(result: AnalysisResult) {
  const [state, setState] = useState<ChecklistState>({ phase: "idle" });
  const runIdRef = useRef(0);
  const pendingRef = useRef<{ runId: number; map: RedactionMap } | null>(null);

  // Unmount ("Read another letter") invalidates any run and drops the map.
  useEffect(
    () => () => {
      runIdRef.current += 1;
      pendingRef.current = null;
    },
    [],
  );

  const make = useCallback(() => {
    const runId = ++runIdRef.current;
    pendingRef.current = null;
    setState({ phase: "running", runId });

    void (async () => {
      try {
        const { input, map } = buildChecklistRequest(result.extraction, {
          profile: profileFor(result.input),
          piiSpans: result.piiSpans,
          text: result.text,
          knownSpans: result.knownSpans,
        });
        pendingRef.current = { runId, map };
        const r = await runChecklist(input);
        const sent = r.source === "in_cloud"; // the SDK chose (PREFER_ON_DEVICE); the input is facts only, redacted
        logActivity({ feature: "checklist", source: r.source, ms: r.ms, charsSent: sent ? input.length : 0, removed: sent ? Object.keys(map).length : null, ok: true });
        const pending = pendingRef.current;
        if (runIdRef.current !== runId || !pending || pending.runId !== runId) return;
        const restored = restoreChecklistItems(r.items, pending.map);
        setState({ phase: "done", ...restored, source: r.source, ms: r.ms });
      } catch (e) {
        if (runIdRef.current === runId) setState({ phase: "error", error: e });
      } finally {
        if (pendingRef.current?.runId === runId) pendingRef.current = null;
      }
    })();
  }, [result]);

  /** Ignores a running request's answer and drops its map. */
  const cancel = useCallback(() => {
    runIdRef.current += 1;
    pendingRef.current = null;
    setState({ phase: "idle" });
  }, []);

  return { state, make, cancel };
}
