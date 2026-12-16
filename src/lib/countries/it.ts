import type { CountryPack } from "./types";

// Italy: Italian-language rules, same groups and flags as the German rules in de.ts (see fr.ts), so dates.ts,
// redact.ts, orgs.ts and validate.ts work unchanged. OCR often drops accents: "Universita", "localita".

/** "Via" or "via": first letter in both cases, the rest as written. Keeps the street rules case-sensitive. */
const anyCaseFirst = (words: string[]) => words.map((w) => `[${w[0].toUpperCase()}${w[0]}]${w.slice(1)}`).join("|");
/** "Comune" and "COMUNE": letterheads are often in capitals; plain words stay case-sensitive. */
const asWrittenOrCaps = (words: string[]) => words.flatMap((w) => [w, w.toUpperCase()]).join("|");

const monthNames =
  "gennaio|genn?\\.?|febbraio|febb?\\.?|marzo|mar\\.?|aprile|apr\\.?|maggio|magg?\\.?|giugno|giu\\.?|luglio|lug\\.?|" +
  "agosto|ago\\.?|settembre|sett?\\.?|ottobre|ott\\.?|novembre|nov\\.?|dicembre|dic\\.?";

// "15/01/2027", "15.01.2027", "15-01-2027", "15/01/27". Not inside longer digit runs (IBANs, reference numbers).
const numericDateRe = /(?<!\d)(?<!\d[./-])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)(?![./-]\d)/g;
// "15 gennaio 2027", "1° febbraio 2027", "1º marzo 2027", "3 dic. 2026"
const writtenDateRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(\d{1,2})[ºo°]?\s*(${monthNames})(?![\p{L}])\s*(\d{4})(?!\d)`,
  "giu",
);
const datePattern =
  String.raw`(?:\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?!\d)(?![./-]\d)` +
  String.raw`|\d{1,2}[ºo°]?\s*(?:${monthNames})(?![\p{L}])\s*\d{4}(?!\d))`;

const numberWords: Record<string, number> = {
  un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10,
  quindici: 15, venti: 20, trenta: 30, sessanta: 60, novanta: 90,
};
// "entro 30 giorni dalla data di ricevimento", "entro il termine di 15 giorni dalla notifica", "nel termine di 60
// giorni dalla data della presente", "entro 10 giorni lavorativi".
const periodRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:((?:entro|nel|nei)(?:[ \t]+(?:il|i))?(?:[ \t]+(?:termine|successivi)[ \t]+di)?|termine[ \t]+di)[ \t]+)?` +
    String.raw`([\dlI|O]{1,3}|${Object.keys(numberWords).join("|")})[ \t]+` +
    String.raw`(giorni[ \t]+lavorativi|giorni[ \t]+feriali|giorni(?:[ \t]+(?:naturali|solari)(?:[ \t]+e[ \t]+consecutivi)?)?|giorno|settimane|settimana|mesi|mese)(?![\p{L}])` +
    // the anchor, up to 60 characters later in the same sentence. "ricevimento"/"notifica" is the receipt.
    String.raw`(?:[^.]{0,60}?(?<![\p{L}])(?:a[ \t]+decorrere[ \t]+da|a[ \t]+partire[ \t]+da|decorrenti[ \t]+da|da)(?:l|lla|ll’|ll')?\s*` +
    String.raw`(data[ \t]+di[ \t]+(?:ricevimento|ricezione|notifica(?:zione)?)|ricevimento|ricezione|notifica(?:zione)?|data(?:[ \t]+della[ \t]+presente)?|presente|lettera|comunicazione))?`,
  "giu",
);
// "Roma, 3 dicembre 2026", "Milano, lì 3 dicembre 2026", "Data: 03/12/2026".
const letterDateLineRe = new RegExp(
  String.raw`^[ \t]*(?:Data[ \t]*:?[ \t]*|[\p{L}][\p{L} .()'’-]*,[ \t]*(?:l[ìi][ \t]+)?)?(?:${datePattern})[ \t]*$`,
  "iu",
);

