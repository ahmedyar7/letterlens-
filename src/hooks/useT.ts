import { useMemo, useSyncExternalStore } from "react";
import { dateLocale, getUiLang, plural, relative, subscribeUiLang, translate, type MsgKey, type Params } from "@/lib/i18n";

/** P-21: the interface language. Components that call it re-render when the user picks another language. */
export function useT() {
  const lang = useSyncExternalStore(subscribeUiLang, getUiLang, () => "en" as const);
  return useMemo(
    () => ({
      lang,
      t: (key: MsgKey, params?: Params) => translate(lang, key, params),
      plural: (base: string, n: number) => plural(lang, base, n),
      relative: (days: number) => relative(lang, days),
      dateLocale: dateLocale(lang),
    }),
    [lang],
  );
}
