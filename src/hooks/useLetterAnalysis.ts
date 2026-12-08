import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  analysisReducer,
  decideRoute,
  MAX_DEVICE_CHARS,
  MAX_INPUT_CHARS,
  MIN_TEXT_CHARS,
  restoreExtraction,
  tooMuchText,
  toOcrError,
  toUserError,
  visibleChars,
  type AnalysisInput,
  type AnalysisResult,
  type AnalysisState,
  type ConsentReason,
  type Route,
} from "@/lib/analysis";
import { logActivity, removedCount } from "@/lib/activityLog";
import { extractInCloudRoute, extractOnDeviceRoute } from "@/lib/extract";
import { nanoStatus } from "@/lib/nano";
import { hintsFor, packFor } from "@/lib/countries";
import type { CountryPack } from "@/lib/countries/types";
import { getCountry } from "@/lib/country";
import { cancelOcr, runOcrPages } from "@/lib/ocr";
import { getProfile, profileFor } from "@/lib/profile";
import { redact, spansFromMap, type PiiKind, type RedactionMap } from "@/lib/redact";
import { canSkipConsent, grantSessionConsent } from "@/lib/sessionConsent";
import { validate } from "@/lib/validate";
import type { ExtractionResult } from "@/types";

// PRIVACY (CLAUDE.md rules 1, 2, 5):
//  - Raw text only ever goes to extractOnDeviceRoute (Route A).
//  - extractInCloudRoute is called from exactly one place, runCloud(), which only runs after the user
//    approved (approveCloud) or approved "for this session" earlier, and only ever sends redacted text.
//  - A Route A failure never falls through to the cloud: it opens the consent step (finding 11).
//  - The RedactionMap lives only in pendingRef (keyed by runId), never in reducer state, storage or logs.
//  - Nothing here logs letter text, redacted text, the map, the extraction or piiSpans.

/** What was sent without asking ("don't ask again", LL-004): shown on demand from the "Sent to cloud" toast. */
export interface AutoSent {
  runId: number;
  inputKind: AnalysisInput["kind"];
  text: string;
  redactedText: string;
  counts: Record<PiiKind, number>;
}

interface RunContext {
  runId: number;
  input: AnalysisInput;
  text: string;
  ocrConfidence: number | null;
  ocrMs: number | null;
  /** plan.md step 2: chosen when the letter was submitted; one letter always uses one country's rules */
  pack: CountryPack;
}

interface PendingCloud extends RunContext {
  redactedText: string;
  map: RedactionMap;
  counts: Record<PiiKind, number>;
}

const TOO_LITTLE_TEXT = "We couldn't read enough text. Try a flatter, brighter photo or paste the text.";

