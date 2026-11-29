import { AlertOctagon, Cloud, Lock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AnalysisResult } from "@/lib/analysis";
import { chipClass } from "@/lib/chip";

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
    label: "On-device",
    tone: "success",
    help: "Gemini Nano read this letter on your device. Nothing was sent.",
  },
  in_cloud: {
    icon: Cloud,
    label: "Cloud · details removed",
    tone: "info",
    help: "Your device couldn't run the private model, so personal details were removed and the rest was sent to Gemini in the cloud, with your approval.",
  },
} as const;

export default function RouteBadge({ source, mismatch = false, size = "md", help }: Props) {
  const b = mismatch
    ? {
        icon: AlertOctagon,
        label: "Route mismatch — please report",
        tone: "danger" as const,
        help: `The app expected a different route than the one the SDK reported (${source}). Please report this.`,
      }
    : BADGE[source];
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
