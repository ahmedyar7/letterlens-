import { useId, useMemo, type ReactNode } from "react";
import { Cloud, Info, Lock, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { removedSummary } from "@/lib/labels";
import { useT } from "@/hooks/useT";
import { plural, translate, type UiLang } from "@/lib/i18n";
import { splitPlaceholders, type PiiKind } from "@/lib/redact";
import { alignRedaction, type RedactionSegment } from "@/lib/redactionView";

// Side-by-side redaction preview (D3.2): the letter as it is on this device, and exactly what would be sent.
// Receives only the two texts and the counts. The redaction map never comes here (CLAUDE.md rule 5).

export interface RedactionLayers {
  /** A = Gemini Nano read the letter (layer 2 spans available); B = it didn't */
  route: "A" | "B";
  /** layer-2 spans from Gemini Nano that were applied */
  nanoSpans: number;
  /** the user has a name or address in Settings */
  profileSet: boolean;
  /** sample letters use the fictional recipient, not the Settings profile */
  isSample: boolean;
}

export interface RedactionPreviewProps {
  original: string;
  redacted: string;
  counts: Record<PiiKind, number>;
  layers: RedactionLayers;
  /** Route A only read the first part of a long letter */
  truncated?: boolean;
  /** hide the "Removed: …" line when the surrounding dialog already shows it */
  showSummary?: boolean;
}

const REMOVED_MARK =
  "rounded-sm bg-amber-100 text-amber-950 underline decoration-amber-700 decoration-dashed underline-offset-2";
const PLACEHOLDER_MARK = "rounded-sm bg-sky-100 px-0.5 font-mono font-semibold text-sky-900";

function layerNotes({ route, nanoSpans, profileSet, isSample }: RedactionLayers, truncated: boolean, lang: UiLang): ReactNode[] {
  const t = (key: Parameters<typeof translate>[1]) => translate(lang, key);
  const notes: ReactNode[] = [];
  if (route === "A") notes.push(nanoSpans > 0 ? plural(lang, "rp.nano", nanoSpans) : t("rp.nanoNone"));
  else notes.push(t("rp.routeB"));
  if (!profileSet && !isSample) {
    notes.push(
      <>
        <Link to="/settings" className="font-medium text-foreground underline underline-offset-2">
          {t("rp.addSettings")}
        </Link>{" "}
        {t("rp.addSettingsAfter")}
      </>,
    );
  }
  if (truncated) {
    notes.push(t("rp.truncated"));
  }
  return notes;
}

/** Scrollable, keyboard-focusable text box for one side of the preview. */
function TextBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="max-h-72 overflow-auto rounded-md border bg-muted/40 p-3 font-sans text-sm leading-relaxed break-words whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </div>
  );
}

function OriginalText({ original, segments }: { original: string; segments: RedactionSegment[] | null }) {
  const removedSr = useT().t("rp.removedSr");
  if (!segments) return <>{original}</>;
  return (
    <>
      {segments.map((s, i) =>
        s.removed ? (
          <mark key={i} className={REMOVED_MARK}>
            <span className="sr-only">{removedSr} </span>
            {s.text}
          </mark>
        ) : (
          s.text
        ),
      )}
    </>
  );
}

function SentText({ redacted }: { redacted: string }) {
  return (
    <>
      {splitPlaceholders(redacted).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className={PLACEHOLDER_MARK}>
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

function PaneHeading({ id, icon, children }: { id: string; icon: ReactNode; children: ReactNode }) {
  return (
    <h4 id={id} className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
      {icon}
      {children}
    </h4>
  );
}

export default function RedactionPreview({
  original,
  redacted,
  counts,
  layers,
  truncated = false,
  showSummary = true,
}: RedactionPreviewProps) {
  const ids = useId();
  const segments = useMemo(() => alignRedaction(original, redacted), [original, redacted]);
  const { t, lang } = useT();
  const summary = removedSummary(counts, lang);
  const notes = layerNotes(layers, truncated, lang);

  const deviceLabel = t("rp.device");
  const sentLabel = t("rp.sent");
  const lockIcon = <Lock className="size-3.5" aria-hidden />;
  const cloudIcon = <Cloud className="size-3.5" aria-hidden />;

  return (
    // Container query: two panes when the preview itself is wide enough (dialog or page), tabs when it isn't.
    <div className="@container space-y-3">
      {showSummary && (
        <p className="flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-950">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {summary ?? t("rp.nothingFound")}
        </p>
      )}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {notes.map((note, i) => (
          <li key={i} className="flex items-start gap-1.5">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{note}</span>
          </li>
        ))}
      </ul>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>
          <mark className={REMOVED_MARK}>{t("rp.highlighted")}</mark> {t("rp.removedLegend")}
        </span>
        <span>
          <mark className={PLACEHOLDER_MARK}>[NAME_1]</mark> {t("rp.placeholderLegend")}
        </span>
      </p>

      {!segments && (
        <p className="text-xs text-muted-foreground">
          {t("rp.noAlign", { label: sentLabel })}
        </p>
      )}

      {/* Wide: side by side */}
      <div className="hidden gap-3 @xl:grid @xl:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <PaneHeading id={`${ids}-device`} icon={lockIcon}>
            {deviceLabel}
          </PaneHeading>
          <TextBox label={deviceLabel}>
            <OriginalText original={original} segments={segments} />
          </TextBox>
        </div>
        <div className="min-w-0 space-y-1.5">
          <PaneHeading id={`${ids}-sent`} icon={cloudIcon}>
            {sentLabel}
          </PaneHeading>
          <TextBox label={sentLabel}>
            <SentText redacted={redacted} />
          </TextBox>
        </div>
      </div>

      {/* Narrow: tabs, "What will be sent" first */}
      <Tabs defaultValue="sent" className="@xl:hidden">
        <TabsList className="w-full">
          <TabsTrigger value="device">
            {lockIcon}
            {deviceLabel}
          </TabsTrigger>
          <TabsTrigger value="sent">
            {cloudIcon}
            {sentLabel}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="device">
          <TextBox label={deviceLabel}>
            <OriginalText original={original} segments={segments} />
          </TextBox>
        </TabsContent>
        <TabsContent value="sent">
          <TextBox label={sentLabel}>
            <SentText redacted={redacted} />
          </TextBox>
        </TabsContent>
      </Tabs>
    </div>
  );
}
