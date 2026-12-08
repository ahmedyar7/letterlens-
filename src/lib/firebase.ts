import { FirebaseError, initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAI, GoogleAIBackend } from "firebase/ai";
import { getAuth, GoogleAuthProvider, linkWithPopup, signInAnonymously, signInWithCredential, signOut } from "firebase/auth";
import type { User } from "firebase/auth";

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

// Offline start (D3.6). initializeAppCheck() synchronously adds https://www.google.com/recaptcha/enterprise.js.
// If that script can't load (page opened offline), App Check has no error handler for it, and every later token
// request waits forever, even after the connection returns: cloud AI calls, Firestore and sign-in would hang.
// So we remember it, and the UI asks for a reload before any cloud feature is used. App Check itself stays on.
// DEV uses the debug token, which doesn't need reCAPTCHA, so this only applies to production builds.
let appCheckStalled = !import.meta.env.DEV && navigator.onLine === false;
const stallListeners = new Set<() => void>();
if (!import.meta.env.DEV) {
  document.querySelector<HTMLScriptElement>('script[src*="recaptcha/enterprise.js"]')?.addEventListener("error", () => {
    appCheckStalled = true;
    for (const listener of stallListeners) listener();
  });
}

/** True if App Check couldn't start in this page load: cloud features need a reload. */
export const isAppCheckStalled = () => appCheckStalled;

export function subscribeAppCheckStalled(listener: () => void): () => void {
  stallListeners.add(listener);
  return () => {
    stallListeners.delete(listener);
  };
}

// Limited-use App Check tokens: each AI request gets a fresh single-use token, so replay protection can be enforced
// in the console (a copied token can't be reused to spend the Gemini quota).
export const ai = getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true });
export const auth = getAuth(app);
// Firestore lives in db.ts, loaded only when deadlines are used (keeps ~700 kB out of startup).

// Shared by all callers, so StrictMode's double effect can't create two anonymous accounts.
let signInPromise: Promise<User> | null = null;

/**
 * Waits for Auth to restore the saved session first. Otherwise the returning anonymous user would be replaced by a
 * new one on reload (and lose their saved deadlines). Only signs in anonymously if there is still no user.
 * An anonymous uid is lost with the site data or in a new browser (LL-011) unless it is linked to Google (P-20).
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

/**
 * P-20: links this browser's anonymous account to Google, so its deadlines (same uid) can be opened on other
 * devices. Call from a click (popup). Only Auth gets the Google identity; Firestore still stores deadline metadata only.
 * If the Google account is already linked elsewhere, signs in to it and copies this browser's deadlines over.
 */
export async function linkGoogle(): Promise<{ user: User; moved: number }> {
  const current = await ensureSignedIn();
  try {
    return { user: (await linkWithPopup(current, new GoogleAuthProvider())).user, moved: 0 };
  } catch (e) {
    const credential =
      e instanceof FirebaseError && e.code === "auth/credential-already-in-use" ? GoogleAuthProvider.credentialFromError(e) : null;
    if (!credential) throw e;
    // Read before switching: the rules only let the owner read users/{uid}.
    const { listDeadlines, saveDeadline } = await import("./deadlines");
    const items = await listDeadlines(current.uid);
    const { user } = await signInWithCredential(auth, credential);
    signInPromise = Promise.resolve(user);
    // ponytail: the anonymous copies stay behind, unreachable. Delete them before switching if storage matters.
    for (const d of items) await saveDeadline(user.uid, d);
    return { user, moved: items.length };
  }
}

/** P-20: signs out of Google. The next Firestore use starts a new, empty anonymous account in this browser. */
export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
  signInPromise = null;
}

/** True if the popup was closed or replaced by the user: nothing to report. */
export function isPopupCancelled(e: unknown): boolean {
  return e instanceof FirebaseError && (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request");
}
