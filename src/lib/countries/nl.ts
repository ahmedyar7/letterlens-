import type { CountryPack } from "./types";

// Netherlands: Dutch-language rules, same groups and flags as the German rules in de.ts (see fr.ts), so dates.ts,
// redact.ts, orgs.ts and validate.ts work unchanged. Street names are one word like German ("Kalverstraat 12");
// surnames can start with a lower-case particle ("van der Berg").

/** "Gemeente" and "GEMEENTE": letterheads are often in capitals; plain words stay case-sensitive. */
const asWrittenOrCaps = (words: string[]) => words.flatMap((w) => [w, w.toUpperCase()]).join("|");

const monthNames =
  "januari|jan\\.?|februari|feb\\.?|maart|mrt\\.?|april|apr\\.?|mei|juni|jun\\.?|juli|jul\\.?|augustus|aug\\.?|" +
  "september|sept?\\.?|oktober|okt\\.?|november|nov\\.?|december|dec\\.?";

// "15-01-2027", "15/01/2027", "15.01.2027", "15-1-27". Not inside longer digit runs (IBANs, reference numbers).
const numericDateRe = /(?<!\d)(?<!\d[./-])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)(?![./-]\d)/g;
// "15 januari 2027", "3 dec. 2026"
const writtenDateRe = new RegExp(String.raw`(?<![\p{L}\p{N}])(\d{1,2})\s*(${monthNames})(?![\p{L}])\s*(\d{4})(?!\d)`, "giu");
const datePattern =
  String.raw`(?:\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?!\d)(?![./-]\d)` +
  String.raw`|\d{1,2}\s*(?:${monthNames})(?![\p{L}])\s*\d{4}(?!\d))`;

