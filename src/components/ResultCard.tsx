import { useId, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Calculator, Check, Info, Minus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import DateTile, { type DateTone } from "@/components/DateTile";
import RouteBadge from "@/components/RouteBadge";
import type { AnalysisResult } from "@/lib/analysis";
import { formatDe, formatLong, relativeLabel, toIsoDate } from "@/lib/dates";
import { formatAmount, LETTER_TYPE_LABEL, URGENCY_LABEL } from "@/lib/labels";
import { deadlineFromReceived, REASON_TEXT, type Calculated, type FieldCheck, type ReceivedPeriod, type RedFlag, type ValidatedDeadline } from "@/lib/validate";
import type { Urgency } from "@/types";
import { chipClass, type ChipTone } from "@/lib/chip";

export type FieldRef = { kind: "deadline" | "amount"; index: number };

interface Props {
  result: AnalysisResult;
  activeField: FieldRef | null;
  onSelectField: (field: FieldRef) => void;
  /** Phase 5: calendar + save buttons per deadline */
  deadlineActions?: (deadline: ValidatedDeadline) => ReactNode;
}

const URGENCY_STYLE: Record<Urgency, { icon: typeof Minus; tone: ChipTone }> = {
  low: { icon: ArrowDown, tone: "neutral" },
  medium: { icon: Minus, tone: "warning" },
  high: { icon: ArrowUp, tone: "danger" },
};

const periodText = ({ amount, unit }: Pick<Calculated, "amount" | "unit">) => `${amount} ${unit}${amount === 1 ? "" : "s"}`;

/** P-08: "14 days after the letter date (25.11.2026)" — visible, so a calculated date is never mistaken for a printed one. */
function CalculatedNote({ c }: { c: Calculated }) {
  const from = c.from === "letter" ? "the letter date" : "the day you received it";
  return (
    <p className="text-xs text-muted-foreground">
      {periodText(c)} after {from} ({formatDe(c.fromIso)}). Not written in the letter, so check it if it matters.
    </p>
  );
}

function CheckTag({ check, calculated }: { check: FieldCheck; calculated?: Calculated }) {
  if (check.ok && calculated) {
    return (
      <span className={chipClass("success")}>
        <Calculator className="size-3" aria-hidden /> Calculated from {calculated.from === "letter" ? "letter" : "your date"}
      </span>
    );
  }
  if (check.ok) {
    return (
      <span className={chipClass("success")}>
        <Check className="size-3" aria-hidden /> Found in letter
      </span>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={chipClass("warning", "md", true)}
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

function dateTone(days: number | null): DateTone {
  if (days === null) return "muted";
  if (days < 0) return "past";
  return days <= 7 ? "soon" : "normal";
}

function dueClass(days: number | null) {
  if (days === null) return "text-muted-foreground";
  if (days < 0) return "text-red-700 font-semibold";
  if (days <= 7) return "text-amber-800 font-semibold";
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
    <li className={`rounded-lg border p-4 transition-colors ${active ? "border-marker-strong bg-marker/25" : "hover:border-input"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <button
          type="button"
          aria-pressed={active}
          aria-label={label}
          onClick={onSelect}
          className="min-w-48 flex-1 cursor-pointer rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {children}
        </button>
        <div className="shrink-0">{tag}</div>
      </div>
      {footer}
    </li>
  );
}

/**
 * P-08: "within 14 days of receiving this letter". Only the user knows that day, so they enter it (default today);
 * the date stays in this component's state, and only the resulting due date can be saved.
 */
function ReceivedRow({ period, deadlineActions }: { period: ReceivedPeriod; deadlineActions?: Props["deadlineActions"] }) {
  const inputId = useId();
  const [now] = useState(() => new Date());
  const today = toIsoDate(now);
  // Empty on purpose (audit): defaulting to today gives a LATER deadline than the real one if the letter came earlier.
  const [receivedIso, setReceivedIso] = useState("");
  const deadline = deadlineFromReceived(period, receivedIso, now);

  return (
    <li className="space-y-3 rounded-lg border p-4">
      <p className="text-sm">
        The letter gives you <span className="font-semibold">{periodText(period)}</span> from the day you received it.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={inputId}>Date you received this letter</Label>
        <Input id={inputId} type="date" className="w-auto" max={today} value={receivedIso} onChange={(e) => setReceivedIso(e.target.value)} />
      </div>
      {!deadline && (
        <p className="text-sm text-muted-foreground">
          {receivedIso ? "Enter a date from the past year." : "Enter the date you received the letter to see the deadline."}
        </p>
      )}
      {deadline && (
        <div className="space-y-3 border-t pt-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <span className="flex items-start gap-3">
              <DateTile dateIso={deadline.dateIso} tone={dateTone(deadline.daysLeft)} />
              <span>
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-xl font-semibold tabular-nums">{formatDe(deadline.dateIso)}</span>
                  {deadline.daysLeft !== null && (
                    <span className={`text-sm ${dueClass(deadline.daysLeft)}`}>{relativeLabel(deadline.daysLeft)}</span>
                  )}
                </span>
                <span className="block text-sm text-muted-foreground">{formatLong(deadline.dateIso)}</span>
              </span>
            </span>
            <CheckTag check={deadline.check} calculated={deadline.calculated} />
          </div>
          {deadline.calculated && <CalculatedNote c={deadline.calculated} />}
          {/* keyed by date: a new date gets a fresh Save button, not the old "Saved" state */}
          <div key={deadline.dateIso}>{deadlineActions?.(deadline)}</div>
        </div>
      )}
    </li>
  );
}

const RED_FLAG_TEXT: Record<RedFlag["kind"], (word: string) => string> = {
  foreign_iban: (c) => `It names a bank account outside Germany (IBAN starting with ${c}).`,
  unusual_payment: (w) => `It mentions paying with “${w}”. German offices and companies don't ask for vouchers, crypto or cash transfers.`,
  pressure: (w) => `It uses threatening wording: “${w}”.`,
};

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
          <span className={chipClass("neutral")}>
            {LETTER_TYPE_LABEL[x.letterType] ?? LETTER_TYPE_LABEL.other}
          </span>
          {x.typeMismatch && (
            <span className={chipClass("warning")}>
              <AlertTriangle className="size-3" aria-hidden /> Please verify: the letter mentions “{x.typeMismatch.word}” (
              {LETTER_TYPE_LABEL[x.typeMismatch.suggested]})
            </span>
          )}
          <span className={chipClass(urgency.tone)}>
            <UrgencyIcon className="size-3.5" aria-hidden />
            {URGENCY_LABEL[x.urgency] ?? x.urgency}
          </span>
          <RouteBadge source={result.source} mismatch={result.sourceMismatch} />
          <span className="text-xs text-muted-foreground">read in {(totalMs / 1000).toFixed(1)} s</span>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {x.redFlags.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle aria-hidden />
            <AlertDescription>
              <p className="font-medium">Red flags: scam letters often look like this</p>
              <ul className="list-disc pl-5">
                {x.redFlags.map((f) => (
                  <li key={`${f.kind}-${f.word}`}>{RED_FLAG_TEXT[f.kind](f.word)}</li>
                ))}
              </ul>
              <p>
                This doesn't mean the letter is fake, and LetterLens can't check that. Before you pay, contact the sender using
                details from their official website, not from this letter.
              </p>
            </AlertDescription>
          </Alert>
        )}
        {(x.senderName || x.summaryEn) && (
          <div className="space-y-1.5">
            {x.senderName && (
              <p className="text-sm text-muted-foreground">
                From <span className="font-medium text-foreground">{x.senderName}</span>
              </p>
            )}
            {x.summaryEn && <p className="text-lg leading-relaxed text-pretty">{x.summaryEn}</p>}
          </div>
        )}

        <section aria-labelledby="deadlines-heading" className="space-y-2">
          <h2 id="deadlines-heading" className="text-base font-semibold">
            Deadlines
          </h2>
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
                  tag={<CheckTag check={d.check} calculated={d.calculated} />}
                  footer={
                    <div className="mt-3 space-y-3 border-t pt-3">
                      <Reasons check={d.check} />
                      {d.calculated && <CalculatedNote c={d.calculated} />}
                      {deadlineActions?.(d)}
                    </div>
                  }
                >
                  <span className="flex items-start gap-3">
                    <DateTile dateIso={d.dateIso} tone={dateTone(d.daysLeft)} />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-xl font-semibold tabular-nums">{formatDe(d.dateIso)}</span>
                        {d.daysLeft !== null && <span className={`text-sm ${dueClass(d.daysLeft)}`}>{relativeLabel(d.daysLeft)}</span>}
                      </span>
                      <span className="block text-sm text-muted-foreground">{formatLong(d.dateIso)}</span>
                      {d.what && <span className="mt-1 block text-sm">{d.what}</span>}
                    </span>
                  </span>
                </FieldRow>
              ))}
              {x.receivedPeriods.map((p, i) => (
                <ReceivedRow key={`received-${i}`} period={p} deadlineActions={deadlineActions} />
              ))}
            </ul>
          )}
        </section>

        {x.amounts.length > 0 && (
          <section aria-labelledby="amounts-heading" className="space-y-2">
            <h2 id="amounts-heading" className="text-base font-semibold">
              Amounts
            </h2>
            <ul className="space-y-2">
              {x.amounts.map((a, i) => (
                <FieldRow
                  key={`${a.value}-${i}`}
                  active={isActive("amount", i)}
                  onSelect={() => onSelectField({ kind: "amount", index: i })}
                  label={`Amount ${formatAmount(a.value, a.currency)}. Show in letter`}
                  tag={<CheckTag check={a.check} />}
                  footer={a.check.ok ? undefined : <div className="mt-2"><Reasons check={a.check} /></div>}
                >
                  <span className="text-xl font-semibold tabular-nums">{formatAmount(a.value, a.currency)}</span>
                </FieldRow>
              ))}
            </ul>
          </section>
        )}

        {x.actions.length > 0 && (
          <section aria-labelledby="actions-heading" className="space-y-2">
            <h2 id="actions-heading" className="text-base font-semibold">
              What to do
            </h2>
            <ol className="space-y-2.5">
              {x.actions.map((a, i) => (
                <li key={i} className="flex items-start gap-3 text-base">
                  <span
                    aria-hidden
                    className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    {a}
                    {x.actionChecks[i] === false && (
                      <span className={`${chipClass("warning", "sm")} ml-2 align-middle`}>
                        <AlertTriangle aria-hidden /> Please verify: this account number isn't in the letter
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
            {/* LL-008: the model only repeats what the letter says; a fake letter gives confident-looking steps. */}
            <p className="text-xs text-muted-foreground">
              LetterLens can't tell if a letter is genuine. Before paying, check the sender and account number on the sender's
              official website.
            </p>
          </section>
        )}

        {result.truncated && (
          <p className="text-xs text-muted-foreground">Only the first part of this long letter was read on-device.</p>
        )}
      </CardContent>
    </Card>
  );
}
