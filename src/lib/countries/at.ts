import { germanPack, GERMAN_LEGAL_FORMS, GERMAN_MONTH_NAMES, GERMAN_MONTHS, GERMAN_ORG_SUFFIXES } from "./de";
import type { CountryPack } from "./types";

// Austria (plan.md step 3): same language as Germany, so the German rules with Austrian data.
export const AT: CountryPack = germanPack({
  code: "at",
  countryName: "Austria",
  homeIban: "AT",
  months: [[/^jän/, 1], ...GERMAN_MONTHS],
  monthNames: String.raw`Jänner|Jän\.?|` + GERMAN_MONTH_NAMES,
  postcode: String.raw`(?:A-)?\d{4}`,
  phonePrefix: String.raw`\+43`,
  // "Mag.a" is the female form of "Mag."; "DI" (Diplom-Ingenieur) has no dot.
  titles: String.raw`(?:(?:Prof|Dr|med|MMag|Mag|Dipl\.-Ing|Ing)\.(?:a(?!\p{L}))?|DI(?!\p{L}))\s*`,
  // Viennese addresses carry stair and door: "Beispielgasse 12/3/7".
  houseNumber: String.raw`\d{1,4}[a-zA-Z]?(?:\/\d{1,4}){0,3}`,
  dateLead: "(?:den|am)",
  // Feiertagsruhegesetz: Neujahr, Heilige Drei Könige, Staatsfeiertag, Mariä Himmelfahrt, Nationalfeiertag,
  // Allerheiligen, Mariä Empfängnis, Christtag, Stefanitag; Ostermontag, Christi Himmelfahrt, Pfingstmontag, Fronleichnam
  holidays: {
    fixed: ["01-01", "01-06", "05-01", "08-15", "10-26", "11-01", "12-08", "12-25", "12-26"],
    easter: [1, 39, 50, 60],
  },
  // Steuernummer "12 345/6789" and the 10-digit Sozialversicherungsnummer "1234 010190" (4 digits + birth date DDMMYY).
  taxNumberRe:
    /(?<![\d/])(?:\d{2}[ \t-]?\d{3}\/\d{4}|\d{4}[ \t]?(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])\d{2})(?![\d/])/g,
  orgWords: String.raw`${GERMAN_LEGAL_FORMS}|OG|e\.U\.|ÖGK|SVS|BVAEB|AMS|ORF|OBS|BFA|ÖH|MA|Magistrat|Republik|Österreich|Stadt|Gemeinde|Land|Bundes\p{L}*|Landes\p{L}*`,
  orgSuffixes: String.raw`${GERMAN_ORG_SUFFIXES}|hauptmannschaft|magistrat`,
  letterTypeHints: {
    broadcast_fee: ["ORF-Beitrag", "ORF Beitrag", "Beitrags Service", "OBS"],
    residence_permit: ["BFA", "MA 35", "Aufenthaltstitel", "Niederlassungsbewilligung", "Aufenthalt"],
    health_insurance: ["ÖGK", "Gesundheitskasse", "Krankenversicherung", "Sozialversicherung"],
    tax: ["Finanzamt", "FinanzOnline", "Steuer"],
    rent: ["Miete", "Vermieter", "Mietzins", "Hauptmietzins"],
    utility: ["Wien Energie", "Strom", "Gas", "Fernwärme"],
    university: ["Universität", "Hochschule", "Studienbeitrag", "ÖH-Beitrag", "Fortsetzungsmeldung", "Exmatrikulation"],
    bank: ["Girokonto", "Kontoführung", "Kontoauszug", "Kreditkarte"],
    debt_collection: ["Inkasso", "Hauptforderung"],
    fine: ["Strafverfügung", "Organmandat", "Anonymverfügung", "Verwaltungsstrafe"],
    // Key kept as "jobcenter" so saved deadlines need no migration; in Austria it's the AMS.
    jobcenter: ["AMS", "Arbeitsmarktservice", "Arbeitslosengeld", "Notstandshilfe"],
  },
});
