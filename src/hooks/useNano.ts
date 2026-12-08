import { getUiLang, translate } from "@/lib/i18n";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { enablePrivateMode, nanoStatus, type NanoStatus } from "@/lib/nano";

// One shared Nano state for the header button and the consent dialog (a tiny external store).

interface NanoState {
  /** undefined while the first check runs */
  status: NanoStatus | undefined;
  /** 0–100 while downloading */
  progress: number | null;
}

let snapshot: NanoState = { status: undefined, progress: null };
const listeners = new Set<() => void>();
let enabling: Promise<void> | null = null;

function update(patch: Partial<NanoState>) {
  snapshot = { ...snapshot, ...patch };
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Current status outside React (e.g. right after enable() resolves). */
export const getNanoStatus = () => snapshot.status;

export async function refreshNano(): Promise<void> {
  if (enabling) return; // the download flow owns the state until it finishes
  const status = await nanoStatus();
  if (enabling) return; // a download started while Chrome answered: this answer is stale
  update({ status, progress: status === "downloading" ? snapshot.progress : null });
}

/**
 * Starts the one-time model download. MUST be called directly from a click handler: Chrome requires a user
 * gesture, and enablePrivateMode() → initializeDeviceModel() is called synchronously before the first await.
 */
function enableNano(): Promise<void> {
  enabling ??= (async () => {
    update({ status: "downloading", progress: 0 });
    try {
      await enablePrivateMode((pct) => update({ progress: pct }));
      enabling = null;
      await refreshNano();
      if (snapshot.status === "available") toast.success(translate(getUiLang(), "nano.ready"));
    } catch {
      enabling = null;
      await refreshNano();
      toast.error(translate(getUiLang(), "nano.downloadFailed"));
    }
  })();
  return enabling;
}

export function useNano() {
  const state = useSyncExternalStore(subscribe, () => snapshot);

  useEffect(() => {
    void refreshNano();
    const onFocus = () => void refreshNano();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshNano();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return { status: state.status, progress: state.progress, enable: enableNano, refresh: refreshNano };
}
