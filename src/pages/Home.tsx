import { useEffect, useRef, useState } from "react";
import { FileQuestion, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CalendarButtons from "@/components/CalendarButtons";
import ChecklistCard from "@/components/ChecklistCard";
import AutoSentNotice from "@/components/AutoSentNotice";
import ConsentDialog from "@/components/ConsentDialog";
import ExplainPanel from "@/components/ExplainPanel";
import HeroPreview from "@/components/HeroPreview";
import ResultCard, { type FieldRef } from "@/components/ResultCard";
import SaveDeadlineButton from "@/components/SaveDeadlineButton";
import SourceHighlighter from "@/components/SourceHighlighter";
import StateMessage from "@/components/StateMessage";
import StatusPanel from "@/components/StatusPanel";
import TrustStrip from "@/components/TrustStrip";
import UploadPanel from "@/components/UploadPanel";
import Welcome from "@/components/Welcome";
import { useLetterAnalysis } from "@/hooks/useLetterAnalysis";
import type { AnalysisInput, AnalysisResult } from "@/lib/analysis";
import { hasOnboarded, setOnboarded } from "@/lib/onboarding";
import { profileFor } from "@/lib/profile";

const LOW_OCR_CONFIDENCE = 60;

/** "Try a sample letter" on the welcome card: sample 01 (fictional), one click, no extra choice. */
const FIRST_SAMPLE: AnalysisInput = {
  kind: "sample",
  sampleId: "01-rundfunkbeitrag.png",
  imageUrl: "/samples/01-rundfunkbeitrag.png",
};

export default function Home() {
  const { state, analyze, approveCloud, cancel, reset, retry, retryOnDevice, refreshRedaction, autoSent } = useLetterAnalysis();
  // Back at the upload panel while the dialog is open: nothing has been sent yet.
  const showUpload = state.phase === "idle" || state.phase === "needs_consent";
  const [showWelcome, setShowWelcome] = useState(() => !hasOnboarded());
  const uploadRef = useRef<HTMLElement>(null);

  // The upload panel can be far down the page (phones): a new run starts at the top, where its progress is shown.
  useEffect(() => {
    if (!showUpload) window.scrollTo({ top: 0 });
  }, [showUpload]);

  function finishWelcome() {
    setOnboarded();
    setShowWelcome(false);
  }

  return (
    <div className="space-y-6">
      {/* Always mounted, only hidden while a letter is being read or shown: the chosen photo / pasted text / sample
          stays selected, so after an error "Change the letter" or "Try again" never needs re-uploading (D4.2). */}
      <div hidden={!showUpload} className="space-y-12">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-16">
          <div className="min-w-0 space-y-6">
            <header className="space-y-3">
              <h1 className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
                Don't just translate the letter. <span className="text-primary">Know what to do.</span>
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
                LetterLens reads official German letters and shows you the deadline, the amount and the next step. Private
                by default.
              </p>
            </header>
            {showWelcome && state.phase === "idle" && (
              <Welcome
                onTrySample={() => {
                  finishWelcome();
                  analyze(FIRST_SAMPLE);
                }}
                onUseOwn={() => {
                  finishWelcome();
                  uploadRef.current?.focus();
                }}
                onSkip={finishWelcome}
              />
            )}
            <section
              ref={uploadRef}
              tabIndex={-1}
              aria-labelledby="upload-heading"
              className="scroll-mt-24 space-y-4 rounded-xl border bg-card p-5 shadow-soft outline-none sm:p-6"
            >
              <h2 id="upload-heading" className="text-lg font-semibold">
                What does this letter want from me?
              </h2>
              <UploadPanel onSubmit={analyze} disabled={!showUpload || state.phase === "needs_consent"} />
            </section>
          </div>
          <div className="hidden lg:block lg:pt-2">
            <div className="sticky top-24">
              <HeroPreview />
            </div>
          </div>
        </div>
        <TrustStrip />
      </div>

      {!showUpload && (
        <>
          <StatusPanel state={state} onRetry={retry} onEdit={reset} onCancel={reset} />
          {state.phase === "done" && <ResultView key={state.runId} result={state.result} onReset={reset} />}
        </>
      )}

      {state.phase === "needs_consent" && (
        <ConsentDialog
          key={state.runId}
          state={state}
          onApprove={approveCloud}
          onProfileSaved={refreshRedaction}
          onCancel={cancel}
          onRetryOnDevice={retryOnDevice}
        />
      )}
      <AutoSentNotice sent={autoSent} />
    </div>
  );
}

function firstField(result: AnalysisResult): FieldRef | null {
  if (result.extraction.deadlines.length) return { kind: "deadline", index: 0 };
  if (result.extraction.amounts.length) return { kind: "amount", index: 0 };
  return null;
}

/** Keyed by runId in Home, so the selected field resets for every new letter. */
function ResultView({ result, onReset }: { result: AnalysisResult; onReset: () => void }) {
  const [active, setActive] = useState<FieldRef | null>(() => firstField(result));
  const letterRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [profile] = useState(() => profileFor(result.input));

  // The progress live region unmounts when the result arrives: move focus here so screen readers announce it.
  useEffect(() => headingRef.current?.focus(), []);

  const field = active
    ? active.kind === "deadline"
      ? result.extraction.deadlines[active.index]
      : result.extraction.amounts[active.index]
    : undefined;
  const activeSpan = field ? field.check.span : undefined;

  function select(f: FieldRef) {
    setActive(f);
    // Stacked layout (< lg): bring the letter panel into view as well.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      letterRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }
  }

  const x = result.extraction;
  // No type, no deadline, no amount: probably not one of the official letters LetterLens knows (D4.2).
  const notOfficial = x.letterType === "other" && x.deadlines.length === 0 && x.amounts.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">
          What this letter wants from you
        </h1>
        <Button variant="outline" onClick={onReset}>
          <RotateCcw aria-hidden /> Read another letter
        </Button>
      </div>
      {result.ocrConfidence !== null && result.ocrConfidence < LOW_OCR_CONFIDENCE && (
        <StateMessage
          variant="warning"
          title="This photo is hard to read."
          body="Some words may be wrong. Retake it flat and bright, or paste the text."
        />
      )}
      {notOfficial && (
        <StateMessage
          variant="info"
          icon={FileQuestion}
          title="This doesn't look like an official letter we know."
          body="We found no deadline and no amount. If it is an official letter, check it yourself or try a clearer photo."
        />
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-6">
          <ResultCard
            result={result}
            activeField={active}
            onSelectField={select}
            deadlineActions={(d) => (
              <div className="flex flex-wrap items-start gap-2">
                <SaveDeadlineButton deadline={d} extraction={result.extraction} source={result.source} profile={profile} />
                <CalendarButtons deadline={d} extraction={result.extraction} profile={profile} />
              </div>
            )}
          />
          {/* Automatic hybrid (PREFER_ON_DEVICE) from extracted facts only; runs on a click. */}
          <ChecklistCard result={result} />
          {/* New cloud call (Route C): its own preview + approval every time; cache lives in this ResultView only. */}
          <ExplainPanel result={result} />
        </div>
        <div ref={letterRef} className="scroll-mt-4 lg:sticky lg:top-24">
          <SourceHighlighter text={result.text} activeSpan={activeSpan} />
        </div>
      </div>
      {/* DEV only: shown on screen (never logged to the console). */}
      {import.meta.env.DEV && (
        <details className="rounded-xl border bg-card p-4 text-sm">
          <summary className="cursor-pointer font-medium">Validated extraction (DEV)</summary>
          <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap">{JSON.stringify(result.extraction, null, 2)}</pre>
        </details>
      )}
    </div>
  );
}
