import { useEffect, useRef } from "react";
import { Lock } from "lucide-react";
import type { TextSpan } from "@/lib/validate";

interface Props {
  text: string;
  /** undefined = no field selected · null = selected field has no match in the text · span = highlight it */
  activeSpan: TextSpan | null | undefined;
}

export default function SourceHighlighter({ text, activeSpan }: Props) {
  const markRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!activeSpan || !markRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    markRef.current.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [activeSpan]);

  const span = activeSpan && activeSpan.start < activeSpan.end && activeSpan.end <= text.length ? activeSpan : null;

  return (
    <section aria-labelledby="letter-text-heading" className="space-y-2 rounded-xl border p-4">
      <h2 id="letter-text-heading" className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold">
        Letter text
        <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
          <Lock className="size-3" aria-hidden /> stays on this device
        </span>
      </h2>
      {activeSpan === null && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          This field couldn't be found in the letter text — please verify it.
        </p>
      )}
      <div className="max-h-[60vh] overflow-y-auto rounded-md bg-muted/40 p-3 text-[15px] leading-relaxed whitespace-pre-wrap">
        {span ? (
          <>
            {text.slice(0, span.start)}
            <mark ref={markRef} className="rounded-sm bg-yellow-200 px-0.5 text-foreground ring-2 ring-yellow-400">
              {text.slice(span.start, span.end)}
            </mark>
            {text.slice(span.end)}
          </>
        ) : (
          text
        )}
      </div>
    </section>
  );
}
