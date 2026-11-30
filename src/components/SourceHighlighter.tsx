import { useEffect, useRef } from "react";
import { Lock } from "lucide-react";
import type { TextSpan } from "@/lib/validate";

interface Props {
  text: string;
  /** undefined = no field selected · null = selected field has no match in the text · span = highlight it */
  activeSpan: TextSpan | null | undefined;
}

export default function SourceHighlighter({ text, activeSpan }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const mark = markRef.current;
    if (!activeSpan || !box || !mark) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Scrolls this box only. scrollIntoView() would also scroll the page and hide the result's title.
    const top = mark.offsetTop - (box.clientHeight - mark.offsetHeight) / 2;
    box.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  }, [activeSpan]);

  const span = activeSpan && activeSpan.start < activeSpan.end && activeSpan.end <= text.length ? activeSpan : null;

  return (
    <section aria-labelledby="letter-text-heading" className="space-y-3 rounded-xl border bg-card p-5 shadow-soft">
      <h2 id="letter-text-heading" className="flex flex-wrap items-baseline justify-between gap-x-3 text-base font-semibold">
        Letter text
        <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
          <Lock className="size-3" aria-hidden /> stays on this device
        </span>
      </h2>
      <p className="text-sm text-muted-foreground">Click a deadline or an amount to see where the letter says it.</p>
      {activeSpan === null && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          This field couldn't be found in the letter text — please verify it.
        </p>
      )}
      <div ref={boxRef} className="relative max-h-[60vh] overflow-y-auto rounded-lg border bg-background p-4 text-[15px] leading-relaxed whitespace-pre-wrap">
        {span ? (
          <>
            {text.slice(0, span.start)}
            <mark ref={markRef} className="rounded-sm bg-marker px-0.5 text-foreground ring-2 ring-marker-strong">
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