const streetWords = [
  "via", "viale", "v\\.le", "piazza", "p\\.zza", "piazzale", "corso", "c\\.so", "largo", "vicolo", "strada",
  "lungotevere", "lungomare", "contrada", "borgo",
];
const orgWords = asWrittenOrCaps([
  "SpA", "S\\.p\\.A\\.", "Srl", "S\\.r\\.l\\.", "Snc", "S\\.n\\.c\\.", "INPS", "INAIL", "ASL", "ATS", "SSN", "Agenzia",
  "Agenzia delle Entrate", "Comune", "Questura", "Prefettura", "Regione", "Provincia", "Ministero", "Università",
  "Universita", "Ateneo", "Politecnico", "Banca", "Poste Italiane", "Enel", "ACEA", "Tribunale", "Polizia", "Ufficio",
  "Servizio", "Segreteria", "Assicurazioni", "Immobiliare", "Condominio", "Amministrazione", "Sportello", "Area",
  "Settore", "Direzione", "Azienda",
]);

export const IT: CountryPack = {
  code: "it",
  ocrLang: "ita",
  nanoInputLang: "it",
  languageName: "Italian",
  countryName: "Italy",
  numericDateRe,
  monthNames,
  months: [
    [/^gen/, 1], [/^feb/, 2], [/^mar/, 3], [/^apr/, 4], [/^mag/, 5], [/^giu/, 6], [/^lug/, 7], [/^ago/, 8],
    [/^set/, 9], [/^ott/, 10], [/^nov/, 11], [/^dic/, 12],
  ],
  writtenDateRe,
  datePattern,
  numberWords,
  periodRe,
  workingDayUnitRe: /lavorativ|feriali/i,
  // "giorni feriali" are every day except Sundays and holidays; "giorni lavorativi" Monday–Friday
  saturdayWorkdayRe: /feriali/i,
  // national: Capodanno, Epifania, Liberazione, Festa del Lavoro, Festa della Repubblica, Ferragosto, Ognissanti,
  // Immacolata, Natale, Santo Stefano; Lunedì dell'Angelo. Patron saints' days are local and left out.
  holidays: { fixed: ["01-01", "01-06", "04-25", "05-01", "06-02", "08-15", "11-01", "12-08", "12-25", "12-26"], easter: [1] },
  weekUnitRe: /^settiman/i,
  monthUnitRe: /^mes/i,
  // "dalla data della presente" / "dalla presente" count from the letter; ricevimento/notifica don't.
  letterDateAnchorRe: /^(?:data(?![ \t]+di[ \t]+(?:r|n))|presente|lettera|comunicazion)/i,
  letterDateLineRe,

  // "06 1234 5678", "02 12345678", "333 123 4567", "+39 06 1234 5678". Landlines start with 0, mobiles with 3.
  phoneRe: /(?:\+39[ \t.-]?|(?<![\d.,]))(?:0\d|3\d)(?:[ \t.-]?\d){6,9}(?!\d)/g,
  dobRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(data[ \t]+di[ \t]+nascita|nat[oa][ \t]+il)(\s*:?\s*)(${datePattern})`,
    "giu",
  ),
  // "Maria Rossi nata Bianchi" / "coniugata Bianchi": the birth or married name.
  maidenNameRe: /(?<![\p{L}\p{N}])(nata|coniugata)([ \t]+)(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?![\p{L}\p{N}])/gu,
  // "Sig.ra Ayesha Khan", "Sig. Mario Rossi", "Signora Dott.ssa Ayesha Khan". Not "Signor Sindaco".
  salutationRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(Signora|Signorina|Signor|Signore|Sig\.ra|Sig\.na|Sig\.)(\s+(?:(?:Dott\.ssa|Dott|Prof\.ssa|Prof|Avv|Ing|Arch)\.?\s+)*)` +
      String.raw`(?!(?:Direttore|Direttrice|Sindaco|Presidente|Dirigente|Responsabile|Questore|Prefetto|Rettore|Rettrice)(?![\p{L}]))` +
      String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*){0,2})(?![\p{L}\p{N}])`,
    "gu",
  ),
  // "Codice fiscale …", "C.F. …", "N. pratica …", "Prot. n. …", "Codice cliente …", "Matricola …", "POD …".
  idLabelRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:(?:numero|n\.|nr\.|n[º°?]|codice|cod\.|prot(?:ocollo)?\.?|pratica|matricola)` +
      String.raw`(?:[ \t]+(?:n\.[ \t]*)?(?:di[ \t]+|del(?:la|l')?[ \t]*)?(?:pratica|protocollo|fascicolo|cliente|utente|contratto|fattura|avviso|cartella|polizza|matricola|riferimento|fiscale|identificativo|tessera|contribuente|domanda))*` +
      String.raw`|C\.[ \t]?F\.|P\.[ \t]?IVA|Partita[ \t]+IVA|POD|PDR|IUV)(?![\p{L}\p{N}])`,
    "giu",
  ),
  dateInValueRe: new RegExp(String.raw`(?:^|[ \t])(?:${datePattern})`, "u"),
  // codice fiscale "KHNYSH99A41Z222X" (16 characters), partita IVA (11 digits).
  taxNumberRe: /(?<![\p{L}\p{N}])(?:[A-Z]{6}\d{2}[A-EHLMPR-T]\d{2}[A-Z]\d{3}[A-Z]|\d{11})(?![\p{L}\p{N}])/gu,
  // "00185 Roma", "20121 MILANO", "00185 Roma (RM)", "I-00185 Roma"
  postcodeLineRe: /^[ \t]*(?:I-)?\d{5}[ \t]+(?!(?:Euro|EUR)\b)\p{Lu}[\p{L}.' ()-]*?[ \t]*$/u,
  contactLineRe: /@|\b(?:Tel|Telefono|Tel\.|Fax|PEC|E-mail|Email|www)\b/iu,
  addressWordLineRe:
    /^[ \t]*(?:Gentile|Gent\.(?:ma|mo)|Spett\.le|Egr\.|Signora|Signor|Sig\.ra|Sig\.na|Sig\.|Alla[ \t]+cortese[ \t]+attenzione[ \t]+di|C\.a\.|Destinatari[oa])[ \t]*:?[ \t]*$/iu,
  linePrefixRe: /^([ \t]*(?:(?:Gentile|Spett\.le|Egr\.|Signora|Signor|Sig\.ra|Sig\.na|Sig\.|c\/o|presso)[ \t]+)?)(.*?)([ \t,.]*)$/u,
  // "Alla cortese attenzione di Ayesha Khan", "C.a. Sig.ra Ayesha Khan"
  anNameLineRe:
    /^([ \t]*(?:Alla[ \t]+cortese[ \t]+attenzione[ \t]+di|Alla[ \t]+c\.a\.[ \t]+di|C\.a\.:?)[ \t]+(?:(?:Signora|Signor|Sig\.ra|Sig\.na|Sig\.)[ \t]+)?)(\p{Lu}[\p{L}'’.-]*(?:[ \t]+\p{Lu}[\p{L}'’.-]*){0,3})[ \t]*$/gmu,
  // "Ciao Ayesha,", "Gentile Ayesha,", "Cara Ayesha,". Not "Gentile cliente", "Gentile Sig.ra" (salutationRe).
  greetingRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(Ciao|Gentile|Gent\.ma|Gent\.mo|Car[oa])([ \t]+)` +
      String.raw`(?!(?:Signora|Signorina|Signor|Signore|Sig|Dott|Prof|Cliente|Studente|Studentessa|Utente|Contribuente|Inquilin[oa]|Conduttore|Assicurat[oa]|Socio|Socia|Tutti|Tutte|Amic[oa]|Collega|Destinatari[oa])(?![\p{L}]))` +
      String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?=[ \t]*[,:!]|[ \t]*$)`,
    "gmu",
  ),
  notANameRe: new RegExp(
    String.raw`^(?:${monthNames}|Signora|Signor|Sig|Gentile|Lei|Voi|Suo|Sua|Noi|Nostro|Nostra|Il|La|Lo|Gli|Le|Un|Una|Di|Del|Della|E|O|Direttore|Direttrice|Servizio|Sindaco|Ufficio)$`,
    "iu",
  ),
  // The street word comes first: "Via Roma 12", "Viale Trastevere 45/A", "scala B, interno 7", "piano 3".
  streetRe: new RegExp(
    String.raw`(?<![\p{L}])(?:(?:${streetWords.join("|")}|scala|interno|int\.|piano|località|localita|loc\.|frazione|fraz\.|casella[ \t]+postale)(?![\p{L}]))`,
    "iu",
  ),
  // In a sentence: "… residente in Via dei Mille 12/A, 00185 Roma". The house number is required.
  bodyStreetRe: new RegExp(
    String.raw`(?<=\S[ \t]+)(?:${anyCaseFirst(streetWords)})(?![\p{L}])` +
      String.raw`(?:[ \t]*(?:(?:di|del|della|dei|degli|delle|dello|San|Santa)(?![\p{L}])|\p{Lu}[\p{L}'’-]*)){1,6},?[ \t]+(?:n\.[ \t]*)?\d{1,4}(?:\/?[A-Za-z]|\/\d{1,3})?(?![\p{N}])` +
      String.raw`(?:[ \t]*,?[ \t]*\d{5}[ \t]+\p{Lu}[\p{L}-]*)?`,
    "gu",
  ),

  orgWordRe: new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${orgWords})(?![\p{L}\p{N}])`, "u"),
  orgSuffixRe:
    /\p{L}*(?:comune|questura|prefettura|universit[àa]|ateneo|agenzia|ministero|tribunale|banca|assicurazion[ei]|servizio|immobiliare|condominio|ufficio|segreteria|regione|azienda)(?![\p{L}\p{N}])/iu,
  homeIban: "IT",
  // Scams ask for gift cards, top-ups of prepaid cards or crypto; offices take bank transfers, PagoPA or F24.
  unusualPaymentRe:
    /\b(?:buon[oi]\s+regalo|gift\s?cards?|ricarica\s+postepay|paysafe\s?card|neosurf|transcash|google[\s-]?play|i[Tt]unes|bitcoin|cripto\w*|western\s+union|moneygram)\b/i,
  pressureRe:
    /(?<![\p{L}])(?:mandato\s+di\s+arresto|arresto|pignoramento\s+immediato|(?:entro|nelle\s+prossime)\s+\d{1,2}\s*ore)(?![\p{L}])/iu,
  // The TV licence fee (canone RAI) is usually billed with electricity. INPS / Centro per l'Impiego count as the
  // employment/benefits office.
  letterTypeHints: {
    broadcast_fee: ["canone RAI", "canone TV", "abbonamento RAI"],
    residence_permit: ["permesso di soggiorno", "Questura", "kit postale", "rilievi fotodattiloscopici", "Prefettura", "nulla osta", "Ufficio Immigrazione"],
    health_insurance: ["tessera sanitaria", "Servizio Sanitario", "SSN", "ASL", "iscrizione volontaria", "assicurazione sanitaria", "medico di base"],
    tax: ["Agenzia delle Entrate", "codice fiscale", "IRPEF", "imposta", "tributi", "F24"],
    rent: ["affitto", "locazione", "canone di locazione", "locatore", "deposito cauzionale"],
    utility: ["Enel", "ACEA", "bolletta", "energia elettrica", "fornitura", "servizio idrico"],
    university: ["Università", "Universita", "Ateneo", "tasse universitarie", "contribuzione studentesca", "immatricolazione", "Segreteria Studenti", "diritto allo studio"],
    bank: ["banca", "conto corrente", "estratto conto", "carta di debito", "carta di credito"],
    debt_collection: ["recupero crediti", "sollecito di pagamento", "messa in mora", "decreto ingiuntivo", "diffida"],
    fine: ["multa", "contravvenzione", "verbale di accertamento", "Polizia Locale", "Codice della Strada"],
    jobcenter: ["INPS", "Centro per l'Impiego", "NASpI", "indennità", "sussidio"],
  },
};
