import { useSyncExternalStore } from "react";
import { useOnline } from "@/hooks/useOnline";
import { isAppCheckStalled, subscribeAppCheckStalled } from "@/lib/firebase";

/**
 * Can cloud features (Route B, Explain more, saving deadlines, sign-in) run right now? (D3.6)
 *  - "offline": no network.
 *  - "reload":  back online, but App Check couldn't start in this page load (it was opened offline), so every cloud
 *               request would hang until the page is reloaded. See firebase.ts.
 *  - "ready":   go ahead (each call still handles its own errors).
 */
export type CloudStatus = "ready" | "offline" | "reload";

export function useCloud(): CloudStatus {
  const online = useOnline();
  const stalled = useSyncExternalStore(subscribeAppCheckStalled, isAppCheckStalled, () => false);
  if (!online) return "offline";
  return stalled ? "reload" : "ready";
}

/** Short hint for a disabled cloud button (P-21: translated, keys "cloud.offline" / "cloud.reload" in i18n.ts). */
export const cloudHintKey = (status: Exclude<CloudStatus, "ready">) => `cloud.${status}` as const;
