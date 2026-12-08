import { useId, useSyncExternalStore } from "react";
import { useT } from "@/hooks/useT";
import { getConfig } from "@/lib/config";
import { BETA_COUNTRIES, getCountry, setCountry, subscribeCountry } from "@/lib/country";
import type { Country } from "@/types";

/**
 * plan.md step 2: "Letter from". Picks the country rules a letter is read with. Native select (keyboard and screen
 * readers for free). Renders nothing while Germany is the only country, so it appears once a second pack exists.
 */
export default function CountryPicker({ className }: { className?: string }) {
  const country = useSyncExternalStore(subscribeCountry, getCountry, () => "de" as const);
  const { t } = useT();
  const id = useId();
  const countries = getConfig().enabledCountries;
  if (countries.length < 2) return null;
  return (
    <div className={`flex items-center gap-2 text-sm ${className ?? ""}`}>
      <label htmlFor={id} className="font-medium">
        {t("country.label")}
      </label>
      <select
        id={id}
        value={country}
        onChange={(e) => setCountry(e.target.value as Country)}
        className="rounded-md border bg-card px-2 py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {countries.map((c) => (
          <option key={c} value={c}>
            {BETA_COUNTRIES.has(c) ? t("country.beta", { name: t(`country.${c}`) }) : t(`country.${c}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
