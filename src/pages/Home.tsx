import { AlertTriangle, RotateCcw } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import StatusPanel from "@/components/StatusPanel";
import UploadPanel from "@/components/UploadPanel";
import { useLetterAnalysis } from "@/hooks/useLetterAnalysis";
import type { AnalysisResult } from "@/lib/analysis";

const LOW_OCR_CONFIDENCE = 60;

export default function Home() {
  const { state, analyze, approveCloud, cancel, reset, retry } = useLetterAnalysis();
  const busy = state.phase === "reading" || state.phase === "extracting";

  return (
    <div className="space-y-6">
      {state.phase === "idle" ? (
        <section aria-labelledby="upload-heading" className="max-w-2xl space-y-3">
          <h1 id="upload-heading" className="text-2xl font-bold tracking-tight">
            What does this letter want from me?
          </h1>
          <UploadPanel onSubmit={analyze} disabled={busy} />
        </section>
      ) : (
        <>
          <StatusPanel state={state} onRetry={retry} />

          {state.phase === "needs_consent" && (
            <div className="space-y-3 rounded-xl border border-dashed p-5">
              <p className="font-medium">Consent dialog comes in Phase 4</p>
              <p className="text-sm text-muted-foreground">Reason: {state.reason}</p>
              {import.meta.env.DEV && (
                <div className="flex gap-2">
                  <Button onClick={() => approveCloud()}>Approve (DEV)</Button>
                  <Button variant="outline" onClick={cancel}>
                    Cancel (DEV)
                  </Button>
                </div>
              )}
            </div>
          )}

          {state.phase === "done" && <DonePlaceholder result={state.result} />}

          {!busy && (
            <Button variant="outline" onClick={reset}>
              <RotateCcw aria-hidden /> Read another letter
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function DonePlaceholder({ result }: { result: AnalysisResult }) {
  return (
    <div className="space-y-3">
      {result.ocrConfidence !== null && result.ocrConfidence < LOW_OCR_CONFIDENCE && (
        <Alert>
          <AlertTriangle aria-hidden />
          <AlertDescription>This photo is hard to read. Retake it flat and bright, or paste the text.</AlertDescription>
        </Alert>
      )}
      <div className="rounded-xl border border-dashed p-5">
        <p className="font-medium">ResultCard goes here (Phase 4)</p>
        <p className="text-sm text-muted-foreground">
          Read via {result.source} · model {(result.ms.model / 1000).toFixed(1)} s
        </p>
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
