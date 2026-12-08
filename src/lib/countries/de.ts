import type { CountryPack } from "./types";

// Germany: the rules LetterLens was built with. Moved here unchanged from dates.ts, redact.ts, orgs.ts, validate.ts,
// prompts.ts, ocr.ts and models.ts (plan.md step 1). Comments explain the German specifics.

// ---- dates ----

// Numeric: 15.12.2026 / 5.1.2027 / 15.12.26. Not inside longer digit runs (IBANs, reference numbers).
const numericDateRe = /(?<!\d)(?<!\d\.)(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)(?!\.\d)/g;

const months: [RegExp, number][] = [
  [/^jan/, 1], [/^feb/, 2], [/^(mär|maer|mrz)/, 3], [/^apr/, 4], [/^mai/, 5], [/^jun/, 6],
  [/^jul/, 7], [/^aug/, 8], [/^sep/, 9], [/^okt/, 10], [/^nov/, 11], [/^dez/, 12],
];
const monthNames =
  "Januar|Jan\\.?|Februar|Feb\\.?|März|Maerz|Mär\\.?|Mrz\\.?|April|Apr\\.?|Mai|Juni|Jun\\.?|Juli|Jul\\.?|" +
  "August|Aug\\.?|September|Sept\\.?|Sep\\.?|Oktober|Okt\\.?|November|Nov\\.?|Dezember|Dez\\.?";
// Written: "15. Dezember 2026", "1. Februar 2027", "15 Dezember 2026", "3. Jan. 2027"
const writtenDateRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(\d{1,2})\.?\s*(${monthNames})(?![\p{L}])\s*(\d{4})(?!\d)`,
  "giu",
);
// ONE date in a format findGermanDates() recognises, e.g. for "geb. <date>". Use with the "iu" flags.
const datePattern =
  String.raw`(?:\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2})(?!\d)(?!\.\d)` +
  String.raw`|\d{1,2}\.?\s*(?:${monthNames})(?![\p{L}])\s*\d{4}(?!\d))`;

const numberWords: Record<string, number> = {
  ein: 1, eine: 1, einer: 1, eines: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8,
  neun: 9, zehn: 10, elf: 11, zwölf: 12, vierzehn: 14, einundzwanzig: 21, dreißig: 30,
};
// P-08 "innerhalb von 14 Tagen nach Zugang". Digits as OCR may read them: "l4" / "I4" / "|4" (1), "O" (0).
const periodRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:(innerhalb|binnen)[ \t]+(?:von[ \t]+)?)?` +
    String.raw`([\dlI|O]{1,3}|${Object.keys(numberWords).join("|")})[ \t]+` +
    String.raw`(Kalendertag(?:e|en)?|Werktag(?:e|en)?|Tag(?:e|en)?|Woche(?:n)?|Monat(?:s|e|en)?)(?![\p{L}])` +
    // the anchor: "nach Zugang", "ab Datum dieses Schreibens", … (up to 40 characters later, same sentence; line
    // breaks allowed: OCR splits "innerhalb von 14 Tagen\n\nnach Datum dieses Schreibens", sample 03)
    String.raw`(?:[^.]{0,40}?(?<![\p{L}])(?:nach|ab|seit)\s+(?:(?:dem|der|des|diesem)\s+)?` +
    String.raw`(Datum|Briefdatum|Ausstellungsdatum|Rechnungsdatum|Zugang|Erhalt|Zustellung|Bekanntgabe|Empfang|Eingang))?`,
  "giu",
);
// A line that is only the letter's date: "Datum: 25.11.2026", "Musterstadt, 20.11.2026", "Berlin, den 3. Mai 2026".
const letterDateLineRe = new RegExp(
  String.raw`^[ \t]*(?:Datum:?[ \t]*|[\p{L}][\p{L} .()-]*,[ \t]*(?:den[ \t]+)?)?(?:${datePattern})[ \t]*$`,
  "iu",
);

// ---- redaction ----

