import { RefreshCw, WifiOff } from "lucide-react";
import { cloudHintKey, type CloudStatus } from "@/hooks/useCloud";
import { useT } from "@/hooks/useT";

/** Small hint next to a cloud button that is disabled while offline or until a reload (D3.6). */
export default function NeedsInternet({ status = "offline", text }: { status?: Exclude<CloudStatus, "ready">; text?: string }) {
  const Icon = status === "reload" ? RefreshCw : WifiOff;
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {text ?? t(cloudHintKey(status))}
    </span>
  );
}
