import { useCallback, useEffect, useRef, useState } from "react";
import type { RedactionPreviewProps } from "@/components/RedactionPreview";
import { toUserError, type AnalysisResult } from "@/lib/analysis";
import { getNanoStatus } from "@/hooks/useNano";
import { logActivity } from "@/lib/activityLog";
import { EXPLAIN_BAD_JSON, explainInCloud, explainOnDevice, restoreExplanation, type ExplainLang } from "@/lib/explain";
import { isAppCheckStalled } from "@/lib/firebase";
import { packFor } from "@/lib/countries";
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
//  - P-07: English with Gemini Nano ready runs explainOnDevice() with the same REDACTED text and no preview (nothing
//    leaves the device). It never falls back to the cloud: a failure shows an error, and the cloud is only used after
//    the user asks for it ({ cloud: true }) and approves the preview. Its map lives only in the local closure.
//  - Explanations are kept in memory for this letter only (cache per language), never stored, never logged.

export type ExplainState =
  | { phase: "idle" }
  | { phase: "previewing"; requestId: number; lang: ExplainLang; preview: RedactionPreviewProps }
  | { phase: "sending"; requestId: number; lang: ExplainLang; onDevice?: boolean }
  | { phase: "error"; lang: ExplainLang; message: string; retryable: boolean; onDevice?: boolean };

export interface DoneExplanation {
  explanation: string;
  /** "" after an on-device explanation: the German reply is a separate cloud request */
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
  /** P-07: stops the running on-device explanation (Cancel, unmount). */
  const deviceAbortRef = useRef<AbortController | null>(null);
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
      deviceAbortRef.current?.abort();
    },
    [],
  );

  /** P-07. The redaction map stays in this closure for one request: never in state or refs. */
  const runOnDevice = useCallback(
    (requestId: number) => {
      const pack = packFor(result.extraction.country);
      const r = redactForCloud(result.text, {
        profile: profileFor(result.input),
        piiSpans: result.piiSpans,
        amounts: result.extraction.amounts.map((a) => a.value),
        pack,
      });
      setState({ phase: "sending", requestId, lang: "en", onDevice: true });
      deviceAbortRef.current?.abort();
      const controller = (deviceAbortRef.current = new AbortController());
      void (async () => {
        try {
          const x = await explainOnDevice(r.redacted, controller.signal, pack);
          logActivity({ feature: "explain", source: x.source, ms: x.ms, charsSent: 0, removed: null, ok: true });
          if (requestIdRef.current !== requestId) return;
          const restored = restoreExplanation(x, r.map);
          setDone((d) => ({ ...d, en: { ...restored, source: "on_device", sourceMismatch: false, ms: x.ms } }));
          setState({ phase: "idle" });
        } catch (e) {
          if (requestIdRef.current === requestId) setState({ phase: "error", lang: "en", ...explainError(e), onDevice: true });
        }
      })();
    },
    [result],
  );

  /**
   * Cached language → nothing is sent. English with Gemini Nano ready → on the device, no preview. Otherwise (or with
   * { cloud: true }) redact now and show the preview; nothing is sent yet.
   */
  const request = useCallback(
    (lang: ExplainLang, opts?: { cloud?: boolean }) => {
      const requestId = ++requestIdRef.current;
      pendingRef.current = null;
      const cached = doneRef.current[lang];
      // A cached on-device answer has no German reply: { cloud: true } asks the cloud for the full answer.
      if (cached && !(opts?.cloud && !cached.replyDe)) {
        setState({ phase: "idle" });
        return;
      }
      if (lang === "en" && !opts?.cloud && getNanoStatus() === "available") {
        runOnDevice(requestId);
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
        pack: packFor(result.extraction.country),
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
    [result, runOnDevice],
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

    const sent = { feature: "explain", charsSent: pending.redacted.length, removed: Object.keys(pending.map).length } as const;
    const t0 = performance.now();
    void (async () => {
      try {
        const r = await explainInCloud(pending.redacted, lang, packFor(result.extraction.country));
        logActivity({ ...sent, source: r.source, ms: r.ms, ok: true });
        if (requestIdRef.current !== requestId) return;
        const restored = restoreExplanation(r, pending.map);
        const sourceMismatch = r.source !== "in_cloud";
        if (sourceMismatch) console.warn(`LetterLens: Explain expected in_cloud, SDK reported ${r.source ?? "nothing"}`);
        setDone((d) => ({ ...d, [lang]: { ...restored, source: r.source ?? "in_cloud", sourceMismatch, ms: r.ms } }));
        setState({ phase: "idle" });
      } catch (e) {
        logActivity({ ...sent, source: "in_cloud", ms: Math.round(performance.now() - t0), ok: false });
        if (requestIdRef.current === requestId) setState({ phase: "error", lang, ...explainError(e) });
      }
      // `pending` (and its map) goes out of scope here; nothing else references it.
    })();
  }, [result.extraction.country]);

  /** Closes the preview, or stops an on-device explanation (P-07). A running cloud request can't be cancelled. */
  const cancel = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "previewing" && !(s.phase === "sending" && s.onDevice)) return;
    requestIdRef.current += 1;
    pendingRef.current = null;
    deviceAbortRef.current?.abort();
    setState({ phase: "idle" });
  }, []);

  return { state, done, request, approve, cancel };
}
