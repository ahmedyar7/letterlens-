import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Camera, FileImage, FolderOpen, Lock, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MAX_INPUT_CHARS, MAX_PAGES, MIN_TEXT_CHARS, tooMuchText, visibleChars, type AnalysisInput } from "@/lib/analysis";
import { heicToPng, prepareImage } from "@/lib/image";
import { useT } from "@/hooks/useT";
import { getCountry, subscribeCountry } from "@/lib/country";
import type { SampleOracle } from "@/types";

const MAX_BYTES = 15 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/heic,image/heif,.heic,.heif,application/pdf";

function fileKind(file: File): "image" | "heic" | "pdf" | null {
  const name = file.name.toLowerCase();
  if (file.type === "image/heic" || file.type === "image/heif" || /\.(heic|heif)$/.test(name)) return "heic";
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  return file.type === "image/jpeg" || file.type === "image/png" ? "image" : null;
}

const png = (blob: Blob, name: string) => new File([blob], name, { type: "image/png" });

/** Object URL for the thumbnail: created when a file is chosen, revoked on change and unmount. */
function useObjectUrl() {
  const [url, setUrl] = useState<string | null>(null);
  const current = useRef<string | null>(null);
  const set = useCallback((blob: Blob | null) => {
    if (current.current) URL.revokeObjectURL(current.current);
    current.current = blob ? URL.createObjectURL(blob) : null;
    setUrl(current.current);
  }, []);
  useEffect(
    () => () => {
      if (current.current) URL.revokeObjectURL(current.current);
    },
    [],
  );
  return [url, set] as const;
}

interface Props {
  onSubmit: (input: AnalysisInput) => void;
  disabled?: boolean;
}

export default function UploadPanel({ onSubmit, disabled }: Props) {
  const { t } = useT();
  return (
    <div className="space-y-4">
      <Tabs defaultValue="photo" className="w-full">
        <TabsList className="w-full">
          <TabsTrigger value="photo">{t("up.tabPhoto")}</TabsTrigger>
          <TabsTrigger value="text">{t("up.tabText")}</TabsTrigger>
          <TabsTrigger value="sample">{t("up.tabSample")}</TabsTrigger>
        </TabsList>
        <TabsContent value="photo" className="pt-3">
          <PhotoTab onSubmit={onSubmit} disabled={disabled} />
        </TabsContent>
        <TabsContent value="text" className="pt-3">
          <TextTab onSubmit={onSubmit} disabled={disabled} />
        </TabsContent>
        <TabsContent value="sample" className="pt-3">
          <SampleTab onSubmit={onSubmit} disabled={disabled} />
        </TabsContent>
      </Tabs>
      <p className="flex items-center gap-2 border-t pt-4 text-sm text-muted-foreground">
        <Lock className="size-4 shrink-0" aria-hidden />
        {t("up.private")}
      </p>
    </div>
  );
}

