import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, Info, Inbox } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

// One look and wording pattern for every inline state (D4.2): what happened + what the user can do next.
// Toasts are only for short-lived confirmations and background errors. Never put error messages from code here
// (they can contain letter text or model output): only fixed sentences.

export type StateVariant = "info" | "warning" | "error" | "empty";

export interface StateAction {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  disabled?: boolean;
}

const STYLE: Record<StateVariant, { icon: LucideIcon; box: string; iconClass: string }> = {
  info: { icon: Info, box: "border bg-card", iconClass: "text-sky-700" },
  warning: { icon: AlertTriangle, box: "border border-amber-200 bg-amber-50", iconClass: "text-amber-700" },
  error: { icon: AlertCircle, box: "border border-red-200 bg-red-50", iconClass: "text-red-700" },
  empty: { icon: Inbox, box: "border border-dashed bg-card", iconClass: "text-muted-foreground" },
};

interface Props {
  variant: StateVariant;
  title: string;
  /** one sentence */
  body?: ReactNode;
  icon?: LucideIcon;
  primary?: StateAction;
  secondary?: StateAction;
  /** extra content under the body (e.g. a progress bar) */
  children?: ReactNode;
}

export default function StateMessage({ variant, title, body, icon, primary, secondary, children }: Props) {
  const s = STYLE[variant];
  const Icon = icon ?? s.icon;
  const urgent = variant === "error";
  return (
    <div role={urgent ? "alert" : "status"} aria-live={urgent ? "assertive" : "polite"} className={`rounded-xl p-4 sm:p-5 ${s.box}`}>
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 size-5 shrink-0 ${s.iconClass}`} aria-hidden />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-medium">{title}</p>
          {body && <p className="max-w-prose text-sm text-foreground/80">{body}</p>}
          {children}
          {(primary || secondary) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {primary && (
                <Button size="sm" onClick={primary.onClick} disabled={primary.disabled}>
                  {primary.icon}
                  {primary.label}
                </Button>
              )}
              {secondary && (
                <Button size="sm" variant="outline" onClick={secondary.onClick} disabled={secondary.disabled}>
                  {secondary.icon}
                  {secondary.label}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
