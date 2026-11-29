import { Link } from "react-router-dom";
import { Camera, ListChecks, Lock, LockOpen, Play, ShieldCheck, Upload } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useNano } from "@/hooks/useNano";
import type { NanoStatus } from "@/lib/nano";

// First-run welcome (D4.1; Day 4 Part A, finding 11). An inline card, never a modal: the upload panel below stays
// usable, and "Try a sample letter" runs the whole flow in one click. Step 3 must be TRUE for this device.

interface Step {
  icon: LucideIcon;
  title: string;
  text: string;
}

function privacyStep(status: NanoStatus | undefined): Step {
  switch (status) {
    case "available":
      return {
        icon: Lock,
        title: "Private on this device",
        text: "Gemini Nano reads the letter on your computer. Your letter isn't sent anywhere.",
      };
    case "downloadable":
    case "downloading":
      return {
        icon: ShieldCheck,
        title: "Private mode needs a one-time download",
        text: "Until then, LetterLens asks before sending anything, with your personal details removed.",
      };
    default:
      // "unavailable", and while the first check runs (undefined): the cautious wording is always true.
      return {
        icon: LockOpen,
        title: "Your letter stays private",
        text: "This device can't run the private model, so LetterLens asks before sending anything, with your personal details removed.",
      };
  }
}

interface Props {
  onTrySample: () => void;
  onUseOwn: () => void;
  onSkip: () => void;
}

export default function Welcome({ onTrySample, onUseOwn, onSkip }: Props) {
  const { status } = useNano();
  const steps: Step[] = [
    { icon: Camera, title: "Snap or paste a letter", text: "A photo of the letter, or its text." },
    {
      icon: ListChecks,
      title: "See what to do",
      text: "The deadline, the amount and the next step, each linked to the sentence in your letter.",
    },
    privacyStep(status),
  ];

  return (
    <Card role="region" aria-labelledby="welcome-heading" className="border-primary/20 bg-muted/30">
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="welcome-heading" className="text-lg font-semibold">
            Welcome to LetterLens
          </h2>
          <button
            type="button"
            onClick={onSkip}
            className="shrink-0 rounded text-sm text-muted-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Skip
          </button>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-lg bg-background p-3">
              <s.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div className="space-y-0.5">
                <p className="text-sm font-medium">
                  <span className="sr-only">Step {i + 1}: </span>
                  {s.title}
                </p>
                <p className="text-sm text-muted-foreground">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onTrySample}>
            <Play aria-hidden /> Try a sample letter
          </Button>
          <Button variant="outline" onClick={onUseOwn}>
            <Upload aria-hidden /> Use my own letter
          </Button>
          <Link
            to="/how-it-works"
            className="rounded text-sm underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            How LetterLens keeps your letter private
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
