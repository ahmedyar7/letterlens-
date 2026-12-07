import { CalendarCheck, Languages, Quote, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useT } from "@/hooks/useT";

// Four promises under the hero. Each one must match the code (CLAUDE.md, HowItWorks.tsx):
// validate.ts (source sentence) · consent + redaction hooks · explain.ts (languages) · firestore.rules (metadata only).

const ITEMS: { icon: LucideIcon; key: "source" | "approve" | "lang" | "deadlines" }[] = [
  { icon: Quote, key: "source" },
  { icon: ShieldCheck, key: "approve" },
  { icon: Languages, key: "lang" },
  { icon: CalendarCheck, key: "deadlines" },
];

export default function TrustStrip() {
  const { t } = useT();
  return (
    <section aria-label={t("ts.aria")} className="border-t pt-8">
      <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map((i) => (
          <li key={i.key} className="space-y-1.5">
            <i.icon className="size-5 text-primary" aria-hidden />
            <p className="font-semibold">{t(`ts.${i.key}.title`)}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{t(`ts.${i.key}.text`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
