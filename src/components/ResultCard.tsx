import type { ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, Info, Minus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import RouteBadge from "@/components/RouteBadge";
import type { AnalysisResult } from "@/lib/analysis";
import { formatDe, formatLong, relativeLabel } from "@/lib/dates";
import { formatAmount, LETTER_TYPE_LABEL, URGENCY_LABEL } from "@/lib/labels";
import { REASON_TEXT, type FieldCheck, type ValidatedDeadline } from "@/lib/validate";
import type { Urgency } from "@/types";

export type FieldRef = { kind: "deadline" | "amount"; index: number };

interface Props {
  result: AnalysisResult;
  activeField: FieldRef | null;
  onSelectField: (field: FieldRef) => void;
  /** Phase 5: calendar + save buttons per deadline */
  deadlineActions?: (deadline: ValidatedDeadline) => ReactNode;
}

const URGENCY_STYLE: Record<Urgency, { icon: typeof Minus; className: string }> = {
  low: { icon: ArrowDown, className: "bg-slate-100 text-slate-800" },
  medium: { icon: Minus, className: "bg-amber-100 text-amber-900" },
  high: { icon: ArrowUp, className: "bg-red-100 text-red-900" },
};

function CheckTag({ check }: { check: FieldCheck }) {
  if (check.ok) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900">
        <Check className="size-3" aria-hidden /> Found in letter
      </span>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <AlertTriangle className="size-3" aria-hidden /> Please verify
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <ul className="list-disc space-y-0.5 pl-4">
          {check.reasons.map((r) => (
            <li key={r}>{REASON_TEXT[r]}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

/** Visible reason text too, so "Please verify" is never only a colour or a hover. */
function Reasons({ check }: { check: FieldCheck }) {
  if (check.ok) return null;
  return <p className="text-xs text-amber-800">{check.reasons.map((r) => REASON_TEXT[r]).join(" ")}</p>;
}

function dueClass(days: number | null) {
  if (days === null) return "text-muted-foreground";
  if (days < 0) return "text-red-700 font-semibold";
  if (days <= 7) return "text-amber-700 font-semibold";
  return "text-muted-foreground";
}

function FieldRow({
  active,
  onSelect,
  label,
  children,
  tag,
  footer,
}: {
  active: boolean;
  onSelect: () => void;
  label: string;
  children: ReactNode;
  tag: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <li className={`rounded-lg border p-3 transition-colors ${active ? "border-yellow-400 bg-yellow-50" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          aria-pressed={active}
          aria-label={label}
          onClick={onSelect}
          className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {children}
        </button>
        <div className="shrink-0">{tag}</div>
      </div>
      {footer}
    </li>
  );
}

export default function ResultCard({ result, activeField, onSelectField, deadlineActions }: Props) {
  const x = result.extraction;
  const urgency = URGENCY_STYLE[x.urgency] ?? URGENCY_STYLE.medium;
  const UrgencyIcon = urgency.icon;
  const totalMs = (result.ms.ocr ?? 0) + result.ms.model;
  const isActive = (kind: FieldRef["kind"], index: number) => activeField?.kind === kind && activeField.index === index;

  return (
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
            {LETTER_TYPE_LABEL[x.letterType] ?? LETTER_TYPE_LABEL.other}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${urgency.className}`}>
            <UrgencyIcon className="size-3.5" aria-hidden />
            {URGENCY_LABEL[x.urgency] ?? x.urgency}
          </span>
          <RouteBadge source={result.source} mismatch={result.sourceMismatch} />
          <span className="text-xs text-muted-foreground">read in {(totalMs / 1000).toFixed(1)} s</span>
        </div>
        {x.senderName && (
          <p className="text-sm text-muted-foreground">
            From <span className="font-medium text-foreground">{x.senderName}</span>
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-5">
        {x.summaryEn && <p className="text-base leading-relaxed">{x.summaryEn}</p>}

        <section aria-labelledby="deadlines-heading" className="space-y-2">
          <h3 id="deadlines-heading" className="text-sm font-semibold">
            Deadlines
          </h3>
          {x.noDeadlineFound ? (
            <Alert>
              <Info aria-hidden />
              <AlertDescription>No deadline found — check the letter manually.</AlertDescription>
            </Alert>
          ) : (
            <ul className="space-y-2">
              {x.deadlines.map((d, i) => (
                <FieldRow
                  key={`${d.dateIso}-${i}`}
                  active={isActive("deadline", i)}
                  onSelect={() => onSelectField({ kind: "deadline", index: i })}
                  label={`Deadline ${formatDe(d.dateIso)}: ${d.what}. Show in letter`}
                  tag={<CheckTag check={d.check} />}
                  footer={
                    <div className="mt-2 space-y-2">
                      <Reasons check={d.check} />
                      {deadlineActions?.(d)}
                    </div>
                  }
                >
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-lg font-semibold tabular-nums">{formatDe(d.dateIso)}</span>
                    <span className="text-sm text-muted-foreground">{formatLong(d.dateIso)}</span>
                    {d.daysLeft !== null && <span className={`text-sm ${dueClass(d.daysLeft)}`}>{relativeLabel(d.daysLeft)}</span>}
                  </p>
                  {d.what && <p className="text-sm">{d.what}</p>}
                </FieldRow>
              ))}
            </ul>
          )}
        </section>

        {x.amounts.length > 0 && (
          <section aria-labelledby="amounts-heading" className="space-y-2">
            <h3 id="amounts-heading" className="text-sm font-semibold">
              Amounts
            </h3>
            <ul className="space-y-2">
              {x.amounts.map((a, i) => (
                <FieldRow
                  key={`${a.value}-${i}`}
                  active={isActive("amount", i)}
                  onSelect={() => onSelectField({ kind: "amount", index: i })}
                  label={`Amount ${formatAmount(a.value, a.currency)}. Show in letter`}
                  tag={<CheckTag check={a.check} />}
                  footer={<div className="mt-2"><Reasons check={a.check} /></div>}
                >
                  <span className="text-lg font-semibold tabular-nums">{formatAmount(a.value, a.currency)}</span>
                </FieldRow>
              ))}
            </ul>
          </section>
        )}

        {x.actions.length > 0 && (
          <section aria-labelledby="actions-heading" className="space-y-2">
            <h3 id="actions-heading" className="text-sm font-semibold">
              What to do
            </h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {x.actions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ol>
          </section>
        )}

        {result.truncated && (
          <p className="text-xs text-muted-foreground">Only the first part of this long letter was read on-device.</p>
        )}
      </CardContent>
    </Card>
  );
}
