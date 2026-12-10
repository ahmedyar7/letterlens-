import { readFileSync } from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    warnMissingPublicUrl(),
    react(),
    tailwindcss(),
    // Offline mode (D3.6): precache the app shell, samples and the self-hosted Tesseract files, so a letter can be
    // read with OCR + Gemini Nano with Wi-Fi off. The service worker only exists in production builds.
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      manifest: false, // installability isn't in the plan; this is offline caching only
      devOptions: { enabled: false },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,json,woff2,gz}"],
        // og-image: only for link previews on social sites; never needed by the app or offline.
        // LL-018: Tesseract picks ONE core at runtime. Chrome 114+ (our only target) has relaxed SIMD, so it loads
        // tesseract-core-relaxedsimd-lstm.wasm.js; only that one is precached (saves ~7.8 MB per first visit). The
        // other two stay deployed, so an older browser can still read photos online, just not offline.
        // P-22: pdf.js (~0.45 MB + a 1.3 MB worker, *.mjs) isn't precached either: it loads only when a PDF is picked,
        // so opening a PDF needs internet the first time.
        // plan.md step 4.1: French, Spanish, Italian and Dutch OCR data (0.7 / 2.1 / 1.7 / 3.0 MB) aren't precached either; only those letters need them.
        globIgnores: ["**/og-image.png", "**/tesseract/tesseract-core-lstm.wasm.js", "**/tesseract/tesseract-core-simd-lstm.wasm.js", "**/assets/pdf-*.js", "**/tesseract/lang/fra.*", "**/tesseract/lang/spa.*", "**/tesseract/lang/ita.*", "**/tesseract/lang/nld.*"],
        // The Tesseract core files are ~3.9 MB each (WASM embedded in JS); Workbox's default limit is 2 MiB.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: "/index.html",
        // Firebase reserved URLs (/__/auth/handler, /__/firebase/init.json) must always reach the network.
        navigateFallbackDenylist: [/^\/__\//],
        cleanupOutdatedCaches: true,
        // PRIVACY: deliberately NO runtimeCaching. Only our own build files are cached; no cross-origin request
        // (AI responses, Firestore, Auth, App Check, Remote Config) is ever written to Cache Storage.
      },
    }),
  ],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  // LL-014: `npm run preview` serves the same security headers (CSP etc.) as Firebase Hosting, so the CSP can be tested
  // locally before deploying. Not used by `npm run dev` (Vite's dev server needs inline scripts the CSP would block).
  preview: { headers: hostingHeaders() },
});

/** index.html uses %VITE_PUBLIC_URL% for link-preview images; empty means broken previews (audit §5). Warns, never fails. */
function warnMissingPublicUrl(): Plugin {
  return {
    name: "letterlens:warn-missing-public-url",
    apply: "build",
    configResolved(config) {
      if (!loadEnv(config.mode, config.envDir || process.cwd(), "VITE_").VITE_PUBLIC_URL) {
        config.logger.warn("VITE_PUBLIC_URL is not set (.env.local): link previews (og:image) will use relative URLs and break.");
      }
    },
  };
}

/** The headers firebase.json applies to every file ("source": "**"). */
function hostingHeaders(): Record<string, string> {
  const config = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "firebase.json"), "utf8")) as {
    hosting: { headers: { source: string; headers: { key: string; value: string }[] }[] };
  };
  const all = config.hosting.headers.find((h) => h.source === "**")?.headers ?? [];
  return Object.fromEntries(all.map((h) => [h.key, h.value]));
}