function PhotoTab({ onSubmit, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const cameraId = useId();
  // P-17: one photo per page, in the order they were added.
  const [files, setFiles] = useState<File[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [preview, setPreview] = useObjectUrl();
  // P-22/P-23: a PDF or HEIC is turned into PNG pages when it's added; the inputs are locked meanwhile, so `files` can't go stale.
  const [converting, setConverting] = useState(false);
  // P-22: the PDF's own text per page (empty for a scan); used instead of OCR when every page has it.
  const pdfText = useRef(new WeakMap<File, string>());
  const full = files.length >= MAX_PAGES;
  const { t } = useT();

  /** Adds pages. A bad file is skipped with a message; the good ones are still added. */
  const choose = useCallback(
    async (picked: Iterable<File> | File | undefined | null) => {
      if (!picked || converting) return;
      const list = picked instanceof File ? [picked] : Array.from(picked);
      if (list.length === 0) return;
      let p: string | null = null;
      const next = [...files];
      setConverting(true);
      try {
        for (const f of list) {
          const kind = fileKind(f);
          if (!kind) p = t("up.wrongType");
          else if (f.size > MAX_BYTES) p = t("up.tooBig");
          else if (next.length >= MAX_PAGES) p = t("up.maxPages", { n: MAX_PAGES });
          else if (kind === "image") next.push(f);
          else if (kind === "heic") {
            const converted = await heicToPng(f);
            if (converted) next.push(png(converted, f.name.replace(/\.\w+$/, ".png")));
            else p = t("up.heic");
          } else {
            try {
              const { readPdf } = await import("@/lib/pdf");
              const room = MAX_PAGES - next.length;
              const { pages, total } = await readPdf(f, room);
              pages.forEach((pg, i) => {
                const page = png(pg.image, t("up.pdfPage", { name: f.name, n: i + 1 }));
                pdfText.current.set(page, pg.text);
                next.push(page);
              });
              if (total > room) p = t("up.pdfCut", { n: room, max: MAX_PAGES });
            } catch (e) {
              const locked = e instanceof Error && e.name === "PasswordException";
              p = t(locked ? "up.pdfLocked" : navigator.onLine ? "up.pdfFailed" : "up.pdfOffline");
            }
          }
        }
      } finally {
        setConverting(false);
      }
      if (next[0] && next[0] !== files[0]) setPreview(next[0]);
      setFiles(next);
      setProblem(p);
    },
    [files, converting, setPreview, t],
  );

  function removePage(i: number) {
    const next = files.filter((_, j) => j !== i);
    if (next[0] !== files[0]) setPreview(next[0] ?? null);
    setFiles(next);
    setProblem(null);
  }

  // Ctrl+V an image from the clipboard (e.g. a screenshot).
  // Not while disabled: the panel stays mounted (hidden) while a result is shown.
  useEffect(() => {
    if (disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      // Array.from, not [...]: DataTransferItemList is only iterable with the "DOM.Iterable" lib, which tsconfig doesn't load.
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.kind === "file" && i.type.startsWith("image/"));
      const f = item?.getAsFile();
      if (f) {
        e.preventDefault();
        void choose(f);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [choose, disabled]);

  async function submit() {
    if (files.length === 0) return;
    // P-22: a PDF with a text layer on every page needs no OCR. Its text is handled like pasted text (same redaction).
    const texts = files.map((f) => pdfText.current.get(f) ?? "");
    const pdfOnly = texts.join("\n\n").trim();
    if (texts.every((x) => x.trim()) && visibleChars(pdfOnly) >= MIN_TEXT_CHARS) {
      onSubmit({ kind: "text", text: pdfOnly });
      return;
    }
    setPreparing(true);
    try {
      onSubmit({ kind: "image", images: await Promise.all(files.map((f) => prepareImage(f))) });
    } catch {
      setProblem(t("up.openFailed"));
    } finally {
      setPreparing(false);
    }
  }

  return (
    <div className="space-y-3">
      <label htmlFor={inputId} className="sr-only">
        {t("up.photoLabel")}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          // Copy first: clearing the value below empties the live FileList.
          void choose(Array.from(e.target.files ?? []));
          e.target.value = ""; // allow picking the same file again
        }}
      />
      {/* Phones: opens the back camera directly (Day 4 Part A, finding 12). Desktops show the file picker. */}
      <label htmlFor={cameraId} className="sr-only">
        {t("up.cameraLabel")}
      </label>
      <input
        ref={cameraRef}
        id={cameraId}
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void choose(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={full || converting} onClick={() => cameraRef.current?.click()}>
          <Camera aria-hidden /> {files.length ? t("up.nextPhoto") : t("up.takePhoto")}
        </Button>
        <Button type="button" variant="outline" disabled={full || converting} onClick={() => inputRef.current?.click()}>
          <FolderOpen aria-hidden /> {files.length ? t("up.addPage") : t("up.chooseFiles")}
        </Button>
      </div>
      <div
        role="button"
        tabIndex={0}
        aria-label={t("up.dropAria")}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void choose(e.dataTransfer.files);
        }}
        className={`flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 ${
          dragging ? "border-primary bg-secondary" : "border-input bg-muted/40 hover:border-primary/60 hover:bg-secondary/60"
        }`}
      >
        {preview ? (
          <img src={preview} alt={t("up.selectedAlt")} className="max-h-56 rounded-md border object-contain" />
        ) : (
          <>
            <Upload className="size-7 text-primary" aria-hidden />
            <span className="font-medium">{t("up.drop")}</span>
            <span className="text-sm text-muted-foreground">
              {t("up.dropHint", { n: MAX_PAGES })}
            </span>
          </>
        )}
      </div>
      {files.length > 0 && (
        <ol className="space-y-1 text-sm text-muted-foreground" aria-label={t("up.pagesAria")}>
          {files.map((f, i) => (
            <li key={`${i}-${f.name}`} className="flex items-center gap-1.5">
              <FileImage className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">
                {t("up.page", { n: i + 1, name: f.name })}
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={() => removePage(i)} aria-label={t("up.removePage", { n: i + 1 })}>
                {t("up.remove")}
              </Button>
            </li>
          ))}
        </ol>
      )}
      {converting && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("up.converting")}
        </p>
      )}
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
      <Button size="lg" onClick={submit} disabled={files.length === 0 || disabled || preparing || converting}>
        {preparing ? t("up.preparing") : files.length > 1 ? t("up.readPages", { n: files.length }) : t("up.read")}
      </Button>
    </div>
  );
}

