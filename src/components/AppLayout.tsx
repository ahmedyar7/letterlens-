import { Suspense, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { FlaskConical, RefreshCw, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import ErrorBoundary from "@/components/ErrorBoundary";
import PrivateModeButton from "@/components/PrivateModeButton";
import { useCloud } from "@/hooks/useCloud";
import { toUserError } from "@/lib/analysis";
import { initConfig } from "@/lib/config";
import { ensureSignedIn } from "@/lib/firebase";
import { isNanoOverridden } from "@/lib/nano";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-2.5 py-1.5 text-sm sm:px-3 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
    isActive ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
  }`;

/**
 * Service-worker update notice (Day 4 Part A, finding 15). vite-plugin-pwa's plain registerSW.js never reloads the
 * page; with autoUpdate the new worker takes over silently (skipWaiting + clientsClaim). This open page still runs
 * the old code, so we say a new version is ready and let the user reload when they're done reading.
 * No toast on the very first install (there was no controller before).
 */
function useUpdateNotice() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    const hadController = Boolean(sw.controller);
    const onChange = () => {
      if (!hadController) return;
      toast("A new version is ready.", {
        description: "Reload when you're done with this letter.",
        duration: Number.POSITIVE_INFINITY,
        action: { label: "Reload", onClick: () => window.location.reload() },
      });
    };
    sw.addEventListener("controllerchange", onChange);
    return () => sw.removeEventListener("controllerchange", onChange);
  }, []);
}

/** Shaped like a page (title + content blocks), so there's no layout jump when the page arrives. */
function PageSkeleton() {
  return (
    <div className="max-w-3xl space-y-4" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
    </div>
  );
}

export default function AppLayout() {
  const cloud = useCloud();
  const { pathname } = useLocation();
  useUpdateNotice();

  // Remote Config: once per page load, in the background. Never awaited; defaults apply until it has loaded.
  useEffect(() => initConfig(), []);

  // Anonymous sign-in on start (ensureSignedIn shares one promise, so StrictMode can't sign in twice).
  // Offline (or App Check stalled): don't try and don't toast. This runs again when the browser is back online
  // (a failed attempt resets ensureSignedIn's promise, so it really retries).
  useEffect(() => {
    if (cloud !== "ready") return;
    ensureSignedIn().catch((e: unknown) => {
      if (navigator.onLine) toast.error(`Couldn't connect to LetterLens. ${toUserError(e).message}`);
    });
  }, [cloud]);

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      {cloud === "offline" && (
        <div role="status" className="flex items-center justify-center gap-2 bg-muted px-4 py-1 text-center text-xs text-foreground">
          <WifiOff className="size-3.5 shrink-0" aria-hidden />
          Offline: letters are still read on your device. Cloud features need internet.
        </div>
      )}
      {cloud === "reload" && (
        <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-muted px-4 py-1 text-center text-xs text-foreground">
          <RefreshCw className="size-3.5 shrink-0" aria-hidden />
          <span>Back online. Reload the page to use cloud features (letters on this device still work).</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded font-medium underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Reload
          </button>
        </div>
      )}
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
          {/* Below sm the nav gets its own full-width row under the logo, so 4 links fit at 375 px. */}
          <nav aria-label="Main" className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto">
            <NavLink to="/" end className={navClass}>
              Home
            </NavLink>
            <NavLink to="/deadlines" className={navClass}>
              Deadlines
            </NavLink>
            <NavLink to="/settings" className={navClass}>
              Settings
            </NavLink>
            <NavLink to="/how-it-works" className={navClass}>
              How it works
            </NavLink>
          </nav>
          <div className="ml-auto">
            <PrivateModeButton />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:py-8">
        {/* keyed by path: going to another page clears a crash */}
        <ErrorBoundary key={pathname}>
          {/* Lazy pages: a failed chunk load (e.g. old page after a deploy) is caught by the boundary above. */}
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 text-xs text-muted-foreground">
          <span>LetterLens · #BuildHybridAI</span>
          <span>Sample letters are fictional.</span>
          <NavLink to="/how-it-works" className="rounded underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            How LetterLens keeps your letter private
          </NavLink>
        </div>
      </footer>
      <Toaster richColors closeButton />
    </div>
  );
}
