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
import { getConfig } from "@/lib/config";
import { packFor } from "@/lib/countries";
import type { CountryPack } from "@/lib/countries/types";
import { formatDe, formatLong, toIsoDate } from "@/lib/dates";
import { formatAmount } from "@/lib/labels";
import { useT } from "@/hooks/useT";
import { splitAt } from "@/lib/i18n";
import { deadlineFromReceived, type Calculated, type FieldCheck, type ReceivedPeriod, type ValidatedDeadline } from "@/lib/validate";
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

const periodKey = (unit: Calculated["unit"]) => `period.${unit}`;

/** P-08: "14 days after the letter date (25.11.2026)" — visible, so a calculated date is never mistaken for a printed one. */
function CalculatedNote({ c }: { c: Calculated }) {
  const { t, plural } = useT();
  const from = t(c.from === "letter" ? "rc.fromLetter" : "rc.fromReceived");
  return (
    <p className="text-xs text-muted-foreground">
      {t("rc.calcNote", { period: plural(periodKey(c.unit), c.amount), from, date: formatDe(c.fromIso) })}
    </p>
  );
}

function CheckTag({ check, calculated }: { check: FieldCheck; calculated?: Calculated }) {
  const { t } = useT();
  if (check.ok && calculated) {
    return (
      <span className={chipClass("success")}>
        <Calculator className="size-3" aria-hidden /> {t(calculated.from === "letter" ? "rc.tagCalcLetter" : "rc.tagCalcYours")}
      </span>
    );
  }
  if (check.ok) {
    return (
      <span className={chipClass("success")}>
        <Check className="size-3" aria-hidden /> {t("rc.found")}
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
          <AlertTriangle className="size-3" aria-hidden /> {t("rc.verify")}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <ul className="list-disc space-y-0.5 pl-4">
          {check.reasons.map((r) => (
            <li key={r}>{t(`reason.${r}`)}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

/** Visible reason text too, so "Please verify" is never only a colour or a hover. */
function Reasons({ check }: { check: FieldCheck }) {
  const { t } = useT();
  if (check.ok) return null;
  return <p className="text-xs text-amber-800">{check.reasons.map((r) => t(`reason.${r}`)).join(" ")}</p>;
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
function ReceivedRow({
  period,
  pack,
  deadlineActions,
}: {
  period: ReceivedPeriod;
  pack: CountryPack;
  deadlineActions?: Props["deadlineActions"];
}) {
  const inputId = useId();
  const [now] = useState(() => new Date());
  const today = toIsoDate(now);
  // Empty on purpose (audit): defaulting to today gives a LATER deadline than the real one if the letter came earlier.
  const [receivedIso, setReceivedIso] = useState("");
  const deadline = deadlineFromReceived(period, receivedIso, now, pack);
  const { t, plural, relative, dateLocale } = useT();
  const [before, after] = splitAt(t("rc.received"), "period");

  return (
    <li className="space-y-3 rounded-lg border p-4">
      <p className="text-sm">
        {before}
        <span className="font-semibold">{plural(periodKey(period.unit), period.amount)}</span>
        {after}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={inputId}>{t("rc.receivedLabel")}</Label>
        <Input id={inputId} type="date" className="w-auto" max={today} value={receivedIso} onChange={(e) => setReceivedIso(e.target.value)} />
      </div>
      {!deadline && (
        <p className="text-sm text-muted-foreground">
          {receivedIso ? t("rc.receivedPast") : t("rc.receivedEnter")}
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
                    <span className={`text-sm ${dueClass(deadline.daysLeft)}`}>{relative(deadline.daysLeft)}</span>
                  )}
                </span>
                <span className="block text-sm text-muted-foreground">{formatLong(deadline.dateIso, dateLocale)}</span>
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

export default function ResultCard({ result, activeField, onSelectField, deadlineActions }: Props) {
  const x = result.extraction;
  const urgency = URGENCY_STYLE[x.urgency] ?? URGENCY_STYLE.medium;
  const UrgencyIcon = urgency.icon;
  const totalMs = (result.ms.ocr ?? 0) + result.ms.model;
  const { t, relative, dateLocale } = useT();
  const [fromBefore, fromAfter] = splitAt(t("rc.from"), "name");
  const isActive = (kind: FieldRef["kind"], index: number) => activeField?.kind === kind && activeField.index === index;

  return (
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={chipClass("neutral")}>
            {t(`type.${x.letterType}`)}
          </span>
          {x.typeMismatch && (
            <span className={chipClass("warning")}>
              <AlertTriangle className="size-3" aria-hidden />{" "}
              {t("rc.mismatch", { w: x.typeMismatch.word, type: t(`type.${x.typeMismatch.suggested}`) })}
            </span>
          )}
          <span className={chipClass(urgency.tone)}>
            <UrgencyIcon className="size-3.5" aria-hidden />
            {t(`urgency.${x.urgency}`)}
          </span>
          {getConfig().enabledCountries.length > 1 && (
            <span className={chipClass("neutral")}>{t("rc.country", { country: t(`country.${x.country}`) })}</span>
          )}
          <RouteBadge source={result.source} mismatch={result.sourceMismatch} />
          <span className="text-xs text-muted-foreground">{t("rc.readIn", { s: (totalMs / 1000).toFixed(1) })}</span>
        </div>
        {x.countrySuggestion && (
          <Alert>
            <AlertTriangle aria-hidden />
            <AlertDescription>
              {t("rc.countryMismatch", { country: t(`country.${x.country}`), other: t(`country.${x.countrySuggestion}`) })}
            </AlertDescription>
          </Alert>
        )}
      </CardHeader>

      <CardContent className="space-y-6">
        {x.redFlags.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle aria-hidden />
            <AlertDescription>
              <p className="font-medium">{t("rc.flagsTitle")}</p>
              <ul className="list-disc pl-5">
                {x.redFlags.map((f) => (
                  <li key={`${f.kind}-${f.word}`}>{t(`rc.flag.${f.kind}`, { w: f.word, country: t(`country.${x.country}`) })}</li>
                ))}
              </ul>
              <p>
                {t("rc.flagsBody")}
              </p>
            </AlertDescription>
          </Alert>
        )}
        {(x.senderName || x.summaryEn) && (
          <div className="space-y-1.5">
            {x.senderName && (
              <p className="text-sm text-muted-foreground">
                {fromBefore}
                <span className="font-medium text-foreground">{x.senderName}</span>
                {fromAfter}
              </p>
            )}
            {x.summaryEn && <p className="text-lg leading-relaxed text-pretty">{x.summaryEn}</p>}
          </div>
        )}

        <section aria-labelledby="deadlines-heading" className="space-y-2">
          <h2 id="deadlines-heading" className="text-base font-semibold">
            {t("rc.deadlines")}
          </h2>
          {x.noDeadlineFound ? (
            <Alert>
              <Info aria-hidden />
              <AlertDescription>{t("rc.noDeadline")}</AlertDescription>
            </Alert>
          ) : (
            <ul className="space-y-2">
              {x.deadlines.map((d, i) => (
                <FieldRow
                  key={`${d.dateIso}-${i}`}
                  active={isActive("deadline", i)}
                  onSelect={() => onSelectField({ kind: "deadline", index: i })}
                  label={t("rc.deadlineAria", { date: formatDe(d.dateIso), what: d.what })}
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
                        {d.daysLeft !== null && <span className={`text-sm ${dueClass(d.daysLeft)}`}>{relative(d.daysLeft)}</span>}
                      </span>
                      <span className="block text-sm text-muted-foreground">{formatLong(d.dateIso, dateLocale)}</span>
                      {d.what && <span className="mt-1 block text-sm">{d.what}</span>}
                    </span>
                  </span>
                </FieldRow>
              ))}
              {x.receivedPeriods.map((p, i) => (
                <ReceivedRow key={`received-${i}`} period={p} pack={packFor(x.country)} deadlineActions={deadlineActions} />
              ))}
            </ul>
          )}
        </section>

        {x.amounts.length > 0 && (
          <section aria-labelledby="amounts-heading" className="space-y-2">
            <h2 id="amounts-heading" className="text-base font-semibold">
              {t("rc.amounts")}
            </h2>
            <ul className="space-y-2">
              {x.amounts.map((a, i) => (
                <FieldRow
                  key={`${a.value}-${i}`}
                  active={isActive("amount", i)}
                  onSelect={() => onSelectField({ kind: "amount", index: i })}
                  label={t("rc.amountAria", { amount: formatAmount(a.value, a.currency) })}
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
              {t("rc.todo")}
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
                        <AlertTriangle aria-hidden /> {t("rc.ibanMissing")}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
            {/* LL-008: the model only repeats what the letter says; a fake letter gives confident-looking steps. */}
            <p className="text-xs text-muted-foreground">
              {t("rc.genuine")}
            </p>
          </section>
        )}

        {result.truncated && (
          <p className="text-xs text-muted-foreground">{t("rc.truncated")}</p>
        )}
      </CardContent>
    </Card>
  );
}
