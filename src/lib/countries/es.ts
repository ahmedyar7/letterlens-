import type { CountryPack } from "./types";

// Spain: Spanish-language rules, same groups and flags as the German rules in de.ts (see fr.ts), so dates.ts,
// redact.ts, orgs.ts and validate.ts work unchanged. OCR often drops accents: "dias habiles", "notificacion".

/** "Calle" or "calle": first letter in both cases, the rest as written. Keeps the street rules case-sensitive. */
const anyCaseFirst = (words: string[]) => words.map((w) => `[${w[0].toUpperCase()}${w[0]}]${w.slice(1)}`).join("|");
/** "Ayuntamiento" and "AYUNTAMIENTO": letterheads are often in capitals; plain words stay case-sensitive. */
const asWrittenOrCaps = (words: string[]) => words.flatMap((w) => [w, w.toUpperCase()]).join("|");

const monthNames =
  "enero|ene\\.?|febrero|feb\\.?|marzo|mar\\.?|abril|abr\\.?|mayo|may\\.?|junio|jun\\.?|julio|jul\\.?|agosto|ago\\.?|" +
  "septiembre|setiembre|sept?\\.?|octubre|oct\\.?|noviembre|nov\\.?|diciembre|dic\\.?";

// "15/01/2027", "15-01-2027", "15.01.2027", "15/01/27". Not inside longer digit runs (IBANs, reference numbers).
const numericDateRe = /(?<!\d)(?<!\d[./-])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)(?![./-]\d)/g;
// "15 de enero de 2027", "1 de febrero del 2027", "3 dic. 2026", "1º de marzo de 2027"
const writtenDateRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(\d{1,2})[ºo°]?\s*(?:de\s+)?(${monthNames})(?![\p{L}])\s*(?:del?\s+)?(\d{4})(?!\d)`,
  "giu",
);
const datePattern =
  String.raw`(?:\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?!\d)(?![./-]\d)` +
  String.raw`|\d{1,2}[ºo°]?\s*(?:de\s+)?(?:${monthNames})(?![\p{L}])\s*(?:del?\s+)?\d{4}(?!\d))`;

const numberWords: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  quince: 15, veinte: 20, treinta: 30, sesenta: 60,
};
// "en el plazo de diez días hábiles", "en un plazo de 15 días naturales a contar desde el día siguiente a la
// notificación", "dentro de los 30 días siguientes a la fecha de este escrito".
const periodRe = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:((?:en|dentro)[ \t]+(?:de[ \t]+)?(?:el|un|los)?[ \t]*(?:plazo[ \t]+(?:m[áa]ximo[ \t]+)?de)?|plazo[ \t]+de)[ \t]+)?` +
    String.raw`([\dlI|O]{1,3}|${Object.keys(numberWords).join("|")})[ \t]+` +
    String.raw`(d[íi]as[ \t]+h[áa]biles|d[íi]as(?:[ \t]+naturales)?|d[íi]a|semanas?|meses|mes)(?![\p{L}])` +
    // the anchor, up to 60 characters later in the same sentence. "recepción"/"notificación" is the receipt.
    String.raw`(?:[^.]{0,60}?(?<![\p{L}])(?:a[ \t]+contar[ \t]+desde|desde|siguientes?[ \t]+a|a[ \t]+partir[ \t]+de)\s+` +
    String.raw`(?:(?:el|la|esta|este)\s+)?(?:d[íi]a\s+siguiente\s+(?:a|al)\s+(?:la\s+)?)?` +
    String.raw`(fecha[ \t]+de[ \t]+(?:la[ \t]+)?(?:recepci[óo]n|notificaci[óo]n)|recepci[óo]n|notificaci[óo]n|fecha|presente|escrito|carta|comunicaci[óo]n))?`,
  "giu",
);
// "Madrid, 3 de diciembre de 2026", "Madrid, a 3 de diciembre de 2026", "Fecha: 03/12/2026".
const letterDateLineRe = new RegExp(
  String.raw`^[ \t]*(?:Fecha[ \t]*:?[ \t]*|[\p{L}][\p{L} .()'’-]*,[ \t]*(?:a[ \t]+)?)?(?:${datePattern})[ \t]*$`,
  "iu",
);

