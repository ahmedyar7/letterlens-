import { useId, useMemo, type ReactNode } from "react";
import { Cloud, Info, Lock, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { removedSummary } from "@/lib/labels";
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

function layerNotes({ route, nanoSpans, profileSet, isSample }: RedactionLayers, truncated: boolean): ReactNode[] {
  const notes: ReactNode[] = [];
  if (route === "A") {
    notes.push(
      nanoSpans > 0
        ? `Includes ${nanoSpans} ${nanoSpans === 1 ? "detail" : "details"} Gemini Nano found on your device.`
        : "Gemini Nano found no extra personal details on your device. Your Settings details and standard patterns were still removed.",
    );
  } else {
    notes.push(
      "Gemini Nano didn't read this letter, so only your Settings details and standard patterns (address block, IBAN, email, phone, tax and reference numbers, names after Frau/Herr or a greeting) were removed. Other names can slip through: check the text.",
    );
  }
  if (!profileSet && !isSample) {
    notes.push(
      <>
        <Link to="/settings" className="font-medium text-foreground underline underline-offset-2">
          Add your name and address in Settings
        </Link>{" "}
        to remove them automatically.
      </>,
    );
  }
  if (truncated) {
    notes.push(
      "Gemini Nano only read the first part of this long letter; details later in the letter were removed by the standard rules only.",
    );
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
  if (!segments) return <>{original}</>;
  return (
    <>
      {segments.map((s, i) =>
        s.removed ? (
          <mark key={i} className={REMOVED_MARK}>
            <span className="sr-only">(removed) </span>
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
  const summary = removedSummary(counts);
  const notes = layerNotes(layers, truncated);

  const deviceLabel = "On your device";
  const sentLabel = "What will be sent";
  const lockIcon = <Lock className="size-3.5" aria-hidden />;
  const cloudIcon = <Cloud className="size-3.5" aria-hidden />;

  return (
    // Container query: two panes when the preview itself is wide enough (dialog or page), tabs when it isn't.
    <div className="@container space-y-3">
      {showSummary && (
        <p className="flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-950">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {summary ?? "We didn't find personal details to remove. Check the text before sending."}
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
          <mark className={REMOVED_MARK}>Highlighted</mark> = removed before sending
        </span>
        <span>
          <mark className={PLACEHOLDER_MARK}>[NAME_1]</mark> = placeholder sent instead
        </span>
      </p>

      {!segments && (
        <p className="text-xs text-muted-foreground">
          Couldn't line up the two texts, so nothing is highlighted on the left. Check “{sentLabel}” directly.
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
