import { useState } from "react";
import { Cloud, Copy, Languages, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import NeedsInternet from "@/components/NeedsInternet";
import StateMessage from "@/components/StateMessage";
import RedactionPreviewDialog from "@/components/RedactionPreviewDialog";
import RouteBadge from "@/components/RouteBadge";
import { useExplain } from "@/hooks/useExplain";
import { useCloud } from "@/hooks/useCloud";
import type { AnalysisResult } from "@/lib/analysis";
import { splitLtrRuns } from "@/lib/bidi";
import { getConfig } from "@/lib/config";
import { LANGUAGE_BY_CODE, type ExplainLang } from "@/lib/languages";

// Explain more (D3.3). Every request: redaction preview → Approve & send. Results stay in memory for this letter.
// Explanations are rendered as plain text (no HTML, no Markdown) and are never saved or logged.

const EXPLAIN_BADGE_HELP =
  "Explanations always come from Gemini in the cloud. Personal details were removed first, and you approved what was sent.";

export default function ExplainPanel({ result }: { result: AnalysisResult }) {
  const { state, done, request, approve, cancel } = useExplain(result);
  const cloud = useCloud();
  const cloudReady = cloud === "ready";
  // Which languages to offer comes from Remote Config (filtered to the allow-list in languages.ts; never empty).
  const [languages] = useState(() => getConfig().explainLanguages.map((code) => LANGUAGE_BY_CODE[code]));
  const [lang, setLang] = useState<ExplainLang>(() => languages[0]?.code ?? "en");
  const language = LANGUAGE_BY_CODE[lang];
  const shown = done[lang];
  const sending = state.phase === "sending";

  function copyReply(text: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success("Copied"))
      .catch(() => toast.error("Couldn't copy. Select the text and copy it yourself."));
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Languages className="size-5 text-primary" aria-hidden />
          Explain more
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          A simple explanation in your language and a German reply draft. This uses Gemini in the cloud: you see
          exactly what is sent before anything leaves your device.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        <div role="group" aria-label="Explanation language" className="flex flex-wrap gap-2">
          {languages.map((l) => (
            <Button
              key={l.code}
              type="button"
              size="sm"
              // A toggle, not a call to action: selected = secondary + accent border (and aria-pressed), so the
              // result view keeps one primary button (Save deadline).
              variant={l.code === lang ? "secondary" : "outline"}
              className={l.code === lang ? "border-primary bg-card font-semibold text-primary hover:bg-card" : undefined}
              aria-pressed={l.code === lang}
              disabled={sending}
              onClick={() => setLang(l.code)}
            >
              <span lang={l.code} dir={l.dir}>
                {l.label}
              </span>
              {done[l.code] && <span className="sr-only"> (explained)</span>}
            </Button>
          ))}
        </div>

        {!shown && (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => request(lang)} disabled={sending || !cloudReady}>
              <Cloud aria-hidden /> Explain in {language.name}
            </Button>
            {cloud !== "ready" && <NeedsInternet status={cloud} />}
          </div>
        )}

        {sending && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Asking Gemini (personal details removed)…
          </p>
        )}

        {state.phase === "error" && state.lang === lang && (
          <StateMessage
            variant="error"
            title="The explanation didn't work."
            body={state.message}
            primary={
              state.retryable
                ? { label: "Try again", onClick: () => request(lang), disabled: !cloudReady }
                : { label: "Reload page", onClick: () => window.location.reload() }
            }
          />
        )}

        {shown && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RouteBadge source={shown.source} mismatch={shown.sourceMismatch} help={EXPLAIN_BADGE_HELP} size="sm" />
              <span className="text-xs text-muted-foreground">answered in {(shown.ms / 1000).toFixed(1)} s</span>
            </div>

            <section aria-labelledby="explanation-heading" className="space-y-2">
              <h3 id="explanation-heading" className="text-sm font-semibold">
                Explanation ({language.name})
              </h3>
              {/* Plain text only: React escapes it, nothing is parsed as HTML or Markdown. */}
              <div dir={language.dir} lang={language.code} className="text-base leading-loose whitespace-pre-wrap">
                {language.dir === "rtl"
                  ? splitLtrRuns(shown.explanation).map((part, i) =>
                      // Spaced numbers (reference, IBAN, phone) would show their groups in reverse order (bidi.ts).
                      i % 2 === 1 ? (
                        <bdi key={i} dir="ltr">
                          {part}
                        </bdi>
                      ) : (
                        part
                      ),
                    )
                  : shown.explanation}
              </div>
            </section>

            <section aria-labelledby="reply-heading" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="reply-heading" className="text-sm font-semibold">
                  Reply draft (German)
                </h3>
                <Button variant="outline" size="sm" onClick={() => copyReply(shown.replyDe)}>
                  <Copy aria-hidden /> Copy
                </Button>
              </div>
              <div
                dir="ltr"
                lang="de"
                className="rounded-lg border bg-background p-4 text-[15px] leading-relaxed whitespace-pre-wrap"
              >
                {shown.replyDe}
              </div>
            </section>

            {shown.leftoverPlaceholders && (
              <p className="text-xs text-muted-foreground">Some details are still shown as placeholders like [NAME_1].</p>
            )}
            <p className="border-t pt-3 text-xs text-muted-foreground">
              AI explanation. Check the original letter for anything important.
            </p>
          </div>
        )}
      </CardContent>

      {state.phase === "previewing" && (
        <RedactionPreviewDialog
          key={state.requestId}
          open
          title="Send this letter to Gemini to explain it?"
          description="Personal details are removed first. The answer comes back to this device, where your details are put back."
          preview={state.preview}
          approveLabel="Approve & send"
          onApprove={approve}
          onCancel={cancel}
          offline={!cloudReady}
          offlineMessage={cloud === "reload" ? "Reload the page to use cloud features (it was opened offline)." : undefined}
        />
      )}
    </Card>
  );
}
