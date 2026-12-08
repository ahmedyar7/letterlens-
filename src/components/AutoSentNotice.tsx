import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import RedactionPreview from "@/components/RedactionPreview";
import type { AutoSent } from "@/hooks/useLetterAnalysis";
import { useT } from "@/hooks/useT";
import { getUiLang, translate } from "@/lib/i18n";
import { getProfile, isProfileSet } from "@/lib/profile";

// LL-004: when "don't ask again" skipped the consent dialog, say so (non-blocking) and let the user see exactly what
// was sent. Texts and counts only: the redaction map stays in useLetterAnalysis.

export default function AutoSentNotice({ sent }: { sent: AutoSent | null }) {
  const [viewing, setViewing] = useState<AutoSent | null>(null);
  const { t } = useT();

  useEffect(() => {
    if (!sent) return;
    const lang = getUiLang(); // read once: a language switch shouldn't show the toast again
    toast(translate(lang, "as.title"), {
      id: `auto-sent-${sent.runId}`,
      description: translate(lang, "as.body"),
      action: { label: translate(lang, "as.view"), onClick: () => setViewing(sent) },
    });
  }, [sent]);

  if (!viewing) return null;
  return (
    <Dialog open onOpenChange={(open) => !open && setViewing(null)}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("as.dialogTitle")}</DialogTitle>
          <DialogDescription>{t("as.dialogDesc")}</DialogDescription>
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
