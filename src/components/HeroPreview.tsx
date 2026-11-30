import { Check, Lock, ShieldCheck } from "lucide-react";
import DateTile from "@/components/DateTile";
import { useNano } from "@/hooks/useNano";
import { chipClass } from "@/lib/chip";

// Illustration on the home page: a fictional SAMPLE letter, the sentence LetterLens found in it, and the answer.
// Static markup, marked SAMPLE and "Example". It must stay true for this device: the route chip only says
// "On-device" when Gemini Nano is ready here.

export default function HeroPreview() {
  const { status } = useNano();
  const onDevice = status === "available";

  return (
    <figure aria-label="Example: a fictional sample letter, with the deadline LetterLens finds in it" className="relative mx-auto w-full max-w-md pb-32 sm:pb-28">
      {/* The letter */}
      <div aria-hidden className="relative rounded-xl border bg-card px-7 pt-7 pb-24 text-[13px] leading-relaxed text-foreground/80 shadow-lift select-none sm:px-9">
        <span className="absolute top-5 right-5 rounded border-2 border-red-700/60 px-1.5 py-0.5 text-[11px] font-bold text-red-700/80">SAMPLE</span>
        <div className="space-y-1.5">
          <div className="h-1.5 w-32 rounded-full bg-border" />
          <div className="h-1.5 w-20 rounded-full bg-border" />
        </div>
        <p className="mt-9 text-[15px] font-semibold text-foreground">Zahlungserinnerung</p>
        <p className="mt-3">Sehr geehrte Frau Khan,</p>
        <p className="mt-2">für Ihre Wohnung ist der Beitrag noch nicht bezahlt.</p>
        <p className="mt-2">
          Offener Betrag: <span className="marker marker-late font-medium text-foreground">55,08 Euro</span>
        </p>
        <p className="mt-2">
          Bitte überweisen Sie den Betrag <span className="marker font-medium text-foreground">bis zum 15.12.2026</span> auf das unten genannte Konto.
        </p>
      </div>

      {/* The answer */}
      <div aria-hidden className="hero-answer absolute inset-x-4 bottom-0 rounded-xl border bg-card p-4 shadow-lift select-none sm:right-0 sm:left-14">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">Example result</p>
          <span className={chipClass(onDevice ? "success" : "info", "sm")}>
            {onDevice ? <Lock /> : <ShieldCheck />}
            {onDevice ? "On-device" : "Asks first"}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <DateTile dateIso="2026-12-15" />
          <div className="min-w-0">
            <p className="font-semibold">Pay 55,08 € by 15.12.2026</p>
            <p className="text-sm text-muted-foreground">Or a late fee is added.</p>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-1.5 border-t pt-3 text-xs font-medium text-emerald-900">
          <Check className="size-3.5 shrink-0" />
          Found in letter: „bis zum 15.12.2026“
        </p>
      </div>
    </figure>
  );
}