const streetWords = [
  "calle", "avenida", "avda\\.", "plaza", "pza\\.", "paseo", "camino", "carretera", "ctra\\.", "ronda", "travesía",
  "glorieta", "rambla", "vía", "via",
];
const orgWords = asWrittenOrCaps([
  "SA", "S\\.A\\.", "SL", "S\\.L\\.", "SLU", "S\\.L\\.U\\.", "AEAT", "TGSS", "INSS", "SEPE", "DGT", "Agencia Tributaria",
  "Hacienda", "Seguridad Social", "Ayuntamiento", "Comunidad", "Generalitat", "Junta", "Gobierno", "Ministerio",
  "Delegación", "Subdelegación", "Extranjería", "Policía", "Universidad", "Universitat", "Banco", "Caja", "Endesa",
  "Iberdrola", "Naturgy", "Correos", "Servicio", "Tribunal", "Juzgado", "Sociedad", "Seguros", "Inmobiliaria",
  // department lines under the sender: "Atención al Cliente", "Secretaría Académica", "Departamento de …"
  "Atención", "Secretaría", "Departamento", "Oficina", "Área", "Sección",
]);

export const ES: CountryPack = {
  code: "es",
  ocrLang: "spa",
  nanoInputLang: "es",
  languageName: "Spanish",
  countryName: "Spain",
  numericDateRe,
  monthNames,
  months: [
    [/^ene/, 1], [/^feb/, 2], [/^mar/, 3], [/^abr/, 4], [/^may/, 5], [/^jun/, 6], [/^jul/, 7], [/^ago/, 8],
    [/^se[pt]/, 9], [/^oct/, 10], [/^nov/, 11], [/^dic/, 12],
  ],
  writtenDateRe,
  datePattern,
  numberWords,
  periodRe,
  workingDayUnitRe: /h[áa]bil/i,
  // "días hábiles" exclude Saturdays, Sundays and holidays (Ley 39/2015, art. 30.2)
  saturdayWorkdayRe: /(?!)/,
  // national: Año Nuevo, Epifanía, Fiesta del Trabajo, Asunción, Fiesta Nacional, Todos los Santos, Constitución,
  // Inmaculada Concepción, Navidad; Viernes Santo. Regional ones (Jueves Santo, …) are left out.
  holidays: { fixed: ["01-01", "01-06", "05-01", "08-15", "10-12", "11-01", "12-06", "12-08", "12-25"], easter: [-2] },
  weekUnitRe: /^semana/i,
  monthUnitRe: /^mes/i,
  // "desde la fecha de este escrito" / "la presente" count from the letter; recepción/notificación don't.
  letterDateAnchorRe: /^(?:fecha(?![ \t]+de[ \t]+(?:la[ \t]+)?(?:r|n))|presente|escrito|carta|comunicaci)/i,
  letterDateLineRe,

  // "912 345 678", "612 34 56 78", "+34 612 345 678". Exactly 9 digits starting 6–9 (postcodes start 0–5).
  phoneRe: /(?:\+34[ \t.-]?|(?<![\d.,]))[6789](?:[ \t.-]?\d){8}(?!\d)/g,
  dobRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(fecha[ \t]+de[ \t]+nacimiento|nacid[oa][ \t]+el)(\s*:?\s*)(${datePattern})`,
    "giu",
  ),
  // Spanish women keep their surnames; "de soltera" is the rare maiden-name marker.
  maidenNameRe: /(?<![\p{L}\p{N}])(de soltera)([ \t]+)(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?![\p{L}\p{N}])/gu,
  // "Sra. Ayesha Khan Pérez", "D. Juan García", "Doña Ayesha Khan". Not "Señor Director" or "Sr./Sra.".
  salutationRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(Señora|Señor|Sra\.|Sr\.|Srta\.|Doña|Don|Dña\.|D\.ª|D\.)(\s+(?:(?:Dr|Dra|Doña|Don|Dña|D)\.?\s+)*)` +
      String.raw`(?!(?:Director|Directora|Alcalde|Alcaldesa|Delegado|Delegada|Jefe|Jefa|Subdelegado|Subdelegada)(?![\p{L}]))` +
      String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*){0,2})(?![\p{L}\p{N}])`,
    "gu",
  ),
  // "Nº de expediente …" (OCR often reads "Nº" as "N?"), "Número de referencia …", "NIE …", "Nº afiliación Seguridad Social …", "CUPS …".
  idLabelRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:(?:n[úu]mero|n\.?[º°?]|n[úu]m\.|ref(?:erencia)?\.?|c[óo]digo|expediente|localizador)` +
      String.raw`(?:[ \t]+(?:de[ \t]+(?:la[ \t]+)?)?(?:expediente|referencia|cliente|contrato|cuenta|afiliaci[óo]n|Seguridad[ \t]+Social|identificaci[óo]n|liquidaci[óo]n|recibo|factura|p[óo]liza|abonado|socio|solicitud|registro|catastral))*` +
      String.raw`|NIE|NIF|DNI|CIF|NUSS|NAF|CUPS|TIE)(?![\p{L}\p{N}])`,
    "giu",
  ),
  dateInValueRe: new RegExp(String.raw`(?:^|[ \t])(?:${datePattern})`, "u"),
  // DNI "12345678Z", NIE "X1234567L", NUSS (social security number) "28 12345678 40".
  taxNumberRe:
    /(?<![\p{L}\p{N}])(?:(?:[XYZ][ \t-]?\d{7}|\d{8})[ \t-]?[A-Z]|\d{2}[ \t/]?\d{8}[ \t/]?\d{2})(?![\p{L}\p{N}])/gu,
  // "28013 Madrid", "08001 BARCELONA", "E-28013 Madrid"
  postcodeLineRe: /^[ \t]*(?:E-)?(?:0[1-9]|[1-4]\d|5[0-2])\d{3}[ \t]+(?!(?:Euro|EUR)\b)\p{Lu}[\p{L}.' ()-]*?[ \t]*$/u,
  contactLineRe: /@|\b(?:Tel|Tel[ée]fono|Tfno|Fax|Correo|E-mail|Email|www)\b/iu,
  addressWordLineRe: /^[ \t]*(?:Señora|Señor|Sra\.|Sr\.|Doña|Don|Dña\.|D\.|A[ \t]+la[ \t]+atenci[óo]n[ \t]+de|A\/A|Destinatari[oa])[ \t]*:?[ \t]*$/iu,
  linePrefixRe: /^([ \t]*(?:(?:Señora|Señor|Sra\.|Sr\.|Srta\.|Doña|Don|Dña\.|D\.|c\/o)[ \t]+)?)(.*?)([ \t,.]*)$/u,
  // "A la atención de Sra. Ayesha Khan", "A/A: Ayesha Khan"
  anNameLineRe:
    /^([ \t]*(?:A[ \t]+la[ \t]+atenci[óo]n[ \t]+de|A\/A:?)[ \t]+(?:(?:Señora|Señor|Sra\.|Sr\.|Doña|Don|Dña\.|D\.)[ \t]+)?)(\p{Lu}[\p{L}'’.-]*(?:[ \t]+\p{Lu}[\p{L}'’.-]*){0,3})[ \t]*$/gmu,
  // "Hola Ayesha,", "Estimada Ayesha:". Not "Estimado cliente", "Estimada Sra." (salutationRe), "Hola a todos".
  greetingRe: new RegExp(
    String.raw`(?<![\p{L}\p{N}])(Hola|Estimad[oa]|Querid[oa])([ \t]+)` +
      String.raw`(?!(?:Señora|Señor|Sra|Sr|Srta|Doña|Don|Dña|Cliente|Clienta|Estudiante|Usuari[oa]|Contribuyente|Arrendatari[oa]|Inquilin[oa]|Interesad[oa]|Compañer[oa]|Tod[oa]s|Amig[oa]|Soci[oa]|Asegurad[oa])(?![\p{L}]))` +
      String.raw`(\p{Lu}[\p{L}'’-]*(?:[ \t]+\p{Lu}[\p{L}'’-]*)?)(?=[ \t]*[,:!]|[ \t]*$)`,
    "gmu",
  ),
  notANameRe: new RegExp(
    String.raw`^(?:${monthNames}|Señora|Señor|Sra|Sr|Doña|Don|Usted|Ustedes|Su|Sus|Nosotros|Nuestro|Nuestra|El|La|Los|Las|Un|Una|De|Del|Y|O|Director|Directora|Servicio|Alcalde|Alcaldesa|Delegado|Delegada)$`,
    "iu",
  ),
  // The street word comes first: "Calle Mayor 12, 3º B", "C/ Alcalá 45", "Piso 2", "Portal 3", "Apartado de Correos".
  streetRe: new RegExp(
    String.raw`(?<![\p{L}])(?:(?:${streetWords.join("|")}|av\.|piso|puerta|portal|escalera|esc\.|bloque|urbanizaci[óo]n|urb\.|apartado[ \t]+de[ \t]+correos)(?![\p{L}])|C\/)`,
    "iu",
  ),
  // In a sentence: "… vive en la calle Mayor 12, 3º B, 28013 Madrid". The house number is required.
  bodyStreetRe: new RegExp(
    String.raw`(?<=\S[ \t]+)(?:(?:${anyCaseFirst(streetWords)})(?![\p{L}])|C\/[ \t]?)` +
      String.raw`(?:[ \t]*(?:(?:de|del|la|las|los|el)(?![\p{L}])|\p{Lu}[\p{L}'’-]*)){1,6},?[ \t]+(?:n\.?[º°][ \t]*)?\d{1,4}(?![\p{N}])` +
      String.raw`(?:,?[ \t]*\d{1,2}[ºª°](?:[ \t]*[A-Za-z]{1,4}\.?)?)?(?:[ \t]*,?[ \t]*\d{5}[ \t]+\p{Lu}[\p{L}-]*)?`,
    "gu",
  ),

  orgWordRe: new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${orgWords})(?![\p{L}\p{N}])`, "u"),
  orgSuffixRe:
    /\p{L}*(?:ayuntamiento|universidad|universitat|agencia|ministerio|delegaci[óo]n|tribunal|juzgado|banco|caja|seguros?|servicios?|sociedad|hacienda|extranjer[íi]a|polic[íi]a|inmobiliaria|gestor[íi]a)(?![\p{L}\p{N}])/iu,
  homeIban: "ES",
  // Scams ask for gift cards, Paysafecard/Neosurf codes or crypto; offices take transfers, cards or direct debit.
  unusualPaymentRe:
    /\b(?:tarjetas?\s+regalo|paysafe\s?card|neosurf|transcash|google[\s-]?play|i[Tt]unes|bitcoin|cripto\w*|western\s+union|moneygram)\b/i,
  pressureRe:
    /(?<![\p{L}])(?:orden\s+de\s+(?:detenci[óo]n|arresto)|detenci[óo]n\s+inmediata|arresto|embargo\s+inmediato|(?:en|dentro\s+de)\s+(?:las\s+pr[óo]ximas\s+)?\d{1,2}\s*h(?:oras)?)(?![\p{L}])/iu,
  // No broadcast fee in Spain. SEPE (public employment service) counts as the employment/benefits office.
  letterTypeHints: {
    residence_permit: ["Extranjería", "Extranjeria", "TIE", "NIE", "estancia por estudios", "autorización de residencia", "toma de huellas", "Subdelegación del Gobierno"],
    health_insurance: ["seguro médico", "seguro medico", "seguro de salud", "tarjeta sanitaria", "asistencia sanitaria", "Seguridad Social"],
    tax: ["Agencia Tributaria", "AEAT", "Hacienda", "IRPF", "impuesto", "tributos"],
    rent: ["alquiler", "arrendamiento", "arrendador", "renta mensual", "fianza"],
    utility: ["Endesa", "Iberdrola", "Naturgy", "electricidad", "suministro", "factura de agua", "factura de gas"],
    university: ["universidad", "universitat", "matrícula", "matricula", "tasas académicas", "secretaría académica"],
    bank: ["banco", "cuenta corriente", "extracto", "tarjeta de débito", "tarjeta de crédito"],
    debt_collection: ["recobro", "gestión de cobro", "deuda pendiente", "reclamación de deuda", "burofax", "monitorio"],
    fine: ["multa", "sanción", "sancion", "DGT", "boletín de denuncia", "infracción"],
    jobcenter: ["SEPE", "prestación", "subsidio", "Servicio Público de Empleo"],
  },
};
