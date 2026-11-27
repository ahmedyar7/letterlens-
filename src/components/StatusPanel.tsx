import { useEffect, useState } from "react";
import { AlertCircle, Cloud, Loader2, Lock, ScanText } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { AnalysisState } from "@/lib/analysis";

/** Seconds since `startedAt`, ticking once a second. */
function useElapsed(startedAt: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

function Working({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 rounded-xl border p-5">
      <p className="flex items-center gap-2 font-medium">
        {icon}
        {title}
      </p>
      {children}
    </div>
  );
}

function DeviceTimer({ startedAt }: { startedAt: number }) {
  const s = useElapsed(startedAt);
  return (
    <>
      <p className="text-sm tabular-nums">{s} s</p>
      <p className="text-sm text-muted-foreground">Can take ~20 s on laptops without a GPU</p>
    </>
  );
}

/** Shows the "in progress" and error phases. The done / needs_consent phases are rendered by Home. */
export default function StatusPanel({ state, onRetry }: { state: AnalysisState; onRetry: () => void }) {
  switch (state.phase) {
    case "reading":
      return (
        <Working icon={<ScanText className="size-4" aria-hidden />} title="Reading the letter…">
          {state.progress !== null ? (
            <Progress value={Math.round(state.progress * 100)} aria-label="Reading progress" />
          ) : (
            <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
          )}
        </Working>
      );
    case "extracting":
      return state.route === "A" ? (
        <Working icon={<Lock className="size-4" aria-hidden />} title="Understanding it on your device…">
          <DeviceTimer startedAt={state.startedAt} />
        </Working>
      ) : (
        <Working icon={<Cloud className="size-4" aria-hidden />} title="Asking Gemini in the cloud (personal details removed)…">
          <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
        </Working>
      );
    case "error":
      return (
        <Alert variant="destructive">
          <AlertCircle aria-hidden />
          <AlertTitle>That didn't work</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{state.message}</p>
            {state.retryable && (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Try again
              </Button>
            )}
          </AlertDescription>
        </Alert>
      );
    default:
      return null;
  }
}
