import type { AnalysisInput } from "./analysis";
import type { UserProfile } from "./redact";

// The user's own name + address, used ONLY for local redaction before anything goes to the cloud.
// Stored in localStorage on this device only (never Firestore). Edited on the Settings page (/settings).
const PROFILE_KEY = "letterlens.profile.v1";

/** The fictional recipient of all SAMPLE letters in public/samples. */
export const SAMPLE_RECIPIENT: UserProfile = {
  fullName: "Ayesha Khan",
  address: "Leopoldstraße 112\n80802 München",
};

export function getProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const { fullName, address } = parsed as Record<string, unknown>;
    const profile: UserProfile = {};
    if (typeof fullName === "string") profile.fullName = fullName;
    if (typeof address === "string") profile.address = address;
    return profile;
  } catch {
    return {};
  }
}

/** false if this browser blocked storage (e.g. some private windows): the caller must say it wasn't saved. */
export function setProfile(p: UserProfile): boolean {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ fullName: p.fullName ?? "", address: p.address ?? "" }));
    return true;
  } catch {
    // storage blocked or full: redaction still works with the remaining rules
    return false;
  }
}

/** True if the profile has a name or an address to redact. */
export const isProfileSet = (p: UserProfile): boolean => Boolean(p.fullName?.trim() || p.address?.trim());

/** Removes the user's details from this browser. */
export function clearProfile(): void {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // storage blocked: nothing stored, nothing to clear
  }
}

export const NAME_MAX = 100;
export const ADDRESS_MAX = 300;

export const cleanName = (s: string) => s.trim().replace(/\s+/g, " ");
export const cleanAddress = (s: string) =>
  s
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("\n");

/** Sample letters are addressed to the fictional SAMPLE_RECIPIENT; everything else uses the user's profile. */
export function profileFor(input: { kind: AnalysisInput["kind"] }): UserProfile {
  return input.kind === "sample" ? SAMPLE_RECIPIENT : getProfile();
}
