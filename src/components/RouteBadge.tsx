import { AlertOctagon, Cloud, Lock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AnalysisResult } from "@/lib/analysis";
import { chipClass } from "@/lib/chip";
import { useT } from "@/hooks/useT";

interface Props {
  /** ALWAYS the SDK's inferenceSource (result.source), never the route the app intended. */
  source: AnalysisResult["source"];
  mismatch?: boolean;
  size?: "sm" | "md";
  /** tooltip text instead of the default letter-reading explanation (e.g. for Explain more) */
  help?: string;
}

const BADGE = {
  on_device: {
    icon: Lock,
    label: "route.device",
    tone: "success",
    help: "route.deviceHelp",
  },
  in_cloud: {
    icon: Cloud,
    label: "route.cloud",
    tone: "info",
    help: "route.cloudHelp",
  },
} as const;

export default function RouteBadge({ source, mismatch = false, size = "md", help }: Props) {
  const { t } = useT();
  const b = mismatch
    ? { icon: AlertOctagon, label: t("route.mismatch"), tone: "danger" as const, help: t("route.mismatchHelp", { source }) }
    : { ...BADGE[source], label: t(BADGE[source].label), help: t(BADGE[source].help) };
  const Icon = b.icon;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={chipClass(b.tone, size, true)}
        >
          <Icon className="size-3.5" aria-hidden />
          {b.label}
        </button>
      </TooltipTrigger>
      <TooltipContent>{mismatch ? b.help : (help ?? b.help)}</TooltipContent>
    </Tooltip>
  );
}
