import { Download, Lock, LockOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNano } from "@/hooks/useNano";
import { chipClass } from "@/lib/chip";
import { useT } from "@/hooks/useT";

export default function PrivateModeButton() {
  const { status, progress, enable } = useNano();
  const { t } = useT();

  switch (status) {
    case undefined:
      return <span className="text-xs text-muted-foreground">{t("pm.checking")}</span>;
    case "available":
      return (
        <span className={chipClass("success")}>
          <Lock className="size-3.5" aria-hidden /> {t("pm.on")}
        </span>
      );
    case "downloadable":
      return (
        <Button size="sm" variant="outline" onClick={() => void enable()}>
          <Download aria-hidden /> {t("pm.enable")}
        </Button>
      );
    case "downloading":
      return (
        <div className="w-48 space-y-1" role="status" aria-live="polite">
          {/* The % is aria-hidden: a live region would read out every tick. The progress bar still exposes it. */}
          <p className="text-xs text-muted-foreground">
            {t("pm.downloading")} <span aria-hidden>{progress ?? 0}%</span>
          </p>
          <Progress value={progress ?? 0} aria-label={t("pm.downloadAria")} />
        </div>
      );
    case "unavailable":
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <LockOpen className="size-3.5" aria-hidden /> {t("pm.unavailable")}
            </button>
          </TooltipTrigger>
          <TooltipContent>{t("pm.unavailableHelp")}</TooltipContent>
        </Tooltip>
      );
  }
}
