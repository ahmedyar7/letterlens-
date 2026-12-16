import type { CountryPack } from "./types";

// France (plan.md step 4): the first pack in another language. Same groups and flags as the German rules in de.ts,
// so dates.ts, redact.ts, orgs.ts and validate.ts work unchanged. OCR often drops accents: "fevrier", "reception".

/** "Rue" or "rue": first letter in both cases, the rest as written. Keeps the street rules case-sensitive. */
const anyCaseFirst = (words: string[]) => words.map((w) => `[${w[0].toUpperCase()}${w[0]}]${w.slice(1)}`).join("|");
/** "Préfecture" and "PRÉFECTURE": letterheads are often in capitals; plain words stay case-sensitive ("sa" ≠ "SA"). */
const asWrittenOrCaps = (words: string[]) => words.flatMap((w) => [w, w.toUpperCase()]).join("|");

const monthNames =
  "janvier|janv\\.?|février|fevrier|févr\\.?|fevr\\.?|mars|avril|avr\\.?|mai|juin|juillet|juil\\.?|" +
  "août|aout|septembre|sept\\.?|octobre|oct\\.?|novembre|nov\\.?|décembre|decembre|déc\\.?|dec\\.?";

// "15/01/2027", "15.01.2027", "15/01/27". Not inside longer digit runs (IBANs, reference numbers).
const numericDateRe = /(?<!\d)(?<!\d[./])(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})(?!\d)(?![./]\d)/g;
// "15 janvier 2027", "1er février 2027", "3 déc. 2026"
const writtenDateRe = new RegExp(String.raw`(?<![\p{L}\p{N}])(\d{1,2})(?:er)?\s*(${monthNames})(?![\p{L}])\s*(\d{4})(?!\d)`, "giu");
const datePattern =
  String.raw`(?:\d{1,2}[./]\d{1,2}[./](?:\d{4}|\d{2})(?!\d)(?![./]\d)` +
  String.raw`|\d{1,2}(?:er)?\s*(?:${monthNames})(?![\p{L}])\s*\d{4}(?!\d))`;

