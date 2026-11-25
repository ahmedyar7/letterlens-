import { useEffect, useState } from "react";
import { ensureSignedIn } from "@/lib/firebase";
import { smokeCloud } from "@/lib/models";
import { enablePrivateMode, nanoStatus, type NanoStatus } from "@/lib/nano";
import { runOcr } from "@/lib/ocr";
import { extractInCloudRoute, extractOnDeviceRoute } from "@/lib/extract";
import type { ExtractionResult, SampleOracle } from "@/types";

// Day 1 test harness. Not the real UI — that starts on Day 2.
// Route B here is for testing with the FAKE sample letters only (no redaction yet).

type Row = {
  sample: SampleOracle;
  ocr?: { text: string; confidence: number; ms: number };
  result?: ExtractionResult;
  error?: string;
  deadlineOk?: boolean;
  amountOk?: boolean;
  typeOk?: boolean;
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

  async function extract(text: string) {
    return route === "A" ? extractOnDeviceRoute(text) : extractInCloudRoute(text);
  }

  async function runAll() {
    setBusy(true);
    const out: Row[] = [];
    for (const sample of samples) {
      const row: Row = { sample };
      try {
        row.ocr = await runOcr(`/samples/${sample.file}`);
        row.result = await extract(row.ocr.text);
        const d = row.result.data;
        row.typeOk = d.letterType === sample.expectedLetterType;
        row.deadlineOk =
          sample.expectedDeadline === null
            ? d.deadlines.length === 0
            : d.deadlines.some((x) => x.dateIso === sample.expectedDeadline);
        row.amountOk =
          sample.expectedAmount === null
            ? true
            : d.amounts.some((x) => Math.abs(x.value - sample.expectedAmount!) < 0.01);
      } catch (e) {
        row.error = (e as Error).message;
      }
      out.push(row);
      setRows([...out]);
      console.log(sample.file, row);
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

  const passed = rows.filter((r) => r.deadlineOk).length;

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
          <button disabled={busy || !samples.length} className="rounded bg-black px-3 py-1 text-white disabled:opacity-40" onClick={runAll}>
            {busy ? "Running…" : `Run all ${samples.length} samples`}
          </button>
          {rows.length > 0 && <span className="ml-3">Deadline correct: <b>{passed}/{rows.length}</b> (target ≥ 4/5)</span>}
        </div>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b"><th>Sample</th><th>OCR conf.</th><th>Type</th><th>Deadline</th><th>Amount</th><th>Source</th><th>Model ms</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sample.file} className="border-b align-top">
                <td>{r.sample.label}</td>
                <td>{r.ocr?.confidence ?? "–"}</td>
                <td>{mark(r.typeOk)} {r.result?.data.letterType}</td>
                <td>{mark(r.deadlineOk)} {r.result?.data.deadlines.map((d) => d.dateIso).join(", ")}</td>
                <td>{mark(r.amountOk)} {r.result?.data.amounts.map((a) => a.value).join(", ")}</td>
                <td>{r.result?.source}</td>
                <td>{r.result?.ms ?? r.error?.slice(0, 80)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-gray-500">Full OCR text + JSON for each sample is logged in the DevTools console.</p>
      </section>

      <section className="space-y-2 rounded border p-4">
        <h2 className="font-semibold">3. Paste text (quick prompt testing)</h2>
        <textarea className="h-32 w-full rounded border p-2" value={pasted} onChange={(e) => setPasted(e.target.value)} />
        <button className="rounded border px-3 py-1" onClick={runPasted} disabled={!pasted}>Extract with Route {route}</button>
        {pastedOut && <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded bg-gray-50 p-2">{pastedOut}</pre>}
      </section>
    </main>
  );
}

function mark(ok?: boolean) {
  return ok === undefined ? "" : ok ? "✅" : "❌";
}

function alertless(e: unknown) {
  console.error(e); // never use alert(): it blocks the page
}
