import { useEffect, useState } from "react";
import { Circle, CircleCheck, Cloud, Loader2, Lock, Pencil, RotateCcw, ScanText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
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

type StepState = "done" | "current" | "todo";

function Steps({ steps }: { steps: { label: string; state: StepState }[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((s) => (
        <li key={s.label} aria-current={s.state === "current" ? "step" : undefined} className="flex items-center gap-3 text-sm">
          {s.state === "done" ? (
            <CircleCheck className="size-5 shrink-0 text-emerald-700" aria-hidden />
          ) : s.state === "current" ? (
            <Loader2 className="size-5 shrink-0 animate-spin text-primary" aria-hidden />
          ) : (
            <Circle className="size-5 shrink-0 text-muted-foreground/60" aria-hidden />
          )}
          <span className={s.state === "current" ? "font-medium" : "text-muted-foreground"}>
            {s.label}
            {s.state === "done" && <span className="sr-only"> (done)</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Progress on the left, the shape of the answer on the right: the page isn't empty while Gemini works. */
function Working({
  icon,
  title,
  steps,
  onCancel,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  steps: { label: string; state: StepState }[];
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-6 rounded-xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" aria-live="polite" className="flex items-center gap-2.5 text-lg font-semibold">
            {icon}
            {title}
          </p>
          <Button variant="outline" size="sm" onClick={onCancel}>
            <X aria-hidden /> Cancel
          </Button>
        </div>
        <Steps steps={steps} />
        <div className="space-y-2">{children}</div>
      </div>
      <div aria-hidden className="hidden space-y-4 rounded-xl border bg-card p-6 shadow-soft lg:block">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

const READ = "Read the text on your device";
const CHECK = "Check every date and amount against the letter";

const stepsFor = (phase: "reading" | "extracting", route?: "A" | "B"): { label: string; state: StepState }[] => [
  { label: READ, state: phase === "reading" ? "current" : "done" },
  {
    label: route === "B" ? "Understand it in the cloud, personal details removed" : route === "A" ? "Understand it on your device" : "Understand the letter",
    state: phase === "reading" ? "todo" : "current",
  },
  { label: CHECK, state: "todo" },
];

function Elapsed({ startedAt, note, slowNote }: { startedAt: number; note?: string; slowNote: string }) {
  const s = useElapsed(startedAt);
  const slow = s >= SLOW_AFTER_S;
  return (
    <p className={`flex flex-wrap gap-x-2 border-t pt-4 text-sm ${slow ? "text-amber-900" : "text-muted-foreground"}`}>
      <span className="font-medium tabular-nums">{s} s</span>
      <span>{slow ? slowNote : note}</span>
    </p>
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
        <Working
          icon={<ScanText className="size-5 text-primary" aria-hidden />}
          title="Reading the letter…"
          steps={stepsFor("reading")}
          onCancel={onCancel}
        >
          {state.progress !== null && <Progress value={Math.round(state.progress * 100)} aria-label="Reading progress" />}
        </Working>
      );
    case "extracting":
      return state.route === "A" ? (
        <Working
          icon={<Lock className="size-5 text-primary" aria-hidden />}
          title="Understanding it on your device…"
          steps={stepsFor("extracting", "A")}
          onCancel={onCancel}
        >
          <Elapsed
            startedAt={state.startedAt}
            note="Can take a minute or more on laptops without a GPU. Nothing is sent."
            slowNote="Still working… This computer is slow with the private model. You can keep waiting, or cancel."
          />
        </Working>
      ) : (
        <Working
          icon={<Cloud className="size-5 text-primary" aria-hidden />}
          title="Asking Gemini in the cloud (personal details removed)…"
          steps={stepsFor("extracting", "B")}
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
