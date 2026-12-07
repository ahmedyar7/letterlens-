import { Suspense, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { FlaskConical, RefreshCw, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import ActivityPanel from "@/components/ActivityPanel";
import ErrorBoundary from "@/components/ErrorBoundary";
import Logo from "@/components/Logo";
import LanguagePicker from "@/components/LanguagePicker";
import PrivateModeButton from "@/components/PrivateModeButton";
import { useCloud } from "@/hooks/useCloud";
import { useT } from "@/hooks/useT";
import { getUiLang, translate } from "@/lib/i18n";
import { toUserError } from "@/lib/analysis";
import { initConfig } from "@/lib/config";
import { ensureSignedIn } from "@/lib/firebase";
import { isNanoOverridden } from "@/lib/nano";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap sm:px-3 font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 ${
    isActive ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground"
  }`;

const footerLink =
  "rounded underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-white/50";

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
      const lang = getUiLang();
      toast(translate(lang, "app.updateTitle"), {
        description: translate(lang, "app.updateBody"),
        duration: Number.POSITIVE_INFINITY,
        action: { label: translate(lang, "app.reload"), onClick: () => window.location.reload() },
      });
    };
    sw.addEventListener("controllerchange", onChange);
    return () => sw.removeEventListener("controllerchange", onChange);
  }, []);
}

/** Shaped like a page (title + content blocks), so there's no layout jump when the page arrives. */
function PageSkeleton() {
  const { t } = useT();
  return (
    <div className="mx-auto max-w-4xl space-y-4" aria-busy="true" aria-label={t("app.loading")}>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
    </div>
  );
}

export default function AppLayout() {
  const cloud = useCloud();
  const { pathname } = useLocation();
  const { t } = useT();
  useUpdateNotice();

  // Remote Config: once per page load, in the background. Never awaited; defaults apply until it has loaded.
  useEffect(() => initConfig(), []);

  // Anonymous sign-in on start (ensureSignedIn shares one promise, so StrictMode can't sign in twice).
  // Offline (or App Check stalled): don't try and don't toast. This runs again when the browser is back online
  // (a failed attempt resets ensureSignedIn's promise, so it really retries).
  useEffect(() => {
    if (cloud !== "ready") return;
    ensureSignedIn().catch((e: unknown) => {
      if (navigator.onLine) toast.error(translate(getUiLang(), "app.connectError", { msg: toUserError(e).message }));
    });
  }, [cloud]);

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("app.skip")}
      </a>
      {cloud === "offline" && (
        <div role="status" className="flex items-center justify-center gap-2 bg-muted px-4 py-1 text-center text-xs text-foreground">
          <WifiOff className="size-3.5 shrink-0" aria-hidden />
          {t("app.offline")}
        </div>
      )}
      {cloud === "reload" && (
        <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-muted px-4 py-1 text-center text-xs text-foreground">
          <RefreshCw className="size-3.5 shrink-0" aria-hidden />
          <span>{t("app.backOnline")}</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded font-medium underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t("app.reload")}
          </button>
        </div>
      )}
      {isNanoOverridden() && (
        <div role="status" className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
          <FlaskConical className="size-3.5 shrink-0" aria-hidden />
          Test mode: simulating a device without Gemini Nano (?nano=on to turn off)
        </div>
      )}
      <header className="border-b bg-card sm:sticky sm:top-0 sm:z-40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:gap-x-8 sm:px-6">
          <NavLink
            to="/"
            aria-label={t("app.homeAria")}
            className="flex items-center gap-2 rounded-md text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Logo />
            <span className="text-lg font-semibold tracking-tight text-foreground">LetterLens</span>
          </NavLink>
          {/* Below sm the nav gets its own full-width row under the logo, so 4 links fit at 375 px. */}
          <nav aria-label="Main" className="order-last -mx-2 flex w-full flex-wrap gap-1 sm:order-none sm:mx-0 sm:w-auto">
            <NavLink to="/" end className={navClass}>
              {t("nav.home")}
            </NavLink>
            <NavLink to="/deadlines" className={navClass}>
              {t("nav.deadlines")}
            </NavLink>
            <NavLink to="/settings" className={navClass}>
              {t("nav.settings")}
            </NavLink>
            <NavLink to="/how-it-works" className={navClass}>
              {t("nav.how")}
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LanguagePicker />
            <PrivateModeButton />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6 sm:py-12">
        {/* keyed by path: going to another page clears a crash */}
        <ErrorBoundary key={pathname}>
          {/* Lazy pages: a failed chunk load (e.g. old page after a deploy) is caught by the boundary above. */}
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <ActivityPanel />
      <footer className="bg-brand-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <Logo className="size-9" />
            <div>
              <p className="font-semibold">LetterLens</p>
              <p className="text-white/80">{t("footer.tagline")}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1 text-white/80 sm:items-end">
            <NavLink to="/how-it-works" className={footerLink}>
              {t("footer.privacy")}
            </NavLink>
            <p>{t("footer.note")}</p>
          </div>
        </div>
      </footer>
      <Toaster richColors closeButton />
    </div>
  );
}
