import type { Country } from "@/types";
import { DE } from "./de";
import type { CountryPack } from "./types";

// plan.md step 2: the rule set for each country in COUNTRIES. Pure: no storage, no React.
const PACKS: Record<Country, CountryPack> = { de: DE };

export const packFor = (country: Country): CountryPack => PACKS[country];
