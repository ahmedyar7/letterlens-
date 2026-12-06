import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Camera, FileImage, FolderOpen, Lock, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MAX_INPUT_CHARS, MAX_PAGES, MIN_TEXT_CHARS, TOO_MUCH_TEXT, visibleChars, type AnalysisInput } from "@/lib/analysis";
import { prepareImage } from "@/lib/image";
import type { SampleOracle } from "@/types";

const MAX_BYTES = 15 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png"];

function fileProblem(file: File): string | null {
  const name = file.name.toLowerCase();
  if (file.type === "image/heic" || file.type === "image/heif" || /\.(heic|heif)$/.test(name)) {
    return "iPhone photos: export as JPEG first.";
  }
  if (!ACCEPTED.includes(file.type)) return "Please choose a JPEG or PNG photo of the letter.";
  if (file.size > MAX_BYTES) return "This photo is larger than 15 MB. Please use a smaller one.";
  return null;
}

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
  return (
    <div className="space-y-4">
      <Tabs defaultValue="photo" className="w-full">
        <TabsList className="w-full">
          <TabsTrigger value="photo">Photo</TabsTrigger>
          <TabsTrigger value="text">Paste text</TabsTrigger>
          <TabsTrigger value="sample">Try a sample</TabsTrigger>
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
        Your letter is read on this device. Nothing is sent unless you approve it.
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
  const full = files.length >= MAX_PAGES;

  /** Adds pages. A bad file is skipped with a message; the good ones are still added. */
  const choose = useCallback(
    (picked: Iterable<File> | File | undefined | null) => {
      if (!picked) return;
      const list = picked instanceof File ? [picked] : Array.from(picked);
      if (list.length === 0) return;
      let p: string | null = null;
      const next = [...files];
      for (const f of list) {
        const bad = fileProblem(f);
        if (bad) p = bad;
        else if (next.length >= MAX_PAGES) p = `A letter can have up to ${MAX_PAGES} pages.`;
        else next.push(f);
      }
      if (next[0] && next[0] !== files[0]) setPreview(next[0]);
      setFiles(next);
      setProblem(p);
    },
    [files, setPreview],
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
        choose(f);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [choose, disabled]);

  async function submit() {
    if (files.length === 0) return;
    setPreparing(true);
    try {
      onSubmit({ kind: "image", images: await Promise.all(files.map((f) => prepareImage(f))) });
    } catch {
      setProblem("We couldn't open this image. Try another photo.");
    } finally {
      setPreparing(false);
    }
  }

  return (
    <div className="space-y-3">
      <label htmlFor={inputId} className="sr-only">
        Photo of the letter (JPEG or PNG)
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          choose(e.target.files);
          e.target.value = ""; // allow picking the same file again
        }}
      />
      {/* Phones: opens the back camera directly (Day 4 Part A, finding 12). Desktops show the file picker. */}
      <label htmlFor={cameraId} className="sr-only">
        Take a photo of the letter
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
          choose(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={full} onClick={() => cameraRef.current?.click()}>
          <Camera aria-hidden /> {files.length ? "Photo of the next page" : "Take a photo"}
        </Button>
        <Button type="button" variant="outline" disabled={full} onClick={() => inputRef.current?.click()}>
          <FolderOpen aria-hidden /> {files.length ? "Add a page" : "Choose files"}
        </Button>
      </div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose a photo of the letter, or drop it here"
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
          choose(e.dataTransfer.files);
        }}
        className={`flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 ${
          dragging ? "border-primary bg-secondary" : "border-input bg-muted/40 hover:border-primary/60 hover:bg-secondary/60"
        }`}
      >
        {preview ? (
          <img src={preview} alt="Selected letter" className="max-h-56 rounded-md border object-contain" />
        ) : (
          <>
            <Upload className="size-7 text-primary" aria-hidden />
            <span className="font-medium">Drop a photo here, or click to choose</span>
            <span className="text-sm text-muted-foreground">
              JPEG or PNG, up to 15 MB each. A letter with several pages: add one photo per page, up to {MAX_PAGES}. You can
              also paste with Ctrl+V.
            </span>
          </>
        )}
      </div>
      {files.length > 0 && (
        <ol className="space-y-1 text-sm text-muted-foreground" aria-label="Pages, in reading order">
          {files.map((f, i) => (
            <li key={`${i}-${f.name}`} className="flex items-center gap-1.5">
              <FileImage className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">
                Page {i + 1}: {f.name}
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={() => removePage(i)} aria-label={`Remove page ${i + 1}`}>
                Remove
              </Button>
            </li>
          ))}
        </ol>
      )}
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
      <Button size="lg" onClick={submit} disabled={files.length === 0 || disabled || preparing}>
        {preparing ? "Preparing…" : files.length > 1 ? `Read letter (${files.length} pages)` : "Read letter"}
      </Button>
    </div>
  );
}

function TextTab({ onSubmit, disabled }: Props) {
  const [text, setText] = useState("");
  const id = useId();
  const enough = visibleChars(text) >= MIN_TEXT_CHARS;
  const tooLong = text.length > MAX_INPUT_CHARS;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Letter text</Label>
      <Textarea
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste the German letter here…"
        className="min-h-48"
        aria-describedby={`${id}-count`}
      />
      <p id={`${id}-count`} className="text-sm text-muted-foreground">
        {text.length} characters{!enough && ` · at least ${MIN_TEXT_CHARS} needed`}
        {tooLong && <span className="text-destructive"> · {TOO_MUCH_TEXT}</span>}
      </p>
      <Button size="lg" onClick={() => onSubmit({ kind: "text", text })} disabled={!enough || tooLong || disabled}>
        Read letter
      </Button>
    </div>
  );
}

function SampleTab({ onSubmit, disabled }: Props) {
  const [samples, setSamples] = useState<SampleOracle[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [file, setFile] = useState<string>("");
  const groupName = useId();

  useEffect(() => {
    let alive = true;
    fetch("/samples/samples.json")
      .then((r) => r.json() as Promise<SampleOracle[]>)
      .then((s) => {
        if (!alive) return;
        setSamples(s);
        setFile((f) => f || s[0]?.file || "");
      })
      .catch(() => alive && setLoadError(true));
    return () => {
      alive = false;
    };
  }, []);

  const selected = samples.find((s) => s.file === file);
  if (loadError) return <p className="text-sm text-destructive">Couldn't load the sample letters.</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_9.5rem] sm:items-start">
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-medium">Sample letter (fictional)</legend>
          {samples.map((s) => (
            <label
              key={s.file}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
                s.file === file ? "border-primary bg-secondary/70" : "hover:bg-muted/60"
              }`}
            >
              <input
                type="radio"
                name={groupName}
                value={s.file}
                checked={s.file === file}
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
              alt={`Sample letter: ${selected.label}`}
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
        Read sample letter
      </Button>
    </div>
  );
}
