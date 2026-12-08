import { useState } from "react";
import { Cloud, Copy, Languages, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import NeedsInternet from "@/components/NeedsInternet";
import StateMessage from "@/components/StateMessage";
import RedactionPreviewDialog from "@/components/RedactionPreviewDialog";
import RouteBadge from "@/components/RouteBadge";
import { useExplain } from "@/hooks/useExplain";
import { useCloud } from "@/hooks/useCloud";
import { useNano } from "@/hooks/useNano";
import { useT } from "@/hooks/useT";
import type { AnalysisResult } from "@/lib/analysis";
import { splitLtrRuns } from "@/lib/bidi";
import { getConfig } from "@/lib/config";
import { packFor } from "@/lib/countries";
import { LANGUAGE_BY_CODE, type ExplainLang } from "@/lib/languages";

// Explain more (D3.3). Every request: redaction preview → Approve & send. Results stay in memory for this letter.
// Explanations are rendered as plain text (no HTML, no Markdown) and are never saved or logged.

const EXPLAIN_BADGE_HELP = { on_device: "xl.helpDevice", in_cloud: "xl.helpCloud" } as const;

export default function ExplainPanel({ result }: { result: AnalysisResult }) {
  const { state, done, request, approve, cancel } = useExplain(result);
  const cloud = useCloud();
  const cloudReady = cloud === "ready";
  const { t } = useT();
  // the reply draft is written in the letter's language (plan.md step 4)
  const letterLang = { lang: t(`letterLang.${packFor(result.extraction.country).nanoInputLang}`) };
  // Which languages to offer comes from Remote Config (filtered to the allow-list in languages.ts; never empty).
  const [languages] = useState(() => getConfig().explainLanguages.map((code) => LANGUAGE_BY_CODE[code]));
  const [lang, setLang] = useState<ExplainLang>(() => languages[0]?.code ?? "en");
  const language = LANGUAGE_BY_CODE[lang];
  const langName = t(`xl.lang.${lang}`);
  const shown = done[lang];
  const sending = state.phase === "sending";
  // P-07: English runs on the device when Gemini Nano is ready (useExplain decides; this only labels the button).
  const nano = useNano();
  const onDevice = lang === "en" && nano.status === "available";

  function copyReply(text: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(t("common.copied")))
      .catch(() => toast.error(t("common.copyFailed")));
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Languages className="size-5 text-primary" aria-hidden />
          {t("xl.title")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {t("xl.lead")}
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        <div role="group" aria-label={t("xl.langAria")} className="flex flex-wrap gap-2">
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
              {done[l.code] && <span className="sr-only">{t("xl.explainedSr")}</span>}
            </Button>
          ))}
        </div>

        {!shown && (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => request(lang)} disabled={sending || (!onDevice && !cloudReady)}>
              {onDevice ? <Lock aria-hidden /> : <Cloud aria-hidden />} {t("xl.explainIn", { lang: langName })}
              {onDevice && t("xl.onDevice")}
            </Button>
            {!onDevice && cloud !== "ready" && <NeedsInternet status={cloud} />}
          </div>
        )}

        {sending && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {state.phase === "sending" && state.onDevice
                ? t("xl.writingDevice")
                : t("xl.asking")}
            </p>
            {state.phase === "sending" && state.onDevice && (
              <Button variant="outline" size="sm" onClick={cancel}>
                {t("cancel")}
              </Button>
            )}
          </div>
        )}

        {state.phase === "error" && state.lang === lang && (
          <StateMessage
            variant="error"
            title={t("xl.failed")}
            body={state.message}
            primary={
              // An on-device failure never offers a reload: that would throw away the letter and its result.
              state.retryable || state.onDevice
                ? { label: t("common.tryAgain"), onClick: () => request(lang), disabled: !state.onDevice && !cloudReady }
                : { label: t("common.reloadPage"), onClick: () => window.location.reload() }
            }
            secondary={
              // An on-device failure never goes to the cloud by itself: the user chooses, then approves the preview.
              state.onDevice ? { label: t("xl.useCloud"), onClick: () => request(lang, { cloud: true }), disabled: !cloudReady } : undefined
            }
          />
        )}

        {shown && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RouteBadge source={shown.source} mismatch={shown.sourceMismatch} help={t(EXPLAIN_BADGE_HELP[shown.source === "on_device" ? "on_device" : "in_cloud"])} size="sm" />
              <span className="text-xs text-muted-foreground">{t("xl.answeredIn", { s: (shown.ms / 1000).toFixed(1) })}</span>
            </div>

            <section aria-labelledby="explanation-heading" className="space-y-2">
              <h3 id="explanation-heading" className="text-sm font-semibold">
                {t("xl.explanation", { lang: langName })}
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

            {shown.replyDe ? (
              <section aria-labelledby="reply-heading" className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id="reply-heading" className="text-sm font-semibold">
                    {t("xl.reply", letterLang)}
                  </h3>
                  <Button variant="outline" size="sm" onClick={() => copyReply(shown.replyDe)}>
                    <Copy aria-hidden /> {t("common.copy")}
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
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="outline" size="sm" onClick={() => request(lang, { cloud: true })} disabled={sending || !cloudReady}>
                  <Cloud aria-hidden /> {t("xl.getReply", letterLang)}
                </Button>
                {cloud !== "ready" && <NeedsInternet status={cloud} />}
              </div>
            )}

            {shown.leftoverPlaceholders && (
              <p className="text-xs text-muted-foreground">{t("common.placeholders")}</p>
            )}
            <p className="border-t pt-3 text-xs text-muted-foreground">
              {t("xl.disclaimer")}
            </p>
          </div>
        )}
      </CardContent>

      {state.phase === "previewing" && (
        <RedactionPreviewDialog
          key={state.requestId}
          open
          title={t("xl.sendTitle")}
          description={t("xl.sendDesc")}
          preview={state.preview}
          onApprove={approve}
          onCancel={cancel}
          offline={!cloudReady}
          offlineMessage={cloud === "reload" ? t("xl.reloadOffline") : undefined}
        />
      )}
    </Card>
  );
}
