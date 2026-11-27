import { useCallback, useEffect, useRef, useState } from "react";
import type { RedactionPreviewProps } from "@/components/RedactionPreview";
import { toUserError, type AnalysisResult } from "@/lib/analysis";
import { EXPLAIN_BAD_JSON, explainInCloud, restoreExplanation, type ExplainLang } from "@/lib/explain";
import { isAppCheckStalled } from "@/lib/firebase";
import { redactForCloud } from "@/lib/pii";
import { isProfileSet, profileFor } from "@/lib/profile";
import type { RedactionMap } from "@/lib/redact";
import type { Source } from "@/types";

// PRIVACY (CLAUDE.md rules 2 + 5, Day 3 Part A finding 3):
//  - explainInCloud is called from exactly one place, approve(), which only runs from the "previewing" state the
//    user saw, with the redacted text that was previewed.
//  - EVERY request needs its own approval. This hook never reads the extraction's "Don't ask again" (sessionConsent).
//  - The RedactionMap lives only in pendingRef for one request: never in state, props, storage or logs. It's
//    cleared on approve (taken into the request), cancel, a new request and unmount.
//  - Explanations are kept in memory for this letter only (cache per language), never stored, never logged.

export type ExplainState =
  | { phase: "idle" }
  | { phase: "previewing"; requestId: number; lang: ExplainLang; preview: RedactionPreviewProps }
  | { phase: "sending"; requestId: number; lang: ExplainLang }
  | { phase: "error"; lang: ExplainLang; message: string; retryable: boolean };

export interface DoneExplanation {
  explanation: string;
  replyDe: string;
  leftoverPlaceholders: boolean;
  /** the SDK's inferenceSource: the badge shows THIS */
  source: Source;
  sourceMismatch: boolean;
  ms: number;
}

const NEEDS_INTERNET = "Explain more needs internet.";
const NEEDS_RELOAD = "Reload the page to use Explain more (the page was opened offline).";
const BAD_JSON_MESSAGE = "The explanation came back in a format we couldn't read. Try again.";

function explainError(e: unknown): { message: string; retryable: boolean } {
  if (e instanceof Error && e.message === EXPLAIN_BAD_JSON) return { message: BAD_JSON_MESSAGE, retryable: true };
  return toUserError(e);
}

export function useExplain(result: AnalysisResult) {
  const [state, setState] = useState<ExplainState>({ phase: "idle" });
  const [done, setDone] = useState<Partial<Record<ExplainLang, DoneExplanation>>>({});
  const requestIdRef = useRef(0);
  const pendingRef = useRef<{ requestId: number; redacted: string; map: RedactionMap } | null>(null);
  const stateRef = useRef<ExplainState>(state);
  const doneRef = useRef(done);
  useEffect(() => {
    stateRef.current = state;
    doneRef.current = done;
  }, [state, done]);

  // Unmount (e.g. "Read another letter") invalidates any request and drops the map.
  useEffect(
    () => () => {
      requestIdRef.current += 1;
      pendingRef.current = null;
    },
    [],
  );

  /** Cached language → nothing is sent. Otherwise redact now and show the preview; nothing is sent yet. */
  const request = useCallback(
    (lang: ExplainLang) => {
      const requestId = ++requestIdRef.current;
      pendingRef.current = null;
      if (doneRef.current[lang]) {
        setState({ phase: "idle" });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setState({ phase: "error", lang, message: NEEDS_INTERNET, retryable: true });
        return;
      }
      if (isAppCheckStalled()) {
        // Opened offline: App Check never started, so the request would hang (see firebase.ts).
        setState({ phase: "error", lang, message: NEEDS_RELOAD, retryable: false });
        return;
      }
      const profile = profileFor(result.input);
      const r = redactForCloud(result.text, {
        profile,
        piiSpans: result.piiSpans,
        amounts: result.extraction.amounts.map((a) => a.value),
      });
      pendingRef.current = { requestId, redacted: r.redacted, map: r.map };
      setState({
        phase: "previewing",
        requestId,
        lang,
        preview: {
          original: result.text,
          redacted: r.redacted,
          counts: r.counts,
          layers: {
            route: result.route,
            nanoSpans: r.layer2.spans.length,
            profileSet: isProfileSet(profile),
            isSample: result.input.kind === "sample",
          },
          truncated: result.route === "A" && result.truncated,
        },
      });
    },
    [result],
  );

  /** The ONLY call site of explainInCloud. Sends exactly the redacted text the user just saw. */
  const approve = useCallback(() => {
    const s = stateRef.current;
    const pending = pendingRef.current;
    if (s.phase !== "previewing" || !pending || pending.requestId !== s.requestId || requestIdRef.current !== s.requestId) {
      return;
    }
    pendingRef.current = null; // a second click can't send a second request
    const { requestId, lang } = s;
    setState({ phase: "sending", requestId, lang });

    void (async () => {
      try {
        const r = await explainInCloud(pending.redacted, lang);
        if (requestIdRef.current !== requestId) return;
        const restored = restoreExplanation(r, pending.map);
        const sourceMismatch = r.source !== "in_cloud";
        if (sourceMismatch) console.warn(`LetterLens: Explain expected in_cloud, SDK reported ${r.source ?? "nothing"}`);
        setDone((d) => ({ ...d, [lang]: { ...restored, source: r.source ?? "in_cloud", sourceMismatch, ms: r.ms } }));
        setState({ phase: "idle" });
      } catch (e) {
        if (requestIdRef.current === requestId) setState({ phase: "error", lang, ...explainError(e) });
      }
      // `pending` (and its map) goes out of scope here; nothing else references it.
    })();
  }, []);

  const cancel = useCallback(() => {
    if (stateRef.current.phase !== "previewing") return;
    requestIdRef.current += 1;
    pendingRef.current = null;
    setState({ phase: "idle" });
  }, []);

  return { state, done, request, approve, cancel };
}
