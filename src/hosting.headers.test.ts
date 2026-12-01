import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// LL-014: Firebase Hosting security headers. Reads firebase.json, so it needs Node's types: type-checked by
// tsconfig.node.json (like privacy.invariants.test.ts).

interface Header {
  key: string;
  value: string;
}
const hosting = JSON.parse(readFileSync("firebase.json", "utf8")).hosting as { headers: { source: string; headers: Header[] }[] };
const all = hosting.headers.find((h) => h.source === "**")?.headers ?? [];
const header = (key: string) => all.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value ?? "";
const directive = (name: string) =>
  header("Content-Security-Policy")
    .split(";")
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `)) ?? "";

describe("Hosting security headers (LL-014)", () => {
  it("applies to every file, including the Tesseract worker and the service worker", () => {
    expect(all.length).toBeGreaterThan(0);
  });

  it("blocks framing, sniffing and leaking the URL", () => {
    expect(directive("frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(header("Permissions-Policy")).toMatch(/camera=\(self\)/);
  });

  it("allows only our own scripts, plus reCAPTCHA, and WebAssembly for Tesseract (no unsafe-eval / unsafe-inline)", () => {
    const script = directive("script-src");
    expect(script).toContain("'self'");
    expect(script).toContain("'wasm-unsafe-eval'");
    expect(script).toContain("https://www.google.com/recaptcha/");
    expect(script).not.toMatch(/'unsafe-eval'|'unsafe-inline'/);
    expect(directive("object-src")).toBe("object-src 'none'");
    expect(directive("worker-src")).toBe("worker-src 'self'");
  });

  it("lets the Firebase SDKs reach every service the app uses", () => {
    const connect = directive("connect-src");
    for (const host of [
      "firebasevertexai.googleapis.com", // AI Logic (cloud)
      "content-firebaseappcheck.googleapis.com", // App Check
      "identitytoolkit.googleapis.com", // Auth
      "securetoken.googleapis.com", // Auth token refresh
      "firestore.googleapis.com", // Firestore
      "firebaseinstallations.googleapis.com", // Remote Config
      "firebaseremoteconfig.googleapis.com", // Remote Config
    ]) {
      expect(connect, host).toContain(`https://${host}`);
    }
  });
});
