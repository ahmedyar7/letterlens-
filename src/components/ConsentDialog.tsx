import { useId, useRef, useState } from "react";
import { ChevronDown, Download, ShieldCheck, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import ProfilePrompt from "@/components/ProfilePrompt";
import RedactionPreview from "@/components/RedactionPreview";
import { getNanoStatus, useNano } from "@/hooks/useNano";
import { CLOUD_HINT, useCloud } from "@/hooks/useCloud";
import type { AnalysisState, ConsentReason } from "@/lib/analysis";
import { removedSummary } from "@/lib/labels";
import { getProfile, isProfileSet } from "@/lib/profile";

type ConsentState = Extract<AnalysisState, { phase: "needs_consent" }>;

interface Props {
  state: ConsentState;
  onApprove: (opts: { rememberForSession: boolean }) => void;
  onCancel: () => void;
  onRetryOnDevice: () => void;
  /** the user saved their details from the dialog: redact again (LL-001) */
  onProfileSaved: () => void;
}

const TITLE: Record<ConsentReason, string> = {
  unavailable: "Private mode isn't available on this device",
  downloadable: "Private mode needs a one-time download",
  downloading: "Private mode is still downloading",
  device_error: "The private model ran into a problem",
};

export default function ConsentDialog({ state, onApprove, onCancel, onRetryOnDevice, onProfileSaved }: Props) {
  const [remember, setRemember] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const checkboxId = useId();
  const nano = useNano();
  const cloud = useCloud();
  const summary = removedSummary(state.counts);
  const isSample = state.inputKind === "sample";
  const [profileSet, setProfileSet] = useState(() => isProfileSet(getProfile()));
  // LL-001: open by default when nothing was found OR when Settings is empty: pattern rules alone can miss a name,
  // so the user must see the text before sending.
  const [showPreview, setShowPreview] = useState(!summary || (!profileSet && !isSample));

  const downloadingNow = enabling && nano.status === "downloading";

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent
        // Wider while the side-by-side preview is open.
        className={`max-h-[90svh] overflow-y-auto ${showPreview ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          // A disabled button can't take focus, so offline / stalled starts on Cancel.
          (cloud === "ready" ? primaryRef : cancelRef).current?.focus();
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

        {!profileSet && !isSample && (
          <ProfilePrompt
            onSaved={() => {
              setProfileSet(true);
              onProfileSaved();
            }}
          />
        )}

        <Collapsible open={showPreview} onOpenChange={setShowPreview}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="group -ml-2">
              <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
              See exactly what will be sent
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2">
            {/* Texts and counts only: the redaction map stays in useLetterAnalysis' ref. */}
            <RedactionPreview
              original={state.text}
              redacted={state.redactedText}
              counts={state.counts}
              layers={{ route: "B", nanoSpans: 0, profileSet, isSample }}
              showSummary={false}
            />
          </CollapsibleContent>
        </Collapsible>

        {/* LL-004: never offered for a Route A failure or while Settings is empty (sessionConsent.ts). */}
        {state.reason !== "device_error" && profileSet && (
          <div className="flex items-center gap-2">
            <Checkbox id={checkboxId} checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
            <Label htmlFor={checkboxId} className="font-normal">
              Don't ask again until I reload or change my Settings
            </Label>
          </div>
        )}

        {cloud !== "ready" && (
          <p role="status" className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            {cloud === "offline"
              ? "You're offline. Cloud mode needs internet. Nothing will be sent."
              : "Reload the page to use cloud mode (it was opened offline). Nothing will be sent."}
          </p>
        )}

        {downloadingNow && (
          <div className="space-y-1" role="status" aria-live="polite">
            <p className="text-xs text-muted-foreground">
              Downloading private model… <span aria-hidden>{nano.progress ?? 0}%</span>
            </p>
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
            <Button ref={cancelRef} variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              ref={primaryRef}
              onClick={() => onApprove({ rememberForSession: remember })}
              disabled={downloadingNow || cloud !== "ready"}
            >
              {cloud === "ready" ? (
                <>Remove details &amp; continue</>
              ) : (
                <>
                  <WifiOff aria-hidden /> {CLOUD_HINT[cloud]}
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
