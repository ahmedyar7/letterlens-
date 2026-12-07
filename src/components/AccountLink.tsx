import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { Cloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CLOUD_HINT, useCloud } from "@/hooks/useCloud";
import { toUserError } from "@/lib/analysis";
import { auth, isPopupCancelled, linkGoogle, signOutGoogle } from "@/lib/firebase";

// P-20: anonymous by default; linking to Google keeps the same deadlines and makes them reachable on other devices.

/** The Google email, "" for a Google account without one, null when anonymous or signed out. */
const googleEmail = (u: User | null) => (u && !u.isAnonymous ? (u.email ?? "") : null);

export default function AccountLink() {
  const [email, setEmail] = useState<string | null>(() => googleEmail(auth.currentUser));
  const [busy, setBusy] = useState(false);
  const cloud = useCloud();
  useEffect(() => onAuthStateChanged(auth, (u) => setEmail(googleEmail(u))), []);

  async function link() {
    setBusy(true);
    try {
      const { user, moved } = await linkGoogle();
      setEmail(googleEmail(user));
      toast.success(
        moved
          ? `Signed in. ${moved} deadline${moved === 1 ? "" : "s"} from this browser were added to your account.`
          : "Linked. Your deadlines are now in your Google account.",
      );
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
      toast("Signed out. Your deadlines stay in your Google account.");
    } catch (e) {
      toast.error(toUserError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="account-heading" className="space-y-3 rounded-xl border bg-card p-5 shadow-soft sm:p-6">
      <h2 id="account-heading" className="flex items-center gap-2 text-lg font-semibold">
        <Cloud className="size-5" aria-hidden /> Your deadlines on other devices
      </h2>
      {email === null ? (
        <>
          <p className="text-sm text-muted-foreground">
            Saved deadlines are kept for this browser only. Link a Google account to open them on another device, and to
            keep them if this browser&apos;s data is cleared. Google learns that you use LetterLens and your account gets
            your email address. Only the deadline details are stored, never your letters.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={link} disabled={busy || cloud !== "ready"}>
              Sign in with Google
            </Button>
            {cloud !== "ready" && <span className="text-sm text-muted-foreground">{CLOUD_HINT[cloud]}</span>}
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Linked to {email ? <strong className="font-medium text-foreground">{email}</strong> : "a Google account"}. Sign in
            with the same account on another device to see your deadlines. On a shared computer, sign out when you&apos;re
            done.
          </p>
          <Button variant="outline" onClick={signOut} disabled={busy}>
            Sign out
          </Button>
        </>
      )}
    </section>
  );
}
