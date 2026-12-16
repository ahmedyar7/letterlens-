import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// PRIVACY INVARIANTS (Day 4 Part A, finding 9): the hand-run privacy audit from Days 2–3, as automatic tripwires.
//
// Tripwire, not proof. If this fails, a human decides whether the new code is safe and updates the allow-list.
//
// These are text checks on the source (comments stripped), not a parser. They catch the obvious ways polish or a
// rush could break a CLAUDE.md privacy rule. Type-checked by tsconfig.node.json (needs Node's types), not the app.

const ROOT = process.cwd();
const SRC = join(ROOT, "src");

interface SourceFile {
  /** "src/lib/models.ts" (forward slashes) */
  path: string;
  /** source with comments removed (line numbers kept) */
  code: string;
}

/** Removes /* … *\/ and // comments, keeping line breaks so line numbers stay correct. "https://" is kept. */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

function loadSources(): SourceFile[] {
  return (readdirSync(SRC, { recursive: true }) as string[])
    .map((p) => `src/${p.split("\\").join("/")}`)
    .filter((p) => /\.(ts|tsx)$/.test(p))
    .filter((p) => !/\.test\.tsx?$/.test(p))
    .filter((p) => !p.startsWith("src/components/ui/"))
    .map((path) => ({ path, code: stripComments(readFileSync(join(ROOT, path), "utf8")) }));
}

const files = loadSources();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

/** Every match of `re` in a file, as "path:line: text". */
function hits(file: SourceFile, re: RegExp): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  for (const m of file.code.matchAll(g)) {
    const line = file.code.slice(0, m.index).split("\n").length;
    out.push({ line, text: file.code.split("\n")[line - 1].trim() });
  }
  return out;
}

const where = (file: SourceFile, h: { line: number; text: string }) => `${file.path}:${h.line}: ${h.text}`;

/** The argument text of a call that starts at `open` (index of "("), by bracket counting. */
function callArgs(code: string, open: number): string {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if ("([{".includes(code[i])) depth++;
    else if (")]}".includes(code[i])) depth--;
    if (depth === 0) return code.slice(open + 1, i);
  }
  return code.slice(open + 1);
}

