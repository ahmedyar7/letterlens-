import type { ConsentReason } from "./analysis";
import { isProfileSet } from "./profile";
import type { UserProfile } from "./redact";

// "Don't ask again for this session" (LL-004). Memory only; resets on reload. Redaction always still runs.
// The approval is tied to the Settings profile it was given with:
//  - never granted while the profile is empty (pattern rules alone can miss a name: the user must see the text),
//  - dropped as soon as the profile changes (cleared or edited),
//  - never used for a Route A failure ("device_error"): the user expected that letter to stay on the device.

let grantedFor: string | null = null;

const fingerprint = (p: UserProfile) => JSON.stringify([p.fullName?.trim() ?? "", p.address?.trim() ?? ""]);

/** Remembers the approval for this page load. Ignored when the profile is empty. */
export function grantSessionConsent(profile: UserProfile): void {
  grantedFor = isProfileSet(profile) ? fingerprint(profile) : null;
}

/** true if the consent dialog may be skipped for this letter. Resets the approval if the profile changed. */
export function canSkipConsent(reason: ConsentReason, profile: UserProfile): boolean {
  if (grantedFor === null) return false;
  if (!isProfileSet(profile) || fingerprint(profile) !== grantedFor) {
    grantedFor = null;
    return false;
  }
  return reason !== "device_error";
}

/** Tests only. */
export function resetSessionConsent(): void {
  grantedFor = null;
}