function TextTab({ onSubmit, disabled }: Props) {
  const [text, setText] = useState("");
  const id = useId();
  const enough = visibleChars(text) >= MIN_TEXT_CHARS;
  const tooLong = text.length > MAX_INPUT_CHARS;
  const { t } = useT();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("up.textLabel")}</Label>
      <Textarea
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("up.textPlaceholder")}
        className="min-h-48"
        aria-describedby={`${id}-count`}
      />
      <p id={`${id}-count`} className="text-sm text-muted-foreground">
        {t("up.chars", { n: text.length })}
        {!enough && ` · ${t("up.minChars", { n: MIN_TEXT_CHARS })}`}
        {tooLong && <span className="text-destructive"> · {tooMuchText()}</span>}
      </p>
      <Button size="lg" onClick={() => onSubmit({ kind: "text", text })} disabled={!enough || tooLong || disabled}>
        {t("up.read")}
      </Button>
    </div>
  );
}

function SampleTab({ onSubmit, disabled }: Props) {
  const [samples, setSamples] = useState<SampleOracle[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [file, setFile] = useState<string>("");
  const groupName = useId();
  const { t } = useT();
  const country = useSyncExternalStore(subscribeCountry, getCountry, () => "de" as const);

  useEffect(() => {
    let alive = true;
    fetch("/samples/samples.json")
      .then((r) => r.json() as Promise<SampleOracle[]>)
      .then((s) => {
        if (!alive) return;
        setSamples(s);
      })
      .catch(() => alive && setLoadError(true));
    return () => {
      alive = false;
    };
  }, []);

  // plan.md step 3: only the samples of the chosen country, so a sample is always read with its own rules.
  const shown = samples.filter((s) => (s.country ?? "de") === country);
  const selected = shown.find((s) => s.file === file) ?? shown[0];
  if (loadError) return <p className="text-sm text-destructive">{t("up.samplesError")}</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_9.5rem] sm:items-start">
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-medium">{t("up.sampleLegend")}</legend>
          {shown.map((s) => (
            <label
              key={s.file}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
                s === selected ? "border-primary bg-secondary/70" : "hover:bg-muted/60"
              }`}
            >
              <input
                type="radio"
                name={groupName}
                value={s.file}
                checked={s === selected}
                onChange={() => setFile(s.file)}
                className="mt-1 size-4 shrink-0 accent-primary outline-none"
              />
              <span className="min-w-0">
                <span className="block font-medium">{s.label}</span>
                {s.description && <span className="block text-sm text-muted-foreground">{s.description}</span>}
              </span>
            </label>
          ))}
        </fieldset>
        {selected && (
          <div className="relative w-fit sm:mt-7">
            <img
              src={`/samples/${selected.file}`}
              alt={t("up.sampleAlt", { label: selected.label })}
              className="max-h-56 rounded-md border object-contain shadow-soft"
            />
            <span className="absolute top-2 left-2 rounded bg-red-700 px-1.5 py-0.5 text-[11px] font-bold text-white">SAMPLE</span>
          </div>
        )}
      </div>
      <Button
        size="lg"
        disabled={!selected || disabled}
        onClick={() => selected && onSubmit({ kind: "sample", sampleId: selected.file, imageUrl: `/samples/${selected.file}` })}
      >
        {t("up.readSample")}
      </Button>
    </div>
  );
}
