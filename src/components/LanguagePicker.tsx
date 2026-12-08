import { Languages } from "lucide-react";
import { useT } from "@/hooks/useT";
import { setUiLang, UI_LANGS, type UiLang } from "@/lib/i18n";

/** P-21: native select, so keyboard and screen readers work without extra code. */
export default function LanguagePicker() {
  const { lang, t } = useT();
  return (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Languages className="size-4" aria-hidden />
      <span className="sr-only">{t("lang.label")}</span>
      <select
        value={lang}
        onChange={(e) => setUiLang(e.target.value as UiLang)}
        className="rounded-md border bg-card px-1.5 py-1 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {UI_LANGS.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
