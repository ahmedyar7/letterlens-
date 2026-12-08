import { useRef } from "react";
import { Send, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import RedactionPreview, { type RedactionPreviewProps } from "@/components/RedactionPreview";
import { useT } from "@/hooks/useT";

// Approval dialog for NEW cloud requests (Explain more, D3.3). Every request needs its own approval, so there
// is deliberately NO "don't ask again" option here (Day 3 Part A, finding 3). The extraction consent dialog
// (ConsentDialog) keeps its own session option; this dialog never reads it.

interface Props {
  open: boolean;
  title: string;
  /** shown after "Nothing has been sent yet." */
  description?: string;
  preview: RedactionPreviewProps;
  approveLabel?: string;
  onApprove: () => void;
  onCancel: () => void;
  /** disables sending while the browser is offline (or cloud features need a reload) */
  offline?: boolean;
  /** shown while `offline` is true */
  offlineMessage?: string;
}

export default function RedactionPreviewDialog({
  open,
  title,
  description,
  preview,
  approveLabel,
  onApprove,
  onCancel,
  offline = false,
  offlineMessage,
}: Props) {
  const { t } = useT();
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    // Escape, overlay click and the close button all report open=false → Cancel. Radix traps focus while open.
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        className="max-h-[90svh] overflow-y-auto sm:max-w-3xl"
        onOpenAutoFocus={(e) => {
          // Start on Cancel: pressing Enter right away must never send anything.
          e.preventDefault();
          cancelRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t("rpd.nothingSent")}
            {description ? ` ${description}` : ""}
          </DialogDescription>
        </DialogHeader>

        <RedactionPreview {...preview} />

        {offline && (
          <p role="status" className="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            {offlineMessage ?? t("rpd.offline")}
          </p>
        )}

        <DialogFooter className="gap-2">
          <Button ref={cancelRef} variant="outline" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button onClick={onApprove} disabled={offline}>
            <Send aria-hidden /> {approveLabel ?? t("rpd.approve")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
