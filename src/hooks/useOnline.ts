import { useSyncExternalStore } from "react";

// navigator.onLine as React state (D3.6). "false" reliably means offline; "true" only means a network exists,
// so cloud calls still handle their own network errors (toUserError).

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}