// Spaces/tabs only (not newlines), so a phone number can't swallow the next line's postcode.
const phoneRe = /(?:\+49|\b0)[\d \t/()-]{7,}\d/g;
// Date of birth: the trigger stays, only the date is replaced. Longer triggers first ("Geb.-Datum" before "geb.").
const dobRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(Geb\.-Datum|Geburtsdatum|Geburtstag|geboren\s+am|geb\.(?:\s*am)?)(\s*:?\s*)` +
    `(${datePattern})`,
  "giu",
);
// Maiden name: "geb. Malik" / "geb. Malik-Wagner" (one or two capitalised words on the same line, not a date).
const maidenNameRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])([Gg]eb\.)([ \t]+)(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?![\p{L}\p{N}])`,
  "gu",
);
// Salutation names: "Frau Khan", "Herrn Max Mustermann", "Frau Dr. Schmidt". "Herren" (Damen und Herren) never matches.
const salutationRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(Frau|Herrn?)(\s+(?:(?:Prof|Dr|med)\.\s*)*)` +
    String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)` +
    String.raw`(?![\p{L}\p{N}])`,
  "gu",
);
// Labelled identifiers: "Kundennummer: 4711", "Kunden-Nr. 12-34", "Aktenzeichen 123/45678-2026", "Az.: 3 K 512/26",
// "Mietkonto: 55 66 77 88 99", "Ihr Zeichen: AB/123", "Steuer-ID …". Any length: the label says it's an identifier.
const idLabelRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:\p{L}*(?:nummer|zeichen|konto)|[\p{L}.]*-?nr\.?|az\.?|steuer-?id|id-?nr\.?)(?![\p{L}\p{N}])`,
  "giu",
);
const dateInValueRe = new RegExp(String.raw`(?:^|[ \t])(?:${datePattern})`, "u");
// Steuernummer without a label: "21/815/08150".
const taxNumberRe = /(?<![\d/])\d{2,3}\/\d{3,4}\/\d{4,5}(?![\d/])/g;
// Address block: a line that is ONLY "12345 City" (also "D-12345"), plus the lines right above it.
const postcodeLineRe = /^[ \t]*(?:D-)?\d{5}[ \t]+(?!(?:Euro|EUR)\b)\p{Lu}[\p{L}.' ()-]*?[ \t]*$/u;
const contactLineRe = /@|\b(?:Tel|Telefon|Fax|Mail|E-Mail|www)\b/iu;
// Lines that are only a salutation or "An": kept as they are.
const addressWordLineRe = /^[ \t]*(?:Frau|Herrn?|An(?:[ \t]+(?:die|den|das))?|Familie|z\.[ \t]?Hd\.?)[ \t]*$/u;
// A leading "Frau " / "Herrn " / "An " / "Familie " on a name line is kept; only the rest is replaced.
const linePrefixRe = /^([ \t]*(?:(?:Frau|Herrn?|An|Familie|c\/o)[ \t]+)?)(.*?)([ \t,.]*)$/u;
// Single line "An Max Mustermann" (not "An die …").
const anNameLineRe = /^([ \t]*An[ \t]+)(?!(?:die|den|das|der)\b)(\p{Lu}[\p{L}'’.-]*(?:[ \t]+\p{Lu}[\p{L}'’.-]*){1,3})[ \t]*$/gmu;
// Greeting names: "Hallo Lena Hoffmann," / "Liebe Lena,". Not "Liebe Grüße", "Hallo Frau …" (salutationRe does that).
const greetingRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(Hallo|Guten Tag|Moin|Liebe[rs]?)([ \t]+)(?!(?:Frau|Herrn?|Damen|Dr|Prof|Grüße|Grüßen|Gruß|Alle)(?![\p{L}]))` +
    // Group greetings ("Liebe Studierende,", "Hallo Team,") are not names; else propagateNames spreads them.
    String.raw`(?!(?:Studierende|Student|Team|Mieter|Kund|Mitglied|Kolleg|Nutzer|Bewohner|Teilnehm|Versichert|Eltern|Nachbar))` +
    String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?=[ \t]*[,!]|[ \t]*$)`,
  "gmu",
);
// Capitalised words that can follow a name in a sentence ("wie Frau Weber Ihnen mitteilte") but are never names.
// Months too, so a surname rule can never take "Mai" out of "15. Mai 2026". Used only for propagation (P-02).
const notANameRe = new RegExp(
  String.raw`^(?:${monthNames}|Frau|Herrn?|Familie|Sie|Ihnen|Ihr[emnrs]?|Wir|Uns|Und|Oder|D(?:er|ie|as|en|em|es)|Ein[emnrs]?)$`,
  "u",
);
const streetRe =
  /(?:straße|strasse|str\.|weg|platz|allee|gasse|ring|damm|ufer|chaussee|steig|pfad|markt|hof|park|berg|garten|zeile|bogen|wall|graben|kamp)(?!\p{L})/iu;
// A street address inside a sentence: "Beispielstraße 12", "Berliner Straße 5a", optionally ", 10115 Berlin".
const bodyStreetRe = new RegExp(
  String.raw`(?<=\S[ \t]+)(?:(?!(?:Der|Die|Das|Den|Dem|Des|Ein|Eine[mnrs]?|Kein|Keine[mnrs]?)[ \t])\p{Lu}[\p{L}-]*[ \t]+(?:Straße|Strasse|Str\.|Weg|Platz|Allee|Gasse|Ring|Damm|Ufer|Chaussee)` +
    String.raw`|\p{Lu}[\p{L}-]*(?:straße|strasse|str\.|weg|platz|allee|gasse|ring|damm|ufer|chaussee))` +
    String.raw`[ \t]+\d{1,4}[a-zA-Z]?(?![\p{L}\p{N}])(?:[ \t]*,?[ \t]*(?:D-)?\d{5}[ \t]+\p{Lu}[\p{L}-]*)?`,
  "gu",
);

// ---- organisations ----

// Legal forms and well-known names, as whole words.
const orgWordRe =
  /(?<![\p{L}\p{N}])(?:GmbH|gGmbH|mbH|AG|KG|OHG|UG|SE|eG|e\.\s?V\.|AOK|BARMER|DAK|IKK|TK|ARD|ZDF|Rundfunk|Jobcenter|Stadt|Gemeinde|Landkreis|Kreis|Bezirk|Freistaat|Land|Bundes\p{L}*|Landes\p{L}*)(?![\p{L}\p{N}])/u;
// Compound nouns that END in an organisation word: "Finanzamt", "Ausländerbehörde", "Stadtwerke", "Musterkasse".
const orgSuffixRe = new RegExp(
  String.raw`\p{L}*(?:amt|ämter|behörde|verwaltung|werke?|kasse|versicherung|service|bank|sparkasse|zentrum|center|` +
    String.raw`universität|hochschule|schule|gericht|polizei|rathaus|ministerium|agentur|institut|studierendenwerk|` +
    String.raw`studentenwerk|beitragsservice|deutschlandradio|telekom|genossenschaft|immobilien|verband|verein|` +
    String.raw`stiftung|kanzlei|inkasso|gesellschaft|büro|kammer|anstalt|dienst|klinik|klinikum|krankenhaus)(?![\p{L}\p{N}])`,
  "iu",
);

// ---- red flags ----

// German offices and companies ask for bank transfers to German IBANs, never for vouchers, crypto or cash transfers.
const unusualPaymentRe =
  /\b(?:paysafe\s?card|google[\s-]?play|i[Tt]unes|apple[\s-]?(?:gift|geschenk)\w*|amazon[\s-]?(?:gutschein|geschenk)\w*|steam[\s-]?(?:karte|guthaben)|guthabenkarte\w*|geschenkkarte\w*|gutscheinkarte\w*|gutscheincode\w*|bitcoin|krypto\w*|western\s+union|moneygram)\b/i;
// Threats real offices don't make in a letter: arrest, or a deadline counted in hours.
const pressureRe = /\b(?:haftbefehl\w*|festnahme|verhaftung|festgenommen|innerhalb\s+(?:von\s+)?\d{1,2}\s+stunden)\b/i;

export const DE: CountryPack = {
  code: "de",
  ocrLang: "deu",
  nanoInputLang: "de",
  numericDateRe,
  monthNames,
  months,
  writtenDateRe,
  datePattern,
  numberWords,
  periodRe,
  workingDayUnitRe: /^werktag/i,
  weekUnitRe: /^woche/i,
  monthUnitRe: /^monat/i,
  letterDateAnchorRe: /datum/i,
  letterDateLineRe,
  phoneRe,
  dobRe,
  maidenNameRe,
  salutationRe,
  idLabelRe,
  dateInValueRe,
  taxNumberRe,
  postcodeLineRe,
  contactLineRe,
  addressWordLineRe,
  linePrefixRe,
  anNameLineRe,
  greetingRe,
  notANameRe,
  streetRe,
  bodyStreetRe,
  orgWordRe,
  orgSuffixRe,
  homeIban: "DE",
  unusualPaymentRe,
  pressureRe,
  // German keywords per letter type (the values tuned on Day 1).
  letterTypeHints: {
    broadcast_fee: ["Rundfunkbeitrag", "Beitragsservice"],
    residence_permit: ["Ausländerbehörde", "Aufenthalt", "Einwanderung"],
    health_insurance: ["Krankenkasse", "Krankenversicherung"],
    tax: ["Finanzamt", "Steuer"],
    rent: ["Miete", "Vermieter", "Mieterhöhung"],
    utility: ["Stadtwerke", "Strom", "Gas"],
    // Not "Bank" (every "Bankverbindung" line) or "Immatrikulation" (insurers ask for the certificate): P-19.
    university: ["Universität", "Hochschule", "Studierendensekretariat", "Semesterbeitrag", "Rückmeldung", "Exmatrikulation"],
    bank: ["Girokonto", "Kontoführung", "Kontoauszug", "Kreditkarte"],
    debt_collection: ["Inkasso", "Hauptforderung"],
    fine: ["Bußgeld", "Bussgeld", "Verwarnungsgeld", "Ordnungswidrigkeit", "Anhörungsbogen"],
    jobcenter: ["Jobcenter", "Bürgergeld", "Arbeitsagentur", "Agentur für Arbeit"],
  },
};
