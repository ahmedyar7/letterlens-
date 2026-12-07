import { describe, expect, it, vi } from "vitest";

// P-20: linking to a Google account that is already linked elsewhere switches to it and copies this browser's deadlines.
// Firebase is mocked; the config values are placeholders.
const { auth, linkWithPopup, signInWithCredential, saveDeadline, listDeadlines } = vi.hoisted(() => ({
  auth: { currentUser: { uid: "anon-1", isAnonymous: true }, authStateReady: async () => {} },
  linkWithPopup: vi.fn(),
  signInWithCredential: vi.fn(),
  saveDeadline: vi.fn(async () => "id"),
  listDeadlines: vi.fn(),
}));
for (const k of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) vi.stubEnv(`VITE_FB_${k}`, "test");
vi.stubEnv("VITE_RECAPTCHA_ENTERPRISE_KEY", "test");
vi.stubGlobal("navigator", { onLine: true });
vi.stubGlobal("self", {});
vi.stubGlobal("document", { querySelector: () => null });
vi.mock("firebase/app", async (orig) => ({ ...(await orig<typeof import("firebase/app")>()), initializeApp: () => ({}) }));
vi.mock("firebase/app-check", () => ({ initializeAppCheck: () => ({}), ReCaptchaEnterpriseProvider: class {} }));
vi.mock("firebase/ai", () => ({ getAI: () => ({}), GoogleAIBackend: class {} }));
vi.mock("firebase/auth", () => ({
  getAuth: () => auth,
  signInAnonymously: vi.fn(),
  signOut: vi.fn(),
  linkWithPopup,
  signInWithCredential,
  GoogleAuthProvider: class {
    static credentialFromError = () => ({ providerId: "google.com" });
  },
}));
vi.mock("./deadlines", () => ({ listDeadlines, saveDeadline }));

const { FirebaseError } = await import("firebase/app");
const { ensureSignedIn, linkGoogle } = await import("./firebase");

describe("linkGoogle (P-20)", () => {
  it("links the anonymous account in place", async () => {
    linkWithPopup.mockResolvedValueOnce({ user: { uid: "anon-1", isAnonymous: false } });
    expect(await linkGoogle()).toEqual({ user: { uid: "anon-1", isAnonymous: false }, moved: 0 });
    expect(listDeadlines).not.toHaveBeenCalled();
  });

  it("switches to an already linked Google account and copies this browser's deadlines", async () => {
    const google = { uid: "google-1", isAnonymous: false };
    const d = { title: "Pay", dueDateIso: "2027-01-15" };
    linkWithPopup.mockRejectedValueOnce(new FirebaseError("auth/credential-already-in-use", "in use"));
    listDeadlines.mockResolvedValueOnce([d]);
    signInWithCredential.mockResolvedValueOnce({ user: google });
    expect(await linkGoogle()).toEqual({ user: google, moved: 1 });
    expect(listDeadlines).toHaveBeenCalledWith("anon-1"); // read while still the owner
    expect(listDeadlines.mock.invocationCallOrder[0]).toBeLessThan(signInWithCredential.mock.invocationCallOrder[0]);
    expect(saveDeadline).toHaveBeenCalledWith("google-1", d);
    expect(await ensureSignedIn()).toBe(google); // later saves go to the Google account
  });

  it("passes other errors on", async () => {
    linkWithPopup.mockRejectedValueOnce(new FirebaseError("auth/popup-blocked", "blocked"));
    await expect(linkGoogle()).rejects.toThrow("blocked");
  });
});
