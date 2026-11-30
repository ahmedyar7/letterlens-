import { CalendarCheck, Languages, Quote, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// Four promises under the hero. Each one must match the code (CLAUDE.md, HowItWorks.tsx):
// validate.ts (source sentence) · consent + redaction hooks · explain.ts (languages) · firestore.rules (metadata only).

const ITEMS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Quote,
    title: "Every answer shows its source",
    text: "Click a deadline or an amount and the sentence lights up in your letter. If it isn't there, you're told to verify it.",
  },
  {
    icon: ShieldCheck,
    title: "You approve what's sent",
    text: "Your letter never leaves your device without your approval, and your personal details are removed first.",
  },
  {
    icon: Languages,
    title: "Explained in your language",
    text: "Urdu, Arabic, Turkish or English, with a polite German reply you can send.",
  },
  {
    icon: CalendarCheck,
    title: "Deadlines you won't miss",
    text: "Add them to your calendar or a private list. Only the date and a few facts are saved, never the letter.",
  },
];

export default function TrustStrip() {
  return (
    <section aria-label="What LetterLens does" className="border-t pt-8">
      <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map((i) => (
          <li key={i.title} className="space-y-1.5">
            <i.icon className="size-5 text-primary" aria-hidden />
            <p className="font-semibold">{i.title}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{i.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
