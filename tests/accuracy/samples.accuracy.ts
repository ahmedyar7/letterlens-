import { readFileSync } from "node:fs";
import { createWorker, type Worker } from "tesseract.js";
import { afterAll, expect, it } from "vitest";
import { packFor } from "@/lib/countries";
import { addPeriod, findDates, findLetterDate, findRelativePeriods } from "@/lib/dates";
import { SAMPLE_RECIPIENT } from "@/lib/profile";
import { redact } from "@/lib/redact";
import { amountSpellings, checkLetterType, suggestCountry } from "@/lib/validate";
import type { SampleOracle } from "@/types";

// Offline accuracy on the fictional sample letters (`npm run accuracy`): Tesseract + each country's rules, the same
// redaction as Route B. No Gemini: it measures whether the letter's facts are FINDABLE (so validate() can confirm the
// model's answer) and whether redaction holds. Dev Lab (/dev, Chrome) measures the models themselves.

const samples: SampleOracle[] = JSON.parse(readFileSync("public/samples/samples.json", "utf8"));
const workers = new Map<string, Promise<Worker>>();
const ocr = (lang: string) => {
  if (!workers.has(lang)) workers.set(lang, createWorker(lang, 1, { langPath: "public/tesseract/lang", gzip: true, cacheMethod: "none" }));
  return workers.get(lang)!;
};
const rows: string[] = [];
const mark = (ok: boolean) => (ok ? "✅" : "❌");
const flat = (s: string) => s.replace(/\s+/g, " ");

afterAll(async () => {
  for (const w of workers.values()) await (await w).terminate();
  const header = "| Sample | Country | OCR conf. | Deadline found | Amount found | Type keywords | Country check | Redaction |\n|---|---|---|---|---|---|---|---|";
  console.log(`\n${header}\n${rows.join("\n")}\n`);
});

it.each(samples.map((s) => [s.file, s] as const))("%s", async (_file, s) => {
  const pack = packFor(s.country ?? "de");
  const { data } = await (await ocr(pack.ocrLang)).recognize(readFileSync(`public/samples/${s.file}`));
  const text = data.text;

  const letterDate = findLetterDate(text, pack);
  const calculated = letterDate ? findRelativePeriods(text, pack).filter((p) => p.from === "letter").map((p) => addPeriod(letterDate, p, pack)) : [];
  const deadlineOk = s.expectedDeadline === null || [...findDates(text, pack), ...calculated].includes(s.expectedDeadline);
  const amountOk = s.expectedAmount === null || amountSpellings(s.expectedAmount).some((a) => flat(text).includes(a));
  const typeOk = checkLetterType(s.expectedLetterType, text, pack.letterTypeHints) === null;
  const countryOk = suggestCountry(text, pack) === null;
  const redactedRaw = redact(text, { profile: SAMPLE_RECIPIENT, pack }).redacted;
  const redacted = flat(redactedRaw);
  const leaks = (s.mustRedact ?? []).filter((v) => redacted.includes(v));
  // the cloud route only sees the redacted text: it must keep every date and the amount (plan.md item 6)
  const keptDates = findDates(redactedRaw, pack).length === findDates(text, pack).length;
  const keptAmount = s.expectedAmount === null || !amountOk || amountSpellings(s.expectedAmount).some((a) => redacted.includes(a));

  rows.push(
    `| ${s.file} | ${pack.code} | ${Math.round(data.confidence)} | ${mark(deadlineOk)} | ${mark(amountOk)} | ${mark(typeOk)} | ${mark(countryOk)} | ${leaks.length ? `❌ ${leaks.join(", ")}` : "✅"} |`,
  );
  // gates: a regression here means real letters would lose a confirmed date or leak a personal detail
  expect(leaks, "personal details left after redaction").toEqual([]);
  expect(deadlineOk, "expected deadline not findable in the OCR text").toBe(true);
  expect(amountOk, "expected amount not in the OCR text").toBe(true);
  expect(countryOk, "the letter's own country rules found no date").toBe(true);
  expect(keptDates, `redaction removed a date: ${JSON.stringify(findDates(text, pack))} -> ${JSON.stringify(findDates(redactedRaw, pack))}`).toBe(true);
  expect(keptAmount, "redaction removed the amount").toBe(true);
});
