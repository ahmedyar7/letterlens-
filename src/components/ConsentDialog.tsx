import { useId, useRef, useState } from "react";
import { ChevronDown, Download, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { getNanoStatus, useNano } from "@/hooks/useNano";
import type { AnalysisState, ConsentReason } from "@/lib/analysis";
import { removedSummary } from "@/lib/labels";

type ConsentState = Extract<AnalysisState, { phase: "needs_consent" }>;

interface Props {
  state: ConsentState;
  onApprove: (opts: { rememberForSession: boolean }) => void;
  onCancel: () => void;
  onRetryOnDevice: () => void;
}

const TITLE: Record<ConsentReason, string> = {
  unavailable: "Private mode isn't available on this device",
  downloadable: "Private mode needs a one-time download",
  downloading: "Private mode is still downloading",
  device_error: "The private model ran into a problem",
};

const PLACEHOLDER_SPLIT = /(\[(?:NAME|ADDRESS|IBAN|ID|EMAIL|PHONE)_\d+\])/;

function RedactedText({ text }: { text: string }) {
  return (
    <pre className="max-h-64 overflow-auto rounded-md bg-muted/50 p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap">
      {text.split(PLACEHOLDER_SPLIT).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-sm bg-sky-100 px-0.5 font-mono font-semibold text-sky-900">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </pre>
  );
}

export default function ConsentDialog({ state, onApprove, onCancel, onRetryOnDevice }: Props) {
  const [remember, setRemember] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const checkboxId = useId();
  const nano = useNano();
  const summary = removedSummary(state.counts);

  const downloadingNow = enabling && nano.status === "downloading";

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent
        className="sm:max-w-lg"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          primaryRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{TITLE[state.reason]}</DialogTitle>
          {state.reason === "device_error" && state.deviceError && (
            <p className="text-sm text-muted-foreground">{state.deviceError}</p>
          )}
          <DialogDescription>
            Nothing has been sent yet. To continue now, LetterLens will remove personal details and send the rest to Gemini in
            the cloud.
          </DialogDescription>
        </DialogHeader>

        <p className="flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-950">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {summary ?? "We didn't find personal details to remove. Check the text below before sending."}
        </p>

        <Collapsible defaultOpen={!summary}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="group -ml-2">
              <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
              See exactly what will be sent
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2">
            <RedactedText text={state.redactedText} />
          </CollapsibleContent>
        </Collapsible>

        <div className="flex items-center gap-2">
          <Checkbox id={checkboxId} checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
          <Label htmlFor={checkboxId} className="font-normal">
            Don't ask again until I reload
          </Label>
        </div>

        {downloadingNow && (
          <div className="space-y-1" role="status" aria-live="polite">
            <p className="text-xs text-muted-foreground">Downloading private model… {nano.progress ?? 0}%</p>
            <Progress value={nano.progress ?? 0} aria-label="Private model download" />
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          {state.reason === "downloadable" ? (
            <Button
              variant="link"
              className="px-0"
              disabled={enabling}
              onClick={() => {
                setEnabling(true);
                // Called directly in the click: Chrome needs the user gesture for the download.
                // When the model is ready, re-run Route A on the same text; otherwise stay in this dialog.
                void nano.enable().then(() => {
                  if (getNanoStatus() === "available") onRetryOnDevice();
                  else setEnabling(false);
                });
              }}
            >
              <Download aria-hidden /> Enable private mode instead
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button ref={primaryRef} onClick={() => onApprove({ rememberForSession: remember })} disabled={downloadingNow}>
              Remove details &amp; continue
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