const numberWords: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, quinze: 15,
  vingt: 20, trente: 30, soixante: 60,
};
// "dans un délai de 15 jours", "sous 30 jours", "dans les deux mois à compter de la date de réception".
const periodRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:(dans[ \t]+un[ \t]+d[ée]lai[ \t]+de|dans[ \t]+les|sous(?:[ \t]+un[ \t]+d[ée]lai[ \t]+de)?|d[ée]lai[ \t]+de)[ \t]+)?` +
    String.raw`([\dlI|O]{1,3}|${Object.keys(numberWords).join("|")})[ \t]+` +
    String.raw`(jours?[ \t]+ouvr(?:[ée]s|ables)|jours?(?:[ \t]+(?:calendaires|francs))?|semaines?|mois)(?![\p{L}])` +
    // the anchor, up to 40 characters later in the same sentence. "date de réception" is the receipt, not the letter.
    String.raw`(?:[^.]{0,40}?(?<![\p{L}])(?:[àa][ \t]+compter[ \t]+d[eu]|suivant|apr[èe]s|d[èe]s)\s+(?:(?:la|le|cette|ce)\s+|l['’]\s*)?` +
    String.raw`(date[ \t]+de[ \t]+(?:la[ \t]+)?r[ée]ception|date|r[ée]ception|notification|pr[ée]sente?|pr[ée]sent[ \t]+courrier|courrier|lettre))?`,
  "giu",
);
// "Paris, le 3 décembre 2026", "Fait à Lyon, le 03/12/2026", "Date : 03/12/2026", "Le 3 décembre 2026".
const letterDateLineRe = new RegExp(
  String.raw`^[ \t]*(?:(?:Date|Le)[ \t]*:?[ \t]*|(?:Fait[ \t]+[àa][ \t]+)?[\p{L}][\p{L} .()'’-]*,[ \t]*(?:le[ \t]+)?)?(?:${datePattern})[ \t]*$`,
  "iu",
);

const streetWords = ["rue", "avenue", "boulevard", "bd", "allée", "allee", "impasse", "place", "chemin", "quai", "route", "cours", "square"];
const orgWords = asWrittenOrCaps([
  "SA", "SAS", "SASU", "SARL", "EURL", "SCI", "SNC", "CAF", "CPAM", "CROUS", "DGFiP", "URSSAF", "OFII", "ANEF", "ANTAI",
  "EDF", "Engie", "Préfecture", "Prefecture", "Mairie", "Ville", "Commune", "Département", "Région", "République",
  "Ministère", "Université", "Universite", "Assurance Maladie", "France Travail", "Pôle emploi", "Trésor public",
  "Finances publiques", "Banque", "Crédit", "Caisse", "Société", "Agence", "Direction", "Tribunal", "Mutuelle", "La Poste",
]);

export const FR: CountryPack = {
  code: "fr",
  ocrLang: "fra",
  nanoInputLang: "fr",
  languageName: "French",
  countryName: "France",
  numericDateRe,
  monthNames,
  months: [
    [/^jan/, 1], [/^f[ée]v/, 2], [/^mar/, 3], [/^avr/, 4], [/^mai/, 5], [/^juin/, 6], [/^juil/, 7], [/^ao[uû]/, 8],
    [/^sep/, 9], [/^oct/, 10], [/^nov/, 11], [/^d[ée]c/, 12],
  ],
  writtenDateRe,
  datePattern,
  numberWords,
  periodRe,
  workingDayUnitRe: /ouvr/i,
  // "jours ouvrables" are Monday–Saturday, "jours ouvrés" Monday–Friday
  saturdayWorkdayRe: /ouvrable/i,
  // jours fériés (Code du travail L3133-1): 1er janvier, 1er mai, 8 mai, 14 juillet, 15 août, 1er novembre,
  // 11 novembre, 25 décembre; lundi de Pâques, Ascension, lundi de Pentecôte
  holidays: { fixed: ["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"], easter: [1, 39, 50] },
  weekUnitRe: /^semaine/i,
  monthUnitRe: /^mois/i,
  // "à compter de la date (du courrier)" / "de la présente" count from the letter; "date de réception" doesn't.
  letterDateAnchorRe: /^(?:date(?![ \t]+de[ \t]+(?:la[ \t]+)?r)|pr[ée]sent|courrier|lettre)/i,
  letterDateLineRe,

  // "01 23 45 67 89", "01.23.45.67.89", "+33 1 23 45 67 89", "+33 (0)1 …". Exactly 10 digits, so dates can't match.
  phoneRe: /(?:\+33[ \t.]?(?:\(0\)[ \t]?)?[1-9]|(?<![\d.])0[1-9])(?:[ \t.-]?\d{2}){4}(?!\d)/g,
  dobRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(date[ \t]+de[ \t]+naissance|n[ée](?:\(e\)|e)?[ \t]+le)(\s*:?\s*)(${datePattern})`,
    "giu",
  ),
  // "née Dupont", "épouse Martin"
  maidenNameRe: /(?<![\p{L}\p{N}])([Nn]ée|[ÉéEe]pouse)([ \t]+)(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?![\p{L}\p{N}])/gu,
  // "Madame Ayesha KHAN", "M. Dupont", "Mme Dr Martin". Not "Madame, Monsieur," or "Monsieur le Directeur".
  salutationRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(Madame|Monsieur|Mademoiselle|Mme|Mlle|M\.)(\s+(?:(?:Dr|Pr|Me)\.?\s+)*)` +
      String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?![\p{L}\p{N}])`,
    "gu",
  ),
  // "Numéro fiscal : …", "N° allocataire …", "Référence de l'avis …", "N° de sécurité sociale …", "Identifiant …".
  idLabelRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:(?:num[ée]ro|n[°º]|no\.|r[ée]f[ée]rence|r[ée]f\.)` +
      String.raw`(?:[ \t]+(?:(?:de|du|des)[ \t]+)?(?:(?:la|le)[ \t]+|[ld]['’])?(?:fiscal|s[ée]curit[ée][ \t]+sociale|allocataire|dossier|client|contrat|compte|avis|[ée]tranger|AGDREF|INE|facture|adh[ée]rent|assur[ée]|abonn[ée]|sinistre))*` +
      String.raw`|identifiant(?:[ \t]+(?:fiscal|client))?|INE|NIR|AGDREF)(?![\p{L}\p{N}])`,
    "giu",
  ),
  dateInValueRe: new RegExp(String.raw`(?:^|[ \t])(?:${datePattern})`, "u"),
  // Numéro de sécurité sociale (NIR): 15 characters, starts with 1 or 2, Corsica "2A"/"2B": "2 99 01 2A 123 456 78".
  taxNumberRe:
    /(?<![\p{L}\p{N}])[12][ \t]?\d{2}[ \t]?\d{2}[ \t]?(?:\d{2}|2[AB])[ \t]?\d{3}[ \t]?\d{3}(?:[ \t]?\d{2})?(?![\p{L}\p{N}])/gu,
  // "75001 PARIS", "69003 Lyon Cedex 03"
  postcodeLineRe: /^[ \t]*(?:F-)?\d{5}[ \t]+(?!(?:Euro|EUR)\b)\p{Lu}[\p{L}.' ()-]*?(?:[ \t]+(?:CEDEX|Cedex)(?:[ \t]+\d{1,2})?)?[ \t]*$/u,
  contactLineRe: /@|\b(?:T[ée]l|T[ée]l[ée]phone|Fax|Mail|E-mail|Courriel|www)\b/iu,
  addressWordLineRe: /^[ \t]*(?:Madame|Monsieur|Mademoiselle|Mme|Mlle|M\.|[ÀA][ \t]+l['’]attention[ \t]+de|Destinataire)[ \t]*:?[ \t]*$/iu,
  linePrefixRe: /^([ \t]*(?:(?:Madame|Monsieur|Mademoiselle|Mme|Mlle|M\.|chez|c\/o)[ \t]+)?)(.*?)([ \t,.]*)$/u,
  // "À l'attention de Mme Ayesha Khan"
  anNameLineRe:
    /^([ \t]*[ÀA][ \t]+l['’]attention[ \t]+de[ \t]+(?:(?:Madame|Monsieur|Mme|Mlle|M\.)[ \t]+)?)(\p{Lu}[\p{L}'’.-]*(?:[ \t]+\p{Lu}[\p{L}'’.-]*){0,3})[ \t]*$/gmu,
  // "Bonjour Ayesha,", "Chère Ayesha,". Not "Cher Monsieur", "Chère allocataire", "Bonjour à tous".
  greetingRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(Bonjour|Bonsoir|Cher|Chère|Chere)([ \t]+)` +
      String.raw`(?!(?:Madame|Monsieur|Mademoiselle|Mme|Mlle|M|Client|Cliente|Allocataire|[ÉE]tudiant|[ÉE]tudiante|Usager|Locataire|Assur[ée]|Adh[ée]rent|Abonn[ée]|Coll[èe]gue|Tous|Toutes|Ami|Amie)(?![\p{L}]))` +
      String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?=[ \t]*[,!]|[ \t]*$)`,
    "gmu",
  ),
  notANameRe: new RegExp(
    String.raw`^(?:${monthNames}|Madame|Monsieur|Mademoiselle|Mme|Mlle|Vous|Votre|Vos|Nous|Notre|Nos|Le|La|Les|Un|Une|Des|Du|De|Et|Ou|Directeur|Directrice|Service|Préfet|Préfète|Maire)$`,
    "iu",
  ),
  // In France the street word comes first: "12 rue de la Paix", "Bât. B", "Appt 12", "BP 123".
  streetRe: new RegExp(
    String.raw`(?<![\p{L}])(?:${streetWords.join("|")}|av\.|pl\.|r[ée]sidence|b[âa]timent|b[âa]t\.|appartement|appt?\.?|cit[ée]|lotissement|BP|CS)(?![\p{L}])`,
    "iu",
  ),
  // In a sentence: "… habite au 12 bis rue de la Paix, 75002 Paris".
  bodyStreetRe: new RegExp(
    String.raw`(?<=\S[ \t]+)\d{1,4}(?:[ \t]?(?:bis|ter|[A-D]))?,?[ \t]+(?:${anyCaseFirst(streetWords)})` +
      String.raw`(?:[ \t]+(?:(?:de|du|des|la|le|les)(?![\p{L}])|[dl]['’]\p{Lu}[\p{L}'’-]*|\p{Lu}[\p{L}'’-]*)){1,6}` +
      String.raw`(?:[ \t]*,?[ \t]*\d{5}[ \t]+\p{Lu}[\p{L}-]*)?`,
    "gu",
  ),

  orgWordRe: new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${orgWords})(?![\p{L}\p{N}])`, "u"),
  orgSuffixRe:
    /\p{L}*(?:pr[ée]fecture|mairie|universit[ée]|mutuelle|assurances?|banque|caisse|tr[ée]sorerie|tribunal|minist[èe]re|direction|agence|soci[ée]t[ée]|services?|imp[ôo]ts|crous)(?![\p{L}\p{N}])/iu,
  homeIban: "FR",
  // French scams ask for PCS / Transcash coupons, gift cards or crypto; offices only take transfers, cards or cheques.
  unusualPaymentRe:
    /\b(?:coupons?\s+PCS|PCS\s+mastercard|transcash|cartes?\s+cadeaux?|neosurf|paysafe\s?card|mandat\s+cash|google[\s-]?play|i[Tt]unes|bitcoin|crypto\w*|western\s+union|moneygram)\b/i,
  pressureRe:
    /\b(?:mandat\s+d['’]arr[êe]t|arrestation|garde\s+[àa]\s+vue|poursuites\s+imm[ée]diates|(?:sous|dans\s+les)\s+\d{1,2}\s*h(?:eures)?)(?![\p{L}])/iu,
  // No broadcast fee in France since 2022 (plan.md 4.5). CAF and France Travail count as the employment/benefits office.
  letterTypeHints: {
    residence_permit: ["préfecture", "prefecture", "titre de séjour", "titre de sejour", "récépissé", "OFII", "ANEF"],
    health_insurance: ["CPAM", "Assurance Maladie", "mutuelle", "carte Vitale"],
    tax: ["impôts", "impots", "avis d'imposition", "DGFiP", "Finances publiques", "taxe d'habitation"],
    rent: ["loyer", "bail", "quittance", "propriétaire", "CROUS"],
    utility: ["EDF", "Engie", "électricité", "electricite", "gaz", "facture d'eau"],
    university: ["université", "universite", "inscription", "scolarité", "CVEC"],
    bank: ["banque", "compte courant", "relevé de compte", "carte bancaire"],
    debt_collection: ["recouvrement", "huissier", "commissaire de justice", "injonction de payer"],
    fine: ["amende", "ANTAI", "contravention"],
    jobcenter: ["CAF", "allocation", "APL", "France Travail", "Pôle emploi"],
  },
};
