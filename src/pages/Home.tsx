import { useRef, useState } from "react";
import { FileQuestion, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CalendarButtons from "@/components/CalendarButtons";
import ChecklistCard from "@/components/ChecklistCard";
import ConsentDialog from "@/components/ConsentDialog";
import ExplainPanel from "@/components/ExplainPanel";
import ResultCard, { type FieldRef } from "@/components/ResultCard";
import SaveDeadlineButton from "@/components/SaveDeadlineButton";
import SourceHighlighter from "@/components/SourceHighlighter";
import StateMessage from "@/components/StateMessage";
import StatusPanel from "@/components/StatusPanel";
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
  const { state, analyze, approveCloud, cancel, reset, retry, retryOnDevice } = useLetterAnalysis();
  // Back at the upload panel while the dialog is open: nothing has been sent yet.
  const showUpload = state.phase === "idle" || state.phase === "needs_consent";
  const [showWelcome, setShowWelcome] = useState(() => !hasOnboarded());
  const uploadRef = useRef<HTMLElement>(null);

  function finishWelcome() {
    setOnboarded();
    setShowWelcome(false);
  }

  return (
    <div className="space-y-6">
      {/* Always mounted, only hidden while a letter is being read or shown: the chosen photo / pasted text / sample
          stays selected, so after an error "Change the letter" or "Try again" never needs re-uploading (D4.2). */}
      <section
        ref={uploadRef}
        tabIndex={-1}
        hidden={!showUpload}
        aria-labelledby="upload-heading"
        className="max-w-2xl space-y-3 outline-none"
      >
          <h1 id="upload-heading" className="text-2xl font-bold tracking-tight">
            What does this letter want from me?
          </h1>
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
          <UploadPanel onSubmit={analyze} disabled={!showUpload || state.phase === "needs_consent"} />
      </section>

      {!showUpload && (
        <>
          <StatusPanel state={state} onRetry={retry} onEdit={reset} onCancel={reset} />
          {state.phase === "done" && <ResultView key={state.runId} result={state.result} />}
          {state.phase === "done" && (
            <Button variant="outline" onClick={reset}>
              <RotateCcw aria-hidden /> Read another letter
            </Button>
          )}
        </>
      )}

      {state.phase === "needs_consent" && (
        <ConsentDialog
          key={state.runId}
          state={state}
          onApprove={approveCloud}
          onCancel={cancel}
          onRetryOnDevice={retryOnDevice}
        />
      )}
    </div>
  );
}

function firstField(result: AnalysisResult): FieldRef | null {
  if (result.extraction.deadlines.length) return { kind: "deadline", index: 0 };
  if (result.extraction.amounts.length) return { kind: "amount", index: 0 };
  return null;
}

/** Keyed by runId in Home, so the selected field resets for every new letter. */
function ResultView({ result }: { result: AnalysisResult }) {
  const [active, setActive] = useState<FieldRef | null>(() => firstField(result));
  const letterRef = useRef<HTMLDivElement>(null);
  const [profile] = useState(() => profileFor(result.input));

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
    <div className="space-y-3">
      {/* The visible page title sits in the hidden upload section, so the result view gets its own h1. */}
      <h1 className="sr-only">What this letter wants from you</h1>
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
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-4">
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
        <div ref={letterRef} className="scroll-mt-4 lg:sticky lg:top-4">
          <SourceHighlighter text={result.text} activeSpan={activeSpan} />
        </div>
      </div>
      {/* DEV only: shown on screen (never logged to the console). */}
      {import.meta.env.DEV && (
        <details className="rounded-xl border p-4 text-sm">
          <summary className="cursor-pointer font-medium">Validated extraction (DEV)</summary>
          <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap">{JSON.stringify(result.extraction, null, 2)}</pre>
        </details>
      )}
    </div>
  );
}
