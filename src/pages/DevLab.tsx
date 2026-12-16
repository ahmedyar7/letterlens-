import { useEffect, useState } from "react";
import { ensureSignedIn } from "@/lib/firebase";
import { smokeCloud } from "@/lib/models";
import { enablePrivateMode, hasPromptApi, nanoStatus, type NanoStatus } from "@/lib/nano";
import { runOcr } from "@/lib/ocr";
import { extractInCloudRoute, extractOnDeviceRoute } from "@/lib/extract";
import { SAMPLE_RECIPIENT } from "@/lib/profile";
import { redact } from "@/lib/redact";
import type { ExtractionResult, SampleOracle } from "@/types";
import { rulesSelfTest } from "@/lib/rulesSelfTest";
import { scoreRow, toMarkdown, type Score } from "@/lib/score";
import { validate } from "@/lib/validate";
import { hintsFor, packFor } from "@/lib/countries";
import type { CountryPack } from "@/lib/countries/types";

// Day 1 test harness. Not the real UI — that starts on Day 2.
// Route B here is for testing with the FAKE sample letters only; text is redacted with the fictional
// SAMPLE_RECIPIENT profile before it is sent.

type Row = {
  sample: SampleOracle;
  ocr?: { text: string; confidence: number; ms: number };
  result?: ExtractionResult;
  error?: string;
  score?: Score;
};

