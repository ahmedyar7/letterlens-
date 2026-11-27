import type { UserProfile } from "./redact";

// Test fixture only (imported by *.test.ts, never by app code). FICTIONAL data: the same fictional recipient as
// the SAMPLE letters in public/samples. Never put real personal data here.

export const TEST_PROFILE: UserProfile = { fullName: "Ayesha Khan", address: "Leopoldstraße 112\n80802 München" };

export const TEST_LETTER = `ARD ZDF Deutschlandradio Beitragsservice
50656 Köln

Frau
Ayesha Khan
Leopoldstraße 112
80802 München

Beitragsnummer 512 345 678
Datum: 20.11.2026

Sehr geehrte Frau Khan,

für den Zeitraum 01.10.2026 bis 31.12.2026 ist ein Betrag von 55,08 Euro offen.
Bitte überweisen Sie den Betrag bis zum 15.12.2026 auf das Konto
IBAN DE00 1234 5678 9012 3456 78.
Fragen? E-Mail: service@beispiel-beitrag.de oder Telefon 0221 506100.
Ihr Zeichen: A-2026-48812

Mit freundlichen Grüßen
Ihr Beitragsservice`;
