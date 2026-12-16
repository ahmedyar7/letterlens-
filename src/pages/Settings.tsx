import { useState, type FormEvent } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import AccountLink from "@/components/AccountLink";
import CountryPicker from "@/components/CountryPicker";
import PageHeader from "@/components/PageHeader";
import ProfileFields from "@/components/ProfileFields";
import StateMessage from "@/components/StateMessage";
import { useT } from "@/hooks/useT";
import { cleanAddress, cleanName, clearProfile, getProfile, isProfileSet, setProfile } from "@/lib/profile";
import type { UserProfile } from "@/lib/redact";

// The user's own name + address for local redaction (D3.1). localStorage only (profile.ts), never uploaded.

// What redact.ts (layer 1) removes. Keep in step with the rules there.
const REMOVED = ["set.rm1", "set.rm2", "set.rm3", "set.rm4", "set.rm5", "set.rm6", "set.rm7"] as const;

// Pattern rules can't recognise every name (e.g. other people mentioned in the text). Saving your own details
// here is the most reliable way to keep them out.

export default function Settings() {
  const [stored, setStored] = useState<UserProfile>(() => getProfile());
  const [fullName, setFullName] = useState(() => stored.fullName ?? "");
  const [address, setAddress] = useState(() => stored.address ?? "");
  const [storageBlocked, setStorageBlocked] = useState(false);
  const { t } = useT();

  function fill(p: UserProfile) {
    setStored(p);
    setFullName(p.fullName ?? "");
    setAddress(p.address ?? "");
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const next: UserProfile = { fullName: cleanName(fullName), address: cleanAddress(address) };
    if (isProfileSet(next)) {
      if (!setProfile(next)) {
        // Keep what was typed in the form; nothing was stored (D4.2).
        setStorageBlocked(true);
        return;
      }
    } else {
      clearProfile();
    }
    setStorageBlocked(false);
    fill(next);
    toast.success(t("set.saved"));
  }

  function clear() {
    const previous = getProfile();
    clearProfile();
    fill({});
    toast(t("set.cleared"), {
      action: isProfileSet(previous)
        ? {
            label: t("common.undo"),
            onClick: () => {
              setProfile(previous);
              fill(previous);
            },
          }
        : undefined,
    });
  }

  const nothingToClear = !isProfileSet(stored) && !fullName.trim() && !address.trim();

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader title={t("set.title")}>
        {t("set.lead")}
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
      <section aria-labelledby="profile-heading" className="space-y-5 rounded-xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="space-y-2">
          <h2 id="profile-heading" className="text-lg font-semibold">
            {t("set.yourDetails")}
          </h2>
          <p className="flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-950">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("set.usedOnly")}
          </p>
        </div>

        {storageBlocked && (
          <StateMessage
            variant="warning"
            title={t("set.blockedTitle")}
            body={t("set.blockedBody")}
          />
        )}

        <form onSubmit={save} className="space-y-4">
          <ProfileFields fullName={fullName} address={address} onFullName={setFullName} onAddress={setAddress} className="space-y-4" />
          <div className="flex flex-wrap gap-2">
            <Button type="submit">{t("set.save")}</Button>
            <Button type="button" variant="outline" onClick={clear} disabled={nothingToClear}>
              {t("set.clear")}
            </Button>
          </div>
        </form>

        <p className="text-sm text-muted-foreground">
          {t("set.samples")}
        </p>
      </section>

      <aside aria-labelledby="removed-heading" className="space-y-3 text-sm">
        <h2 id="removed-heading" className="text-base font-semibold">
          {t("set.removedHeading")}
        </h2>
        <ul className="space-y-2 text-muted-foreground">
          {REMOVED.map((r) => (
            <li key={r} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
              {t(r)}
            </li>
          ))}
        </ul>
        <p className="border-t pt-3 text-muted-foreground">
          {t("set.removedNote")}
        </p>
      </aside>
      </div>

      <CountryPicker />

      <AccountLink />
    </div>
  );
}
