import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { Cloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cloudHintKey, useCloud } from "@/hooks/useCloud";
import { useT } from "@/hooks/useT";
import { splitAt } from "@/lib/i18n";
import { toUserError } from "@/lib/analysis";
import { auth, isPopupCancelled, linkGoogle, signOutGoogle } from "@/lib/firebase";

// P-20: anonymous by default; linking to Google keeps the same deadlines and makes them reachable on other devices.

/** The Google email, "" for a Google account without one, null when anonymous or signed out. */
const googleEmail = (u: User | null) => (u && !u.isAnonymous ? (u.email ?? "") : null);

export default function AccountLink() {
  const [email, setEmail] = useState<string | null>(() => googleEmail(auth.currentUser));
  const [busy, setBusy] = useState(false);
  const cloud = useCloud();
  const { t, plural } = useT();
  useEffect(() => onAuthStateChanged(auth, (u) => setEmail(googleEmail(u))), []);

  async function link() {
    setBusy(true);
    try {
      const { user, moved } = await linkGoogle();
      setEmail(googleEmail(user));
      toast.success(moved ? plural("acc.moved", moved) : t("acc.linked"));
    } catch (e) {
      if (!isPopupCancelled(e)) toast.error(toUserError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await signOutGoogle();
      toast(t("acc.signedOut"));
    } catch (e) {
      toast.error(toUserError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="account-heading" className="space-y-3 rounded-xl border bg-card p-5 shadow-soft sm:p-6">
      <h2 id="account-heading" className="flex items-center gap-2 text-lg font-semibold">
        <Cloud className="size-5" aria-hidden /> {t("acc.heading")}
      </h2>
      {email === null ? (
        <>
          <p className="text-sm text-muted-foreground">
            {t("acc.intro")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={link} disabled={busy || cloud !== "ready"}>
              {t("acc.signIn")}
            </Button>
            {cloud !== "ready" && <span className="text-sm text-muted-foreground">{t(cloudHintKey(cloud))}</span>}
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {splitAt(t("acc.linkedTo"), "email")[0]}
            {email ? <strong className="font-medium text-foreground">{email}</strong> : t("acc.aGoogleAccount")}
            {splitAt(t("acc.linkedTo"), "email")[1]} {t("acc.linkedBody")}
          </p>
          <Button variant="outline" onClick={signOut} disabled={busy}>
            {t("acc.signOut")}
          </Button>
        </>
      )}
    </section>
  );
}
