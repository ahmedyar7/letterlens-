// Pure module: is a line or a sender name clearly an organisation (company, authority, insurer, university …)?
// Used by redact.ts (an organisation's address block is not personal data) and by the sender-name rule (LL-007:
// a private person's name is never stored or sent to Google Calendar). When unsure, it answers false, so callers
// fall back to the safe choice (redact / don't store).

// Legal forms and well-known names, as whole words.
const ORG_WORD_RE =
  /(?<![\p{L}\p{N}])(?:GmbH|gGmbH|mbH|AG|KG|OHG|UG|SE|eG|e\.\s?V\.|AOK|BARMER|DAK|IKK|TK|ARD|ZDF|Rundfunk|Jobcenter|Stadt|Gemeinde|Landkreis|Kreis|Bezirk|Freistaat|Land|Bundes\p{L}*|Landes\p{L}*)(?![\p{L}\p{N}])/u;

// Compound nouns that END in an organisation word: "Finanzamt", "Ausländerbehörde", "Stadtwerke", "Musterkasse".
const ORG_SUFFIX_RE = new RegExp(
  String.raw`\p{L}*(?:amt|ämter|behörde|verwaltung|werke?|kasse|versicherung|service|bank|sparkasse|zentrum|center|` +
    String.raw`universität|hochschule|schule|gericht|polizei|rathaus|ministerium|agentur|institut|studierendenwerk|` +
    String.raw`studentenwerk|beitragsservice|deutschlandradio|telekom|genossenschaft|immobilien|verband|verein|` +
    String.raw`stiftung|kanzlei|inkasso|gesellschaft|büro|kammer|anstalt|dienst|klinik|klinikum|krankenhaus)(?![\p{L}\p{N}])`,
  "iu",
);

export function looksLikeOrganisation(name: string): boolean {
  const s = name.trim();
  if (!s) return false;
  return ORG_WORD_RE.test(s) || ORG_SUFFIX_RE.test(s);
}