describe("privacy invariants (tripwires)", () => {
  it("found the source files", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files.some((f) => f.path === "src/lib/models.ts")).toBe(true);
  });

  // R1 (CLAUDE.md rule 3). Tripwire, not proof. If this fails, a human decides whether the new code is safe and
  // updates the allow-list. PREFER_* can silently send text to the cloud, so it is only allowed for the checklist,
  // whose input contains no letter text.
  it("R1: PREFER_ON_DEVICE / PREFER_IN_CLOUD only inside getChecklistModel() in src/lib/models.ts", () => {
    // Pages that EXPLAIN the modes to users may name them in text, but never use InferenceMode.PREFER_*.
    const textOnly = ["src/pages/HowItWorks.tsx"];
    const violations: string[] = [];
    for (const f of files) {
      // Also the SDK's raw values ("prefer_on_device"), so `mode: "prefer_on_device"` can't slip past.
      for (const h of hits(f, /PREFER_(?:ON_DEVICE|IN_CLOUD)|["'`]prefer_(?:on_device|in_cloud)["'`]/)) {
        if (textOnly.includes(f.path) && !/InferenceMode\s*\.\s*PREFER_|["'`]prefer_(?:on_device|in_cloud)["'`]/.test(h.text)) continue;
        if (f.path !== "src/lib/models.ts") {
          violations.push(`R1 PREFER_* outside models.ts → ${where(f, h)}`);
          continue;
        }
        const start = f.code.indexOf("export function getChecklistModel(");
        const end = start < 0 ? -1 : f.code.indexOf("\n}", start);
        const at = f.code.split("\n").slice(0, h.line - 1).join("\n").length + 1;
        if (start < 0 || at < start || at > end) violations.push(`R1 PREFER_* outside getChecklistModel() → ${where(f, h)}`);
      }
    }
    expect(violations).toEqual([]);
  });

  // R2 (Day 3 audit h). Tripwire, not proof. If this fails, a human decides whether the new code is safe and
  // updates the allow-list. Runtime caching could write AI answers or Firestore data to Cache Storage.
  it("R2: the service worker has no runtimeCaching and never serves Firebase's /__/ URLs from the cache", () => {
    const config = stripComments(read("vite.config.ts"));
    const violations: string[] = [];
    if (/runtimeCaching/.test(config)) violations.push("R2 vite.config.ts contains runtimeCaching");
    if (!/navigateFallbackDenylist:\s*\[[^\]]*\/\^\\\/__\\\/\//.test(config)) {
      violations.push("R2 vite.config.ts: navigateFallbackDenylist must contain /^\\/__\\//");
    }
    expect(violations).toEqual([]);
  });

  // R3 (CLAUDE.md rule 5). Tripwire, not proof. If this fails, a human decides whether the new code is safe and
  // updates the allow-list. Browser storage may only hold the profile, the ?nano=off switch, the welcome flag, the interface language (P-21) and the letter country (plan.md step 2).
  it("R3: localStorage / sessionStorage only in allowed files, with allowed keys", () => {
    const allowedFiles = ["src/lib/profile.ts", "src/lib/nano.ts", "src/lib/onboarding.ts", "src/lib/i18n.ts", "src/lib/country.ts"];
    const allowedKeys = ["letterlens.profile.v1", "letterlens.nanoOverride", "letterlens.onboarded.v1", "letterlens.uiLang", "letterlens.country"];
    const violations: string[] = [];
    for (const f of files) {
      const uses = hits(f, /\b(?:localStorage|sessionStorage)\b/);
      if (!uses.length) continue;
      if (!allowedFiles.includes(f.path)) {
        for (const h of uses) violations.push(`R3 storage used outside ${allowedFiles.join(", ")} → ${where(f, h)}`);
        continue;
      }
      // String constants in this file, so `getItem(PROFILE_KEY)` can be resolved.
      const consts = new Map([...f.code.matchAll(/const\s+(\w+)\s*=\s*["'`]([^"'`]+)["'`]/g)].map((m) => [m[1], m[2]]));
      for (const m of f.code.matchAll(/\b(?:localStorage|sessionStorage)\s*\.\s*(\w+)\s*\(\s*([^,)]*)/g)) {
        const method = m[1];
        const line = f.code.slice(0, m.index).split("\n").length;
        if (!["getItem", "setItem", "removeItem"].includes(method)) {
          violations.push(`R3 storage.${method}() is not allowed → ${f.path}:${line}`);
          continue;
        }
        const arg = m[2].trim();
        const key = /^["'`]/.test(arg) ? arg.slice(1, -1) : consts.get(arg);
        if (!key || !allowedKeys.includes(key)) violations.push(`R3 storage key ${arg} (${key ?? "unknown"}) is not allowed → ${f.path}:${line}`);
      }
    }
    expect(violations).toEqual([]);
  });

  // R4 (CLAUDE.md rule 4). Tripwire, not proof. If this fails, a human decides whether the new code is safe and
  // updates the allow-list. Firestore writes go through the metadata allow-list in deadlines.ts.
  it("R4: Firestore write calls only in src/lib/deadlines.ts (+ the DEV-only rulesSelfTest.ts)", () => {
    const allowed = ["src/lib/deadlines.ts", "src/lib/rulesSelfTest.ts"];
    const violations = files
      .filter((f) => !allowed.includes(f.path))
      .flatMap((f) => hits(f, /\b(?:setDoc|addDoc|updateDoc|deleteDoc|writeBatch|runTransaction)\s*\(/).map((h) => `R4 Firestore write → ${where(f, h)}`));
    expect(violations).toEqual([]);
  });

  // R5 (CLAUDE.md rule 5, Day 3 audit d). Tripwire, not proof. If this fails, a human decides whether the new code
  // is safe and updates the allow-list. Each allowed call was checked to print no letter content.
  it("R5: no console.log outside DevLab.tsx; other console calls only in audited files", () => {
    const consoleAllowed = [
      "src/hooks/useLetterAnalysis.ts", // route mismatch warning, no content
      "src/hooks/useExplain.ts", // route mismatch warning, no content
      "src/lib/config.ts", // fixed text
      "src/main.tsx", // start-up error, before any letter exists
      "src/pages/DevLab.tsx", // dev server only
    ];
    const violations: string[] = [];
    for (const f of files) {
      for (const h of hits(f, /\bconsole\s*\.\s*(\w+)\s*\(/)) {
        if (/console\s*\.\s*log\s*\(/.test(h.text) && f.path !== "src/pages/DevLab.tsx") {
          violations.push(`R5 console.log → ${where(f, h)}`);
        } else if (!consoleAllowed.includes(f.path)) {
          violations.push(`R5 console call in a file that isn't audited → ${where(f, h)}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  // R6. Tripwire, not proof. If this fails, a human decides whether the new code is safe and updates the
  // allow-list. Model output must always render as plain text.
  it("R6: no dangerouslySetInnerHTML, innerHTML or outerHTML", () => {
    const violations = files.flatMap((f) =>
      hits(f, /dangerouslySetInnerHTML|\.innerHTML\b|\bouterHTML\b/).map((h) => `R6 raw HTML → ${where(f, h)}`),
    );
    expect(violations).toEqual([]);
  });

  // R7 (CLAUDE.md rules 1–2). Tripwire, not proof. If this fails, a human decides whether the new code is safe and
  // updates the allow-list. Cloud calls stay in the hooks that hold consent and the redaction map.
  it("R7: cloud functions imported only by their hooks", () => {
    const rules: Record<string, { definedIn: string; importers: string[] }> = {
      extractInCloudRoute: { definedIn: "src/lib/extract.ts", importers: ["src/hooks/useLetterAnalysis.ts", "src/pages/DevLab.tsx"] },
      explainInCloud: { definedIn: "src/lib/explain.ts", importers: ["src/hooks/useExplain.ts"] },
      // on-device, but must only get REDACTED text (CLAUDE.md rule 1): useExplain is the one place that redacts it
      explainOnDevice: { definedIn: "src/lib/explain.ts", importers: ["src/hooks/useExplain.ts"] },
      runChecklist: { definedIn: "src/lib/checklistRun.ts", importers: ["src/hooks/useChecklist.ts"] },
    };
    const violations: string[] = [];
    for (const f of files) {
      for (const m of f.code.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
        const names = m[1].split(",").map((n) => n.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]);
        for (const [fn, rule] of Object.entries(rules)) {
          if (names.includes(fn) && !rule.importers.includes(f.path)) {
            violations.push(`R7 ${fn} imported by ${f.path} (allowed: ${rule.importers.join(", ")})`);
          }
        }
      }
      for (const [fn, rule] of Object.entries(rules)) {
        // Also catch a re-export or a namespace import of the defining module.
        const mod = rule.definedIn.replace(/^src\//, "@/").replace(/\.ts$/, "");
        if (f.path !== rule.definedIn && new RegExp(`export\\s*\\*\\s*from\\s*["']${mod}["']|import\\s*\\*\\s*as\\s+\\w+\\s+from\\s*["']${mod}["']`).test(f.code)) {
          violations.push(`R7 ${f.path} re-exports or namespace-imports ${mod} (exposes ${fn})`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  // R8 (CLAUDE.md rule 4). Tripwire, not proof. If this fails, a human decides whether the new code is safe and
  // updates the allow-list. The server enforces the metadata-only schema.
  it("R8: firestore.rules validates the deadlines document with hasOnly()", () => {
    const rules = read("firestore.rules");
    const start = rules.indexOf("match /users/{uid}/deadlines/{id}");
    expect(start, "R8 firestore.rules: no match block for /users/{uid}/deadlines/{id}").toBeGreaterThanOrEqual(0);
    expect(rules.slice(start), "R8 firestore.rules: the deadlines match must use keys().hasOnly(").toMatch(/keys\(\)\.hasOnly\(/);
  });

  // R9 (CLAUDE.md rule 5). Tripwire, not proof. If this fails, a human decides whether the new code is safe and
  // updates the allow-list. In every file that creates a redaction map, the map must never be passed to React state,
  // the reducer, browser storage, Firestore or the console. Checked by looking for a `map` value (not the array
  // method .map(…)) inside the arguments of those calls.
  it("R9: a redaction map is never passed to state, storage, Firestore or the console", () => {
    const sink = /\b(?:set[A-Z]\w*|dispatch|setDoc|addDoc|updateDoc|(?:local|session)Storage\s*\.\s*setItem|console\s*\.\s*\w+)\s*\(/g;
    const mapValue = /\bmap\b(?!\s*\()|\bRedactionMap\b/;
    const violations: string[] = [];
    const creators = files.filter((f) => /\b(?:redact|redactForCloud|buildChecklistRequest)\s*\(/.test(f.code));
    expect(creators.map((f) => f.path)).toEqual(expect.arrayContaining(["src/hooks/useLetterAnalysis.ts", "src/hooks/useExplain.ts", "src/hooks/useChecklist.ts"]));
    for (const f of creators) {
      for (const m of f.code.matchAll(sink)) {
        const args = callArgs(f.code, m.index + m[0].length - 1);
        if (mapValue.test(args)) {
          const line = f.code.slice(0, m.index).split("\n").length;
          violations.push(`R9 redaction map passed to ${m[0].replace(/\s+/g, "")}…) → ${f.path}:${line}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  // R10 (P-06). The session activity log is shown in the UI, so it must hold numbers and fixed labels only: no text
  // field in its entry type (TypeScript then rejects letter text, redacted text or a map at every logActivity call),
  // no imports except types, and no storage, Firestore or console.
  it("R10: the activity log has no text fields and stays in memory", () => {
    const f = files.find((x) => x.path === "src/lib/activityLog.ts");
    expect(f, "src/lib/activityLog.ts must exist").toBeDefined();
    const code = f!.code;
    const entry = /export interface ActivityEntry \{([^}]*)\}/.exec(code)?.[1] ?? "";
    expect(entry, "R10 ActivityEntry not found").not.toBe("");
    expect(entry, "R10 ActivityEntry must not have a string field").not.toMatch(/\bstring\b/);
    expect(code.match(/^import (?!type )/gm) ?? [], "R10 activityLog.ts may only import types").toEqual([]);
    expect(code, "R10 activityLog.ts must not use storage, Firestore or the console").not.toMatch(/Storage|firestore|setDoc|console\./i);
  });
});