const numberWords: Record<string, number> = {
  een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, veertien: 14,
  vijftien: 15, twintig: 20, dertig: 30, zestig: 60,
};
// "binnen 14 dagen na dagtekening van deze brief", "binnen zes weken na de datum van deze brief",
// "binnen 5 werkdagen na ontvangst". "ontvangst" / "datum van ontvangst" is the receipt.
const periodRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:((?:uiterlijk[ \t]+)?binnen|in)[ \t]+)?` +
    String.raw`([\dlI|O]{1,3}|${Object.keys(numberWords).join("|")})[ \t]+` +
    String.raw`(werkdagen|werkdag|kalenderdagen|dagen|dag|weken|week|maanden|maand)(?![\p{L}])` +
    // the anchor, up to 60 characters later in the same sentence
    String.raw`(?:[^.]{0,60}?(?<![\p{L}])(?:na|vanaf|gerekend[ \t]+vanaf|te[ \t]+rekenen[ \t]+vanaf)\s+(?:(?:de|het)\s+)?` +
    String.raw`(datum[ \t]+van[ \t]+ontvangst|ontvangst|dagtekening|verzenddatum|verzending|datum|deze[ \t]+brief|brief))?`,
  "giu",
);
// "Amsterdam, 3 december 2026", "Datum: 3 december 2026", "Den Haag, 03-12-2026".
const letterDateLineRe = new RegExp(
  String.raw`^[ \t]*(?:Datum[ \t]*:?[ \t]*|[\p{L}'][\p{L} .()'’-]*,[ \t]*)?(?:${datePattern})[ \t]*$`,
  "iu",
);

const streetSuffixes = "straat|laan|weg|gracht|plein|kade|singel|dijk|steeg|dreef|plantsoen|hof|markt|wal|haven";
// lower-case parts of a surname: "van der Berg", "de Vries", "ter Horst"
const particle = String.raw`(?:van|de|der|den|het|ter|ten|te|op|in)`;
const name = String.raw`\p{Lu}[\p{L}'’.-]*(?:(?:[ \t]+${particle})*[ \t]+\p{Lu}[\p{L}'’-]*){0,3}`;
const orgWords = asWrittenOrCaps([
  "BV", "B\\.V\\.", "NV", "N\\.V\\.", "VOF", "V\\.O\\.F\\.", "Stichting", "Gemeente", "Belastingdienst", "Toeslagen",
  "IND", "DUO", "UWV", "CJIB", "SVB", "CAK", "Rijksoverheid", "Ministerie", "Provincie", "Waterschap", "Politie",
  "Rechtbank", "Universiteit", "Hogeschool", "Zorgverzekeraar", "Bank", "ING", "Rabobank", "ABN AMRO", "Vattenfall",
  "Eneco", "Essent", "PostNL", "Afdeling", "Team", "Klantenservice", "Studentenservice", "Woningcorporatie",
]);

export const NL: CountryPack = {
  code: "nl",
  ocrLang: "nld",
  nanoInputLang: "nl",
  languageName: "Dutch",
  countryName: "the Netherlands",
  numericDateRe,
  monthNames,
  months: [
    [/^jan/, 1], [/^feb/, 2], [/^m(?:aa|r|ar)/, 3], [/^apr/, 4], [/^mei/, 5], [/^jun/, 6], [/^jul/, 7], [/^aug/, 8],
    [/^sep/, 9], [/^okt/, 10], [/^nov/, 11], [/^dec/, 12],
  ],
  writtenDateRe,
  datePattern,
  numberWords,
  periodRe,
  workingDayUnitRe: /^werkdag/i,
  // "werkdagen" are Monday–Friday
  saturdayWorkdayRe: /(?!)/,
  // national days off: Nieuwjaarsdag, Koningsdag, Kerstmis; Tweede Paasdag, Hemelvaartsdag, Tweede Pinksterdag.
  // Left out on purpose: Goede Vrijdag and Bevrijdingsdag (not a general day off), so a date is never late.
  holidays: { fixed: ["01-01", "04-27", "12-25", "12-26"], easter: [1, 39, 50] },
  weekUnitRe: /^wee?k/i,
  monthUnitRe: /^maand/i,
  // "na dagtekening" / "na de datum van deze brief" / "na verzending" count from the letter; "ontvangst" doesn't.
  letterDateAnchorRe: /^(?:dagtekening|verzend|datum(?![ \t]+van[ \t]+ontvangst)|deze|brief)/i,
  letterDateLineRe,

  // "020 123 4567", "06-12345678", "+31 6 12345678", "+31 (0)20 123 4567". 10 digits with the leading 0.
  phoneRe: /(?:\+31[ \t.-]?(?:\(0\)[ \t.-]?)?|(?<![\d.,])0)[1-9](?:[ \t.-]?\d){8}(?!\d)/g,
  dobRe: new RegExp(String.raw`(?<![\p{L}\p{N}])(geboortedatum|geboren[ \t]+op)(\s*:?\s*)(${datePattern})`, "giu"),
  maidenNameRe: /(?<![\p{L}\p{N}])([Gg]eb\.)([ \t]+)(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?![\p{L}\p{N}])/gu,
  // "Geachte mevrouw Khan", "de heer J. van der Berg", "Mevr. A. Khan". Not "Geachte heer/mevrouw".
  salutationRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(mevrouw|Mevrouw|meneer|Meneer|de heer|De heer|heer|Dhr\.|dhr\.|Mevr\.|mevr\.|Mw\.|mw\.)` +
      String.raw`(\s+(?:(?:dr|mr|ir|drs|prof|ing)\.\s+)*)` +
      String.raw`(?!(?:Directeur|Burgemeester|Voorzitter|Minister|Rector)(?![\p{L}]))` +
      String.raw`(${name})(?![\p{L}\p{N}])`,
    "gu",
  ),
  // "Ons kenmerk: …", "Uw kenmerk", "Klantnummer", "BSN …", "V-nummer", "Dossiernr.", "Zaaknummer".
  idLabelRe: /(?<![\p{L}\p{N}])(?:\p{L}*-?(?:nummer|kenmerk)|[\p{L}.-]*nr\.?|BSN|relatie|dossier)(?![\p{L}\p{N}])/giu,
  dateInValueRe: new RegExp(String.raw`(?:^|[ \t])(?:${datePattern})`, "u"),
  // BSN (citizen service number) "123456782" / "1234.56.782"; 9 digits, never part of a longer number.
  taxNumberRe: /(?<![\p{L}\p{N}.,])\d{4}[ .]?\d{2}[ .]?\d{3}(?![\p{L}\p{N}]|[.,]\d)/gu,
  // "1012 AB Amsterdam", "1012AB AMSTERDAM", "2511 BT 's-Gravenhage". Postcodes never use the letter pairs SA/SD/SS.
  postcodeLineRe:
    /^[ \t]*(?:NL-)?[1-9]\d{3}[ \t]?(?!SA|SD|SS)[A-Z]{2}[ \t]+(?:'s[ -])?(?!(?:Euro|EUR)\b)\p{Lu}[\p{L}.' ()-]*?[ \t]*$/u,
  contactLineRe: /@|\b(?:Tel|Telefoon|Telefoonnummer|Fax|Mail|E-mail|Email|www|Internet)\b/iu,
  addressWordLineRe: /^[ \t]*(?:Aan|Mevrouw|Meneer|De heer|Dhr\.|Mevr\.|Mw\.|T\.a\.v\.?|Ter attentie van|De bewoner\(s\)?)[ \t]*:?[ \t]*$/iu,
  linePrefixRe: /^([ \t]*(?:(?:Mevrouw|Meneer|De heer|Dhr\.|Mevr\.|Mw\.|Aan|T\.a\.v\.?|c\/o)[ \t]+)?)(.*?)([ \t,.]*)$/u,
  // "T.a.v. mevrouw A. Khan", "Aan: A. Khan". Not "Aan de bewoner" (lower case).
  anNameLineRe: new RegExp(
    String.raw`^([ \t]*(?:T\.a\.v\.?|Ter attentie van|Aan:?)[ \t]+(?:(?:mevrouw|meneer|de heer|dhr\.|mevr\.|mw\.)[ \t]+)?)(${name})[ \t]*$`,
    "gmu",
  ),
  // "Beste Ayesha,", "Geachte Ayesha Khan,". Not "Geachte mevrouw" (salutationRe), "Beste student" or "Beste Klant".
  greetingRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(Beste|Hallo|Hoi|Lieve|Geachte)([ \t]+)` +
      String.raw`(?!(?:Mevrouw|Meneer|Heer|Student|Studenten|Klant|Klanten|Huurder|Bewoner|Relatie|Lid|Leden|Allemaal|Collega|Deelnemer|Verzekerde|Heren|Dames)(?![\p{L}]))` +
      String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?=[ \t]*[,!:]|[ \t]*$)`,
    "gmu",
  ),
  notANameRe: new RegExp(
    String.raw`^(?:${monthNames}|Mevrouw|Meneer|Heer|U|Uw|Wij|Ons|Onze|Zij|De|Het|Een|En|Of|Van|Der|Den|Directeur|Burgemeester|Afdeling|Team)$`,
    "iu",
  ),
  // The street word is part of the name: "Kalverstraat 12", "Prinsengracht 263-1", "Postbus 123".
  streetRe: new RegExp(String.raw`(?:${streetSuffixes}|str\.|weg|pad|park|ring|baan|erf|veld|postbus)(?!\p{L})`, "iu"),
  // In a sentence: "… verhuisd naar de Kalverstraat 12-3, 1012 AB Amsterdam". The house number is required.
  bodyStreetRe: new RegExp(
    String.raw`(?<=\S[ \t]+)\p{Lu}[\p{L}-]*(?:${streetSuffixes})[ \t]+\d{1,4}(?:[ \t]*-?[ \t]*(?:\d{1,3}|[A-Za-z]|hs|bis)(?![\p{L}\p{N}]))?` +
      String.raw`(?![\p{L}\p{N}])(?:[ \t]*,?[ \t]*[1-9]\d{3}[ \t]?[A-Z]{2}[ \t]+\p{Lu}[\p{L}-]*)?`,
    "gu",
  ),

  orgWordRe: new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${orgWords})(?![\p{L}\p{N}])`, "u"),
  orgSuffixRe:
    /\p{L}*(?:dienst|gemeente|universiteit|hogeschool|stichting|verzekering(?:en)?|verzekeraar|bank|bureau|kantoor|ministerie|rechtbank|politie|corporatie|vastgoed|beheer|energie|incasso|service)(?![\p{L}\p{N}])/iu,
  homeIban: "NL",
  // Scams ask for gift cards, Paysafecard codes or crypto; offices take transfers, iDEAL or direct debit.
  unusualPaymentRe:
    /\b(?:cadeaukaarte?n?|cadeaubonn?e?n?|paysafe\s?card|google[\s-]?play|i[Tt]unes|bitcoin|crypto\w*|western\s+union|moneygram)\b/i,
  pressureRe:
    /(?<![\p{L}])(?:arrestatiebevel|arrestatie|aanhouding|direct(?:e)?\s+beslag|binnen\s+\d{1,2}\s*uur)(?![\p{L}])/iu,
  // No broadcast fee in the Netherlands. UWV and Toeslagen (benefits) count as the employment/benefits office.
  letterTypeHints: {
    residence_permit: ["IND", "Immigratie- en Naturalisatiedienst", "verblijfsvergunning", "verblijfsdocument", "MVV", "biometrische gegevens"],
    health_insurance: ["zorgverzekering", "zorgverzekeraar", "basisverzekering", "eigen risico", "CAK", "polis"],
    tax: ["Belastingdienst", "aanslag", "inkomstenbelasting", "gemeentelijke belastingen", "WOZ", "afvalstoffenheffing"],
    rent: ["huur", "huurverhoging", "huurprijs", "verhuurder", "huurovereenkomst", "servicekosten"],
    utility: ["Vattenfall", "Eneco", "Essent", "energie", "stroom", "waterbedrijf", "jaarafrekening"],
    university: ["universiteit", "hogeschool", "collegegeld", "DUO", "inschrijving", "studentenservice", "Studielink"],
    bank: ["ING", "Rabobank", "ABN AMRO", "betaalrekening", "rekeningoverzicht", "pinpas"],
    debt_collection: ["incassobureau", "deurwaarder", "aanmaning", "invordering", "incassokosten"],
    fine: ["CJIB", "boete", "beschikking", "verkeersboete", "bekeuring", "proces-verbaal"],
    jobcenter: ["UWV", "uitkering", "Toeslagen", "zorgtoeslag", "huurtoeslag", "bijstand"],
  },
};
