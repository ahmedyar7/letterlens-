// Pure module: is a line or a sender name clearly an organisation (company, authority, insurer, university …)?
// Used by redact.ts (an organisation's address block is not personal data) and by the sender-name rule (LL-007:
// a private person's name is never stored or sent to Google Calendar). When unsure, it answers false, so callers
// fall back to the safe choice (redact / don't store).

import { DE } from "./countries/de";
import type { CountryPack } from "./countries/types";

/** The word lists come from the country pack (default: Germany). */
export function looksLikeOrganisation(name: string, pack: CountryPack = DE): boolean {
  const s = name.trim();
  if (!s) return false;
  return pack.orgWordRe.test(s) || pack.orgSuffixRe.test(s);
}
