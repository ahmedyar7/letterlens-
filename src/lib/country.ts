import { COUNTRIES, type Country } from "@/types";
import { getConfig } from "./config";

// plan.md step 2: which country the user's letters come from. One setting in this browser's localStorage, like the
// interface language (i18n.ts). Read once when a letter is read, so one letter always uses one rule set.

const STORAGE_KEY = "letterlens.country";
const listeners = new Set<() => void>();

const isCountry = (v: unknown): v is Country => COUNTRIES.includes(v as Country);

function readStored(): Country {
  try {
    const v = localStorage.getItem(STORAGE_KEY); // throws in Node tests: caught, Germany
    return isCountry(v) ? v : "de";
  } catch {
    return "de";
  }
}

let current: Country = readStored();

/** Countries shown with "(beta)" until Dev Lab results and a native-speaker review are in (plan.md step 6). */
export const BETA_COUNTRIES: ReadonlySet<Country> = new Set(["at", "fr", "es", "it", "nl"]);

/** The chosen country, or Germany if Remote Config has switched it off (plan.md step 6). Read at call time. */
export const getCountry = (): Country => (getConfig().enabledCountries.includes(current) ? current : "de");

export function setCountry(country: Country): void {
  if (country === current) return;
  current = country;
  try {
    localStorage.setItem(STORAGE_KEY, country);
  } catch {
    // private mode: the choice lasts for this page only
  }
  for (const l of listeners) l();
}

export function subscribeCountry(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
