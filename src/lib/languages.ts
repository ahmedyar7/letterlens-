// Explain more languages (D3.3). Pure module. Labels and text direction stay in code; Remote Config may only
// choose WHICH of these are offered (explain_languages, filtered to this allow-list in config.ts).

export const EXPLAIN_LANGUAGES = [
  { code: "ur", label: "اردو · Urdu", name: "Urdu", dir: "rtl" },
  { code: "ar", label: "العربية · Arabic", name: "Arabic", dir: "rtl" },
  { code: "tr", label: "Türkçe · Turkish", name: "Turkish", dir: "ltr" },
  { code: "en", label: "English", name: "English", dir: "ltr" },
] as const;

export type ExplainLanguage = (typeof EXPLAIN_LANGUAGES)[number];
export type ExplainLang = ExplainLanguage["code"];

export const LANGUAGE_BY_CODE = Object.fromEntries(EXPLAIN_LANGUAGES.map((l) => [l.code, l])) as Record<
  ExplainLang,
  ExplainLanguage
>;

export const isExplainLang = (code: unknown): code is ExplainLang =>
  typeof code === "string" && Object.hasOwn(LANGUAGE_BY_CODE, code);
