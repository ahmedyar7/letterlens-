import { Link } from "react-router-dom";
import { Camera, ListChecks, Lock, LockOpen, Play, ShieldCheck, Upload } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNano } from "@/hooks/useNano";
import { useT } from "@/hooks/useT";
import type { NanoStatus } from "@/lib/nano";

// First-run welcome (D4.1; Day 4 Part A, finding 11). An inline card, never a modal: the upload panel below stays
// usable, and "Try a sample letter" runs the whole flow in one click. Step 3 must be TRUE for this device.

interface Step {
  icon: LucideIcon;
  /** i18n key prefix: `${key}.title` and `${key}.text` */
  key: "wel.snap" | "wel.see" | "wel.device" | "wel.download" | "wel.private";
}

function privacyStep(status: NanoStatus | undefined): Step {
  switch (status) {
    case "available":
      return { icon: Lock, key: "wel.device" };
    case "downloadable":
    case "downloading":
      return { icon: ShieldCheck, key: "wel.download" };
    default:
      // "unavailable", and while the first check runs (undefined): the cautious wording is always true.
      return { icon: LockOpen, key: "wel.private" };
  }
}

interface Props {
  onTrySample: () => void;
  onUseOwn: () => void;
  onSkip: () => void;
}

export default function Welcome({ onTrySample, onUseOwn, onSkip }: Props) {
  const { status } = useNano();
  const { t } = useT();
  const steps: Step[] = [{ icon: Camera, key: "wel.snap" }, { icon: ListChecks, key: "wel.see" }, privacyStep(status)];

  return (
    <section aria-labelledby="welcome-heading" className="space-y-5 rounded-xl border border-primary/25 bg-secondary/60 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="welcome-heading" className="text-lg font-semibold">
          {t("wel.heading")}
        </h2>
        <button
          type="button"
          onClick={onSkip}
          className="shrink-0 rounded text-sm text-muted-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t("wel.skip")}
        </button>
      </div>
      <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.key} className="space-y-1">
            <s.icon className="mb-2 size-5 text-primary" aria-hidden />
            <p className="text-sm font-semibold">
              <span className="sr-only">{t("wel.step", { n: i + 1 })} </span>
              {t(`${s.key}.title`)}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">{t(`${s.key}.text`)}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button size="lg" onClick={onTrySample}>
          <Play aria-hidden /> {t("wel.trySample")}
        </Button>
        <Button size="lg" variant="outline" onClick={onUseOwn}>
          <Upload aria-hidden /> {t("wel.useOwn")}
        </Button>
        <Link
          to="/how-it-works"
          className="rounded text-sm underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t("wel.howPrivate")}
        </Link>
      </div>
    </section>
  );
}
