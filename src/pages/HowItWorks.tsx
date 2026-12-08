import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import PageHeader from "@/components/PageHeader";
import RouteDiagram from "@/components/RouteDiagram";
import { useT } from "@/hooks/useT";

// "How it works" (Day 4 Part A, finding 13). Every claim here must match CLAUDE.md and the code:
// extraction ONLY_ON_DEVICE / ONLY_IN_CLOUD (models.ts), consent + redaction (useLetterAnalysis, useExplain),
// checklist PREFER_ON_DEVICE with an allow-listed input (checklist.ts), metadata-only Firestore (firestore.rules),
// profile in localStorage only (profile.ts), Remote Config limited to model names + prompt text (config.ts),
// service worker without runtime caching (vite.config.ts).

// P-21: the rows are translated; the developer notes below stay English (marked lang="en").
const ROW_KEYS = ["hw.r1", "hw.r2", "hw.r3", "hw.r4", "hw.r5", "hw.r6"] as const;

const UNDER_THE_HOOD: { title: string; text: string }[] = [
  {
    title: "Firebase AI Logic hybrid inference",
    text: "LetterLens uses Firebase AI Logic, which can run a prompt with Gemini Nano in Chrome or with Gemini in the cloud. The app chooses the inference mode per task.",
  },
  {
    title: "Extraction: ONLY_ON_DEVICE",
    text: "When Gemini Nano is ready, the letter is read with InferenceMode.ONLY_ON_DEVICE. We deliberately don't use PREFER_ON_DEVICE here: on a device without the model it would silently send the unredacted letter to the cloud. The app also checks that Nano is ready before every on-device call, and any on-device error opens the consent dialog instead of falling back.",
  },
  {
    title: "Cloud: ONLY_IN_CLOUD, after redaction and approval",
    text: "Without Gemini Nano, and for Explain more, the text first goes through redaction on the device (your profile, pattern rules for the recipient address block, IBANs, tax and reference numbers, emails, phone numbers, names after Frau/Herr or a greeting, and dates of birth, plus personal details Gemini Nano found). You see exactly what will be sent and approve it; only then is it sent with ONLY_IN_CLOUD. The placeholders in the answer are filled back in on your device.",
  },
  {
    title: "Checklist: PREFER_ON_DEVICE",
    text: "The checklist is the one task that may switch to the cloud by itself, because its input is built from an allow-list of extracted facts (letter type, dates, amounts, actions), redacted, and never contains the letter text.",
  },
  {
    title: "Where each answer was made",
    text: "The On-device / Cloud badge comes from the SDK's inferenceSource on each response, not from what the app intended. Every deadline and amount is checked against the letter text before it's shown as found.",
  },
  {
    title: "Security and storage",
    text: "App Check is required for every AI call, so only this app can use them. You're signed in anonymously, unless you sign in with Google in Settings to see your deadlines on other devices. Firestore security rules accept only the metadata fields of a deadline, so the letter text can't be stored. Remote Config can change model names and prompt text, never where data goes. A service worker caches only the app's own files, so letters can be read with Wi-Fi off; AI answers and database data are never cached.",
  },
];

export default function HowItWorks() {
  const { t } = useT();
  const rows = ROW_KEYS.map((k) => ({ what: t(`${k}.what`), where: t(`${k}.where`), sent: t(`${k}.sent`) }));
  return (
    <article className="mx-auto max-w-5xl space-y-10">
      <PageHeader title={t("hw.title")}>
        {t("hw.lead")}
      </PageHeader>

      <section aria-labelledby="diagram-heading" className="space-y-4">
        <h2 id="diagram-heading" className="text-xl font-semibold">
          {t("hw.diagram")}
        </h2>
        <RouteDiagram />
      </section>

      <section aria-labelledby="steps-heading" className="space-y-4">
        <h2 id="steps-heading" className="text-xl font-semibold">
          {t("hw.steps")}
        </h2>
        {/* Table on wide screens; stacked cards below sm so it stays readable at 375 px. */}
        <div className="hidden overflow-hidden rounded-xl border bg-card shadow-soft sm:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">{t("hw.colWhat")}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{t("hw.colWhere")}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{t("hw.colSent")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.what} className="border-t align-top">
                  <th scope="row" className="w-1/4 p-4 font-semibold">{r.what}</th>
                  <td className="p-4">{r.where}</td>
                  <td className="p-4">{r.sent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="space-y-2 sm:hidden">
          {rows.map((r) => (
            <li key={r.what} className="space-y-1 rounded-xl border bg-card p-4 text-sm">
              <p className="font-medium">{r.what}</p>
              <p>
                <span className="text-muted-foreground">{t("hw.where")}</span>
                {r.where}
              </p>
              <p>
                <span className="text-muted-foreground">{t("hw.sent")}</span>
                {r.sent}
              </p>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          {t("hw.servers")}
        </p>
      </section>

      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button variant="outline" className="group">
            <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
            {t("hw.hood")}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent lang="en" className="grid gap-x-10 gap-y-6 pt-6 md:grid-cols-2">
          {UNDER_THE_HOOD.map((s) => (
            <section key={s.title} className="space-y-1.5">
              <h3 className="font-semibold">{s.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </section>
          ))}
        </CollapsibleContent>
      </Collapsible>

      <p>
        <Link to="/" className="rounded text-sm underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {t("hw.back")}
        </Link>
      </p>
    </article>
  );
}
