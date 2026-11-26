import { useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import PrivateModeButton from "@/components/PrivateModeButton";
import { toUserError } from "@/lib/analysis";
import { ensureSignedIn } from "@/lib/firebase";
import { isNanoOverridden } from "@/lib/nano";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
    isActive ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
  }`;

export default function AppLayout() {
  // Anonymous sign-in once on start (ensureSignedIn shares one promise, so StrictMode can't sign in twice).
  useEffect(() => {
    ensureSignedIn().catch((e: unknown) => {
      toast.error(`Couldn't connect to LetterLens. ${toUserError(e).message}`);
    });
  }, []);

  return (
    <div className="min-h-svh bg-background">
      {isNanoOverridden() && (
        <div role="status" className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
          <FlaskConical className="size-3.5 shrink-0" aria-hidden />
          Test mode: simulating a device without Gemini Nano (?nano=on to turn off)
        </div>
      )}
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div className="min-w-0">
            <NavLink to="/" className="text-lg font-bold tracking-tight">
              LetterLens
            </NavLink>
            <p className="text-xs text-muted-foreground">Don't just translate the letter. Know what to do.</p>
          </div>
          <nav aria-label="Main" className="flex gap-1">
            <NavLink to="/" end className={navClass}>
              Home
            </NavLink>
            <NavLink to="/deadlines" className={navClass}>
              Deadlines
            </NavLink>
          </nav>
          <div className="ml-auto">
            <PrivateModeButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
      <Toaster richColors closeButton />
    </div>
  );
}
