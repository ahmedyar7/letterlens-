import type { Country } from "@/types";
import { getConfig } from "../config";
import type { LetterTypeHints } from "../prompts";
import { AT } from "./at";
import { DE } from "./de";
import { ES } from "./es";
import { FR } from "./fr";
import { IT } from "./it";
import { NL } from "./nl";
import type { CountryPack } from "./types";

// plan.md step 2: the rule set for each country in COUNTRIES. Pure: no storage, no React.
const PACKS: Record<Country, CountryPack> = { de: DE, at: AT, fr: FR, es: ES, it: IT, nl: NL };

export const packFor = (country: Country): CountryPack => PACKS[country];

/** Letter-type keywords for this country. Remote Config's `letter_type_hints` tunes Germany's only (plan.md step 3). */
export const hintsFor = (pack: CountryPack): LetterTypeHints =>
  pack === DE ? getConfig().letterTypeHints : pack.letterTypeHints;