export default function DevLab() {
  const [uid, setUid] = useState<string>();
  const [status, setStatus] = useState<NanoStatus>();
  const [progress, setProgress] = useState<number>();
  const [smoke, setSmoke] = useState<string>();
  const [samples, setSamples] = useState<SampleOracle[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [route, setRoute] = useState<"A" | "B">("A");
  const [busy, setBusy] = useState(false);
  const [pasted, setPasted] = useState("");
  const [pastedOut, setPastedOut] = useState<string>();
  const [rulesResult, setRulesResult] = useState<string>();

  useEffect(() => {
    ensureSignedIn().then((u) => setUid(u.uid)).catch((e) => setUid(`ERROR: ${e.message}`));
    nanoStatus().then(setStatus);
    fetch("/samples/samples.json").then((r) => r.json()).then(setSamples).catch(() => setSamples([]));
  }, []);

  async function runSmoke() {
    setSmoke("…");
    try {
      const r = await smokeCloud.generateContent("Say hi in one short sentence.");
      setSmoke(`${r.response.text()}  [inferenceSource: ${r.response.inferenceSource}]`);
    } catch (e) {
      setSmoke(`ERROR: ${(e as Error).message}`);
    }
  }

  async function extract(text: string, pack = packFor("de")) {
    // Route B only ever receives redacted text (CLAUDE.md privacy rules 1–2).
    return route === "A" ? extractOnDeviceRoute(text, pack)
      : extractInCloudRoute(redact(text, { profile: SAMPLE_RECIPIENT, pack }).redacted, pack);
  }

  async function runAll() {
    setBusy(true);
    const out: Row[] = [];
    for (const sample of samples) {
      const row: Row = { sample };
      const pack: CountryPack = packFor(sample.country ?? "de"); // plan.md step 3: each sample with its own country
      try {
        row.ocr = await runOcr(`/samples/${sample.file}`, undefined, pack.ocrLang);
        row.result = await extract(row.ocr.text, pack);
        // P-09: score what the user sees, the validated result, against the ORIGINAL OCR text (like the app does).
        row.score = scoreRow(sample, validate(row.result.data, row.ocr.text, undefined, hintsFor(pack), pack));
      } catch (e) {
        row.error = (e as Error).message;
      }
      out.push(row);
      setRows([...out]); // never console.log the row: it holds OCR text + the extraction
    }
    setBusy(false);
  }

  async function runPasted() {
    setPastedOut("…");
    try {
      const r = await extract(pasted);
      setPastedOut(JSON.stringify(r, null, 2));
    } catch (e) {
      setPastedOut(`ERROR: ${(e as Error).message}`);
    }
  }

  const passed = rows.filter((r) => r.score?.deadlineVerified).length;
  const markdown = () =>
    toMarkdown(route, rows.map((r) => ({ label: r.sample.label, score: r.score ?? null, source: r.result?.source, ms: r.result?.ms })));
  // Route A only runs when Nano is ready; otherwise the SDK could send the text to the cloud.
  const routeABlocked = route === "A" && status !== "available";
  const blockedNote = routeABlocked && (
    <p className="text-amber-700">Route A disabled: {routeAReason(status)}</p>
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6 font-sans text-sm">
      <h1 className="text-2xl font-bold">LetterLens — Day 1 Dev Lab</h1>

      <section className="space-y-1 rounded border p-4">
        <p>Signed in (anonymous) uid: <code>{uid ?? "…"}</code></p>
        <p>
          Gemini Nano status: <b>{status ?? "…"}</b>{" "}
          <button className="ml-2 rounded border px-2" onClick={() => nanoStatus().then(setStatus)}>refresh</button>
        </p>
        {(status === "downloadable" || status === "downloading") && (
          <button
            className="rounded bg-black px-3 py-1 text-white"
            onClick={() =>
              enablePrivateMode(setProgress)
                .then(() => nanoStatus().then(setStatus))
                .catch((e) => alertless(e))
            }
          >
            Enable private mode {progress !== undefined && `(${progress}%)`}
          </button>
        )}
      </section>

      <section className="space-y-2 rounded border p-4">
        <h2 className="font-semibold">1. Cloud smoke test (checks AI Logic + App Check)</h2>
        <button className="rounded border px-3 py-1" onClick={runSmoke}>Run</button>
        {smoke && <pre className="whitespace-pre-wrap">{smoke}</pre>}
      </section>

      <section className="space-y-2 rounded border p-4">
        <h2 className="font-semibold">2. Sample letters: OCR → extraction</h2>
        <label className="mr-4">
          <input type="radio" checked={route === "A"} onChange={() => setRoute("A")} /> Route A (ONLY_ON_DEVICE)
        </label>
        <label>
          <input type="radio" checked={route === "B"} onChange={() => setRoute("B")} /> Route B (ONLY_IN_CLOUD, samples only)
        </label>
        <div>
          <button disabled={busy || !samples.length || routeABlocked} className="rounded bg-black px-3 py-1 text-white disabled:opacity-40" onClick={runAll}>
            {busy ? "Running…" : `Run all ${samples.length} samples`}
          </button>
          {rows.length > 0 && <span className="ml-3">Deadline correct and verified: <b>{passed}/{rows.length}</b></span>}
          {rows.length > 0 && !busy && (
            <button className="ml-3 rounded border px-3 py-1" onClick={() => void navigator.clipboard.writeText(markdown())}>
              Copy as Markdown table
            </button>
          )}
        </div>
        {blockedNote}
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b"><th>Sample</th><th>OCR conf.</th><th>Type</th><th>Deadline (verified)</th><th>Amount (verified)</th><th>Source</th><th>Model ms</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sample.file} className="border-b align-top">
                <td>{r.sample.label}</td>
                <td>{r.ocr?.confidence ?? "–"}</td>
                <td>{mark(r.score?.typeOk)} {r.result?.data.letterType}</td>
                <td>{mark(r.score?.deadlineOk)} ({mark(r.score?.deadlineVerified)}) {r.result?.data.deadlines.map((d) => d.dateIso).join(", ")}</td>
                <td>{mark(r.score?.amountOk)} ({mark(r.score?.amountVerified)}) {r.result?.data.amounts.map((a) => a.value).join(", ")}</td>
                <td>{r.result?.source}</td>
                <td>{r.result?.ms ?? r.error?.slice(0, 80)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-gray-500">OCR text and JSON are not logged to the console (privacy rule). Use the DEV JSON panel on the Home page to inspect a result.</p>
      </section>

      <section className="space-y-2 rounded border p-4">
        <h2 className="font-semibold">3. Paste text (quick prompt testing)</h2>
        <textarea className="h-32 w-full rounded border p-2" value={pasted} onChange={(e) => setPasted(e.target.value)} />
        <button className="rounded border px-3 py-1 disabled:opacity-40" onClick={runPasted} disabled={!pasted || routeABlocked}>Extract with Route {route}</button>
        {blockedNote}
        {pastedOut && <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded bg-gray-50 p-2">{pastedOut}</pre>}
      </section>
      {import.meta.env.DEV && (
        <section className="space-y-2 rounded border p-4">
          <h2 className="font-semibold">4. Firestore rules self-test (DEV only)</h2>
          <p className="text-gray-500">Writes one valid deadline (must succeed), then one with an extra ocrText field (must be rejected). Both test docs are deleted.</p>
          <button
            className="rounded border px-3 py-1"
            onClick={() => {
              setRulesResult("…");
              rulesSelfTest().then(setRulesResult).catch((e: unknown) => setRulesResult(`ERROR: ${(e as Error).message}`));
            }}
          >
            Run rules self-test
          </button>
          {rulesResult && <p className="font-mono">{rulesResult}</p>}
        </section>
      )}
    </main>
  );
}

function routeAReason(status?: NanoStatus) {
  if (!hasPromptApi())
    return "LanguageModel is not defined. Enable chrome://flags/#prompt-api-for-gemini-nano-multimodal-input and relaunch Chrome.";
  switch (status) {
    case undefined:
      return "checking Gemini Nano status…";
    case "unavailable":
      return "Gemini Nano is unavailable on this device. See chrome://on-device-internals for the reason.";
    case "downloadable":
      return "Gemini Nano is not downloaded yet. Click Enable private mode.";
    case "downloading":
      return "Gemini Nano is still downloading. Wait, then click refresh.";
    default:
      return status;
  }
}

function mark(ok?: boolean) {
  return ok === undefined ? "" : ok ? "✅" : "❌";
}

function alertless(e: unknown) {
  console.error(e); // never use alert(): it blocks the page
}
