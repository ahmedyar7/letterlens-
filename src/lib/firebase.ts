import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAI, GoogleAIBackend } from "firebase/ai";
import { getAuth, signInAnonymously } from "firebase/auth";
import type { User } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Every VITE_* key from .env.example. Each is read explicitly so Vite inlines it.
// Checked before initializeApp, so a missing .env.local shows a clear message, not a cryptic Firebase error.
const env = {
  VITE_FB_API_KEY: import.meta.env.VITE_FB_API_KEY,
  VITE_FB_AUTH_DOMAIN: import.meta.env.VITE_FB_AUTH_DOMAIN,
  VITE_FB_PROJECT_ID: import.meta.env.VITE_FB_PROJECT_ID,
  VITE_FB_STORAGE_BUCKET: import.meta.env.VITE_FB_STORAGE_BUCKET,
  VITE_FB_MESSAGING_SENDER_ID: import.meta.env.VITE_FB_MESSAGING_SENDER_ID,
  VITE_FB_APP_ID: import.meta.env.VITE_FB_APP_ID,
  VITE_RECAPTCHA_ENTERPRISE_KEY: import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY,
};

// Key names only: never put the values in the message (they are keys).
const missingKeys = Object.entries(env)
  .filter(([, value]) => !value || !value.trim())
  .map(([key]) => key);
if (missingKeys.length > 0) {
  throw new Error(
    `Missing Firebase config: ${missingKeys.join(", ")}. ` +
      "Copy .env.example to .env.local and fill it in, then restart npm run dev.",
  );
}

const firebaseConfig = {
  apiKey: env.VITE_FB_API_KEY,
  authDomain: env.VITE_FB_AUTH_DOMAIN,
  projectId: env.VITE_FB_PROJECT_ID,
  storageBucket: env.VITE_FB_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FB_MESSAGING_SENDER_ID,
  appId: env.VITE_FB_APP_ID,
};

export const app = initializeApp(firebaseConfig);

// On localhost, App Check prints a debug token in the console.
// Register it once in Firebase console → Security → App Check → Apps → Manage debug tokens.
if (import.meta.env.DEV) {
  (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

export const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaEnterpriseProvider(env.VITE_RECAPTCHA_ENTERPRISE_KEY),
  isTokenAutoRefreshEnabled: true,
});

export const ai = getAI(app, { backend: new GoogleAIBackend() });
export const auth = getAuth(app);
export const db = getFirestore(app);

// Shared by all callers, so StrictMode's double effect can't create two anonymous accounts.
let signInPromise: Promise<User> | null = null;

/**
 * Waits for Auth to restore the saved session first. Otherwise a returning (e.g. Google) user would
 * be replaced by a new anonymous one on reload. Only signs in anonymously if there is still no user.
 */
export function ensureSignedIn(): Promise<User> {
  signInPromise ??= (async () => {
    await auth.authStateReady();
    return auth.currentUser ?? (await signInAnonymously(auth)).user;
  })().catch((e: unknown) => {
    signInPromise = null; // allow a retry after a network / App Check failure
    throw e;
  });
  return signInPromise;
}
