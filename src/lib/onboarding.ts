// First-run welcome flag (D4.1). One boolean in this browser's localStorage; no letter data.
// If storage is blocked or fails, the welcome card simply shows again; nothing crashes.

const ONBOARDED_KEY = "letterlens.onboarded.v1";

export function hasOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) === "1";
  } catch {
    return false;
  }
}

export function setOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, "1");
  } catch {
    // storage blocked: the card shows again next time
  }
}

export function resetOnboarding(): void {
  try {
    localStorage.removeItem(ONBOARDED_KEY);
  } catch {
    // nothing to reset
  }
}
