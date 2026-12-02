import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import RedactionPreview from "@/components/RedactionPreview";
import type { AutoSent } from "@/hooks/useLetterAnalysis";
import { getProfile, isProfileSet } from "@/lib/profile";

// LL-004: when "don't ask again" skipped the consent dialog, say so (non-blocking) and let the user see exactly what
// was sent. Texts and counts only: the redaction map stays in useLetterAnalysis.

export default function AutoSentNotice({ sent }: { sent: AutoSent | null }) {
  const [viewing, setViewing] = useState<AutoSent | null>(null);

  useEffect(() => {
    if (!sent) return;
    toast("Sent to cloud", {
      id: `auto-sent-${sent.runId}`,
      description: "You chose not to be asked again in this session. Personal details were removed first.",
      action: { label: "View what was sent", onClick: () => setViewing(sent) },
    });
  }, [sent]);

  if (!viewing) return null;
  return (
    <Dialog open onOpenChange={(open) => !open && setViewing(null)}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>What was sent to the cloud</DialogTitle>
          <DialogDescription>The letter on this device, next to the redacted text that was sent.</DialogDescription>
        </DialogHeader>
        <RedactionPreview
          original={viewing.text}
          redacted={viewing.redactedText}
          counts={viewing.counts}
          layers={{ route: "B", nanoSpans: 0, profileSet: isProfileSet(getProfile()), isSample: viewing.inputKind === "sample" }}
        />
      </DialogContent>
    </Dialog>
  );
}
