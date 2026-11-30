import { CalendarCheck, Cloud, FileText, ListChecks, Lock, ScanText, ShieldCheck, UserCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// How one letter travels (How it works). Two zones: your device, and the cloud behind a gate. The gate is the point:
// redaction + your approval. Every box must match models.ts and the consent hooks.

function Box({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <li className="flex items-start gap-3 rounded-lg border bg-card p-3.5">
      <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
    </li>
  );
}

export default function RouteDiagram() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_12.5rem_minmax(0,1fr)] lg:items-stretch">
      <section aria-labelledby="zone-device" className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
        <h3 id="zone-device" className="flex items-center gap-2 font-semibold text-emerald-950">
          <Lock className="size-4" aria-hidden /> On your device
        </h3>
        <ol className="space-y-2.5">
          <Box icon={ScanText} title="Reads the photo" text="Text recognition runs in this browser." />
          <Box icon={FileText} title="Understands the letter" text="Gemini Nano finds dates, amounts and next steps." />
          <Box icon={ShieldCheck} title="Checks every answer" text="Each date and amount is compared with the letter text." />
        </ol>
      </section>

      <section
        aria-labelledby="zone-gate"
        className="flex flex-col justify-center gap-4 rounded-xl border-2 border-dashed border-marker-strong bg-marker/25 p-4 sm:p-5"
      >
        <h3 id="zone-gate" className="font-semibold">
          The gate
        </h3>
        <ol className="space-y-3 text-sm">
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Personal details are removed
          </li>
          <li className="flex items-start gap-2">
            <FileText className="mt-0.5 size-4 shrink-0" aria-hidden /> You can see exactly what will be sent
          </li>
          <li className="flex items-start gap-2">
            <UserCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> You approve, or the letter isn't sent
          </li>
        </ol>
      </section>

      <section aria-labelledby="zone-cloud" className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-4 sm:p-5">
        <h3 id="zone-cloud" className="flex items-center gap-2 font-semibold text-sky-950">
          <Cloud className="size-4" aria-hidden /> Gemini in the cloud
        </h3>
        <ol className="space-y-2.5">
          <Box icon={FileText} title="Understands the letter" text="Only if your device can't, and only redacted." />
          <Box icon={Cloud} title="Explains it, drafts a reply" text="In your language, from the redacted text." />
        </ol>
      </section>

      <ul className="grid gap-2.5 sm:grid-cols-2 lg:col-span-3">
        <Box icon={ListChecks} title="Checklist: automatic hybrid" text="Never sees the letter, only the redacted facts, so it may run on either side." />
        <Box icon={CalendarCheck} title="Saved deadlines" text="Only the date, title, sender, amount and letter type are stored." />
      </ul>
    </div>
  );
}