export function useLetterAnalysis() {
  const [state, dispatch] = useReducer(analysisReducer, { phase: "idle" } as AnalysisState);
  const runIdRef = useRef(0);
  const pendingRef = useRef<PendingCloud | null>(null);
  const lastInputRef = useRef<AnalysisInput | null>(null);
  const stateRef = useRef<AnalysisState>(state);
  const [autoSent, setAutoSent] = useState<AutoSent | null>(null);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const isCurrent = useCallback((runId: number) => runIdRef.current === runId, []);

  // Unmount invalidates any in-flight run and drops the map.
  useEffect(
    () => () => {
      runIdRef.current += 1;
      pendingRef.current = null;
    },
    [],
  );

  const finish = useCallback(
    (ctx: RunContext, route: Route, r: ExtractionResult, extra: Pick<AnalysisResult, "piiSpans" | "redactionCounts" | "truncated" | "knownSpans">, data = r.data) => {
      const expected = route === "A" ? "on_device" : "in_cloud";
      const sourceMismatch = r.source !== expected;
      if (sourceMismatch) console.warn(`LetterLens: route ${route} expected ${expected}, SDK reported ${r.source ?? "nothing"}`);
      const result: AnalysisResult = {
        input: ctx.input.kind === "sample" ? { kind: "sample", sampleId: ctx.input.sampleId } : { kind: ctx.input.kind },
        text: ctx.text,
        ocrConfidence: ctx.ocrConfidence,
        route,
        source: r.source ?? expected, // undefined source is flagged by sourceMismatch above
        sourceMismatch,
        ms: { ocr: ctx.ocrMs, model: r.ms },
        extraction: validate(data, ctx.text, undefined, hintsFor(ctx.pack), ctx.pack), // always against the ORIGINAL text
        ...extra,
      };
      dispatch({ type: "done", runId: ctx.runId, result });
    },
    [],
  );

  /** The ONLY call site of extractInCloudRoute. Takes the pending (already redacted) text for this run. */
  const runCloud = useCallback(
    async (runId: number) => {
      const pending = pendingRef.current;
      if (!pending || pending.runId !== runId || !isCurrent(runId)) return;
      pendingRef.current = null; // a second click can't start a second request
      const { map } = pending;
      dispatch({ type: "extracting", runId, route: "B", startedAt: Date.now() });
      // LL-005: restore + validate are inside the try, so ANY failure ends in an error state, never a stuck spinner.
      const sent = { feature: "read", charsSent: pending.redactedText.length, removed: removedCount(pending.counts) } as const;
      const t0 = performance.now();
      try {
        const r: ExtractionResult = await extractInCloudRoute(pending.redactedText, pending.pack);
        logActivity({ ...sent, source: r.source, ms: r.ms, ok: true });
        if (!isCurrent(runId)) return;
        const restored = restoreExtraction(r.data, map);
        finish(pending, "B", r, { piiSpans: [], redactionCounts: pending.counts, truncated: false, knownSpans: spansFromMap(map) }, restored);
      } catch (e) {
        logActivity({ ...sent, source: "in_cloud", ms: Math.round(performance.now() - t0), ok: false });
        if (isCurrent(runId)) dispatch({ type: "error", runId, ...toUserError(e) });
      }
      // `map` goes out of scope here; nothing else references it.
    },
    [finish, isCurrent],
  );

  /** Redacts immediately so the dialog can show counts + the exact text that would be sent. */
  const toConsent = useCallback(
    (ctx: RunContext, reason: ConsentReason, deviceError?: string) => {
      const { redacted, map, counts } = redact(ctx.text, { profile: profileFor(ctx.input), pack: ctx.pack });
      pendingRef.current = { ...ctx, redactedText: redacted, map, counts };
      // Approved earlier in this page load, for the same Settings profile, and not a Route A failure (LL-004).
      if (canSkipConsent(reason, getProfile())) {
        setAutoSent({ runId: ctx.runId, inputKind: ctx.input.kind, text: ctx.text, redactedText: redacted, counts });
        void runCloud(ctx.runId);
        return;
      }
      dispatch({
        type: "needs_consent",
        runId: ctx.runId,
        reason,
        inputKind: ctx.input.kind,
        text: ctx.text,
        redactedText: redacted,
        counts,
        deviceError,
      });
    },
    [runCloud],
  );

  /** LL-001: the user just saved their name/address from the consent dialog: redact again with the new profile. */
  const refreshRedaction = useCallback(() => {
    const s = stateRef.current;
    const pending = pendingRef.current;
    if (s.phase !== "needs_consent" || !pending || pending.runId !== s.runId) return;
    const { redacted, map, counts } = redact(pending.text, { profile: profileFor(pending.input), pack: pending.pack });
    pendingRef.current = { ...pending, redactedText: redacted, map, counts };
    dispatch({
      type: "needs_consent",
      runId: s.runId,
      reason: s.reason,
      inputKind: s.inputKind,
      text: s.text,
      redactedText: redacted,
      counts,
      deviceError: s.deviceError,
    });
  }, []);

  const runDevice = useCallback(
    async (ctx: RunContext) => {
      const truncated = ctx.text.length > MAX_DEVICE_CHARS;
      dispatch({ type: "extracting", runId: ctx.runId, route: "A", startedAt: Date.now() });
      let r: ExtractionResult;
      try {
        r = await extractOnDeviceRoute(truncated ? ctx.text.slice(0, MAX_DEVICE_CHARS) : ctx.text, ctx.pack);
      } catch (e) {
        // ANY Route A error → ask the user. Never an automatic cloud retry.
        if (isCurrent(ctx.runId)) toConsent(ctx, "device_error", toUserError(e).message);
        return;
      }
      logActivity({ feature: "read", source: r.source, ms: r.ms, charsSent: 0, removed: null, ok: true });
      if (!isCurrent(ctx.runId)) return;
      try {
        finish(ctx, "A", r, { piiSpans: r.data.piiSpans.map((p) => ({ ...p })), redactionCounts: null, truncated, knownSpans: [] });
      } catch (e) {
        // LL-005: a validation crash is a local bug, not a reason to offer the cloud.
        dispatch({ type: "error", runId: ctx.runId, ...toUserError(e) });
      }
    },
    [finish, isCurrent, toConsent],
  );

  const analyze = useCallback(
    (input: AnalysisInput) => {
      // LL-017: a new letter while the previous photo is still being read replaces it instead of queueing.
      const replacesOcr = stateRef.current.phase === "reading";
      const runId = ++runIdRef.current;
      const pack = packFor(getCountry());
      pendingRef.current = null;
      lastInputRef.current = input;
      dispatch({ type: "start", runId });

      void (async () => {
        let text: string;
        let ocrConfidence: number | null = null;
        let ocrMs: number | null = null;
        if (replacesOcr) await cancelOcr();
        try {
          if (input.kind === "text") {
            text = input.text;
          } else {
            const onProgress = (progress: number) => {
              if (isCurrent(runId)) dispatch({ type: "progress", runId, progress });
            };
            const ocr = await runOcrPages(input.kind === "image" ? input.images : [input.imageUrl], onProgress, pack.ocrLang);
            ({ text } = ocr);
            ocrConfidence = ocr.confidence;
            ocrMs = ocr.ms;
          }
        } catch {
          // OCR is on-device: never show a cloud message for it, and no error details.
          if (isCurrent(runId)) dispatch({ type: "error", runId, ...toOcrError(navigator.onLine !== false) });
          return;
        }
        if (!isCurrent(runId)) return;

        if (visibleChars(text) < MIN_TEXT_CHARS) {
          dispatch({ type: "error", runId, message: TOO_LITTLE_TEXT, retryable: false });
          return;
        }
        if (text.length > MAX_INPUT_CHARS) {
          dispatch({ type: "error", runId, message: tooMuchText(), retryable: false });
          return;
        }

        const ctx: RunContext = { runId, input, text, ocrConfidence, ocrMs, pack };
        const decision = decideRoute(await nanoStatus(ctx.pack.nanoInputLang)); // Chrome answers per letter language (plan.md step 4)
        if (!isCurrent(runId)) return;
        if (decision.route === "A") await runDevice(ctx);
        else toConsent(ctx, decision.reason);
      })();
    },
    [isCurrent, runDevice, toConsent],
  );

  const approveCloud = useCallback(
    (opts?: { rememberForSession?: boolean }) => {
      const s = stateRef.current;
      if (s.phase !== "needs_consent" || !isCurrent(s.runId)) return;
      if (opts?.rememberForSession) grantSessionConsent(getProfile());
      dispatch({ type: "approve", runId: s.runId, startedAt: Date.now() });
      void runCloud(s.runId);
    },
    [isCurrent, runCloud],
  );

  const cancel = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "needs_consent") return;
    dispatch({ type: "cancel", runId: s.runId });
    runIdRef.current += 1;
    pendingRef.current = null;
  }, []);

  const reset = useCallback(() => {
    // LL-017: stop Tesseract if it is still reading, so the next photo doesn't wait behind this one.
    if (stateRef.current.phase === "reading") void cancelOcr();
    runIdRef.current += 1;
    pendingRef.current = null;
    dispatch({ type: "reset" });
  }, []);

  const retry = useCallback(() => {
    if (lastInputRef.current) analyze(lastInputRef.current);
  }, [analyze]);

  /** After the user enabled private mode from the consent dialog: re-run Route A on the same text. */
  const retryOnDevice = useCallback(() => {
    const s = stateRef.current;
    const pending = pendingRef.current;
    if (s.phase !== "needs_consent" || !pending || pending.runId !== s.runId || !isCurrent(s.runId)) return;
    pendingRef.current = null; // drop the map; Route A doesn't need it
    const { runId, input, text, ocrConfidence, ocrMs, pack } = pending;
    void runDevice({ runId, input, text, ocrConfidence, ocrMs, pack });
  }, [isCurrent, runDevice]);

  return { state, analyze, approveCloud, cancel, reset, retry, retryOnDevice, refreshRedaction, autoSent };
}
