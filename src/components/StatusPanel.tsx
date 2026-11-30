import { useEffect, useState } from "react";
import { Cloud, Loader2, Lock, Pencil, RotateCcw, ScanText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import StateMessage from "@/components/StateMessage";
import type { AnalysisState } from "@/lib/analysis";

/** After this, a running step shows "Still working…" (D4.2). */
const SLOW_AFTER_S = 30;

/** Seconds since `startedAt`, ticking once a second. */
function useElapsed(startedAt: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

function Working({
  icon,
  title,
  onCancel,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 rounded-xl border p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-medium">
          {icon}
          {title}
        </p>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <X aria-hidden /> Cancel
        </Button>
      </div>
      {children}
    </div>
  );
}

function Elapsed({ startedAt, note, slowNote }: { startedAt: number; note?: string; slowNote: string }) {
  const s = useElapsed(startedAt);
  return (
    <>
      <p className="text-sm tabular-nums">{s} s</p>
      {s >= SLOW_AFTER_S ? (
        <p className="text-sm text-amber-800">{slowNote}</p>
      ) : (
        note && <p className="text-sm text-muted-foreground">{note}</p>
      )}
    </>
  );
}

interface Props {
  state: AnalysisState;
  onRetry: () => void;
  /** back to the upload panel, with the same photo / text still selected */
  onEdit: () => void;
  /** stop waiting; a late answer is ignored */
  onCancel: () => void;
}

/** Shows the "in progress" and error phases. The done / needs_consent phases are rendered by Home. */
export default function StatusPanel({ state, onRetry, onEdit, onCancel }: Props) {
  switch (state.phase) {
    case "reading":
      return (
        <Working icon={<ScanText className="size-4" aria-hidden />} title="Reading the letter…" onCancel={onCancel}>
          {state.progress !== null ? (
            <Progress value={Math.round(state.progress * 100)} aria-label="Reading progress" />
          ) : (
            <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
          )}
        </Working>
      );
    case "extracting":
      return state.route === "A" ? (
        <Working icon={<Lock className="size-4" aria-hidden />} title="Understanding it on your device…" onCancel={onCancel}>
          <Elapsed
            startedAt={state.startedAt}
            note="Can take ~20 s on laptops without a GPU"
            slowNote="Still working… This computer is slow with the private model. You can keep waiting, or cancel."
          />
        </Working>
      ) : (
        <Working
          icon={<Cloud className="size-4" aria-hidden />}
          title="Asking Gemini in the cloud (personal details removed)…"
          onCancel={onCancel}
        >
          <Elapsed startedAt={state.startedAt} slowNote="Still waiting for the cloud… You can keep waiting, or cancel and try again." />
        </Working>
      );
    case "error":
      return (
        <StateMessage
          variant="error"
          title="That didn't work"
          body={state.message}
          primary={state.retryable ? { label: "Try again", onClick: onRetry, icon: <RotateCcw aria-hidden /> } : undefined}
          secondary={{ label: "Change the letter", onClick: onEdit, icon: <Pencil aria-hidden /> }}
        />
      );
    default:
      return null;
  }
}
