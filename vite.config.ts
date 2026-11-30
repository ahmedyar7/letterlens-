import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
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
        // Only for link previews on social sites; never needed by the app or offline.
        globIgnores: ["**/og-image.png"],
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
});
