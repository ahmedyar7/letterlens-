// Firestore rules tests against the local emulator (LL-010). NOT part of `npx vitest run`: they need the emulator,
// which needs Java 21+. Run: `npm run test:rules` (starts the emulator for a "demo-" project, so nothing real is touched).
import { readFileSync } from "node:fs";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const VALID = () => ({
  title: "Pay utility bill",
  letterType: "utility",
  senderName: "Stadtwerke Musterstadt GmbH",
  dueDateIso: "2026-12-15",
  dueDate: Timestamp.fromMillis(Date.UTC(2026, 11, 15, 12)),
  amount: { value: 55.08, currency: "EUR" },
  status: "open",
  inferenceSource: "in_cloud",
  verified: false,
  createdAt: serverTimestamp(),
});

const alice = () => env.authenticatedContext("alice").firestore();
const aliceDoc = (id = "d1") => doc(alice(), "users/alice/deadlines", id);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-letterlens",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => env.clearFirestore());

describe("firestore.rules — users/{uid}/deadlines/{id}", () => {
  it("lets the owner create a valid deadline (with verified)", async () => {
    await assertSucceeds(setDoc(aliceDoc(), VALID()));
  });

  it("rejects any field outside the allow-list (letter text can't be stored)", async () => {
    await assertFails(setDoc(aliceDoc(), { ...VALID(), ocrText: "Sehr geehrte Frau …" }));
  });

  it("rejects a non-boolean verified", async () => {
    await assertFails(setDoc(aliceDoc(), { ...VALID(), verified: "yes" }));
  });

  it("rejects an unknown letter type and an over-long currency", async () => {
    await assertFails(setDoc(aliceDoc(), { ...VALID(), letterType: "lottery" }));
    await assertFails(setDoc(aliceDoc(), { ...VALID(), amount: { value: 1, currency: "Euro brutto inkl." } }));
  });

  it("rejects a client-chosen createdAt", async () => {
    await assertFails(setDoc(aliceDoc(), { ...VALID(), createdAt: Timestamp.fromMillis(0) }));
  });

  it("keeps other users and signed-out visitors out", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users/alice/deadlines/d1"), { ...VALID(), createdAt: Timestamp.now() });
    });
    const bob = env.authenticatedContext("bob").firestore();
    await assertFails(getDoc(doc(bob, "users/alice/deadlines/d1")));
    await assertFails(setDoc(doc(bob, "users/alice/deadlines/d2"), VALID()));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "users/alice/deadlines/d1")));
    await assertSucceeds(getDoc(aliceDoc()));
  });

  it("lets the owner mark a deadline saved before `verified` existed as done", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const old: Record<string, unknown> = { ...VALID(), createdAt: Timestamp.now() };
      delete old.verified;
      await setDoc(doc(ctx.firestore(), "users/alice/deadlines/old"), old);
    });
    await assertSucceeds(updateDoc(aliceDoc("old"), { status: "done" }));
  });

  it("plan step 2: country is optional, and only a known country is accepted", async () => {
    await assertSucceeds(setDoc(aliceDoc(), { ...VALID(), country: "de" }));
    await assertSucceeds(setDoc(aliceDoc("d-at"), { ...VALID(), country: "at" }));
    await assertSucceeds(setDoc(aliceDoc("d-fr"), { ...VALID(), country: "fr" }));
    await assertSucceeds(setDoc(aliceDoc("d-es"), { ...VALID(), country: "es" }));
    await assertSucceeds(setDoc(aliceDoc("d-it"), { ...VALID(), country: "it" }));
    await assertSucceeds(setDoc(aliceDoc("d-nl"), { ...VALID(), country: "nl" }));
    await assertFails(setDoc(aliceDoc(), { ...VALID(), country: "xx" }));
    await assertFails(setDoc(aliceDoc(), { ...VALID(), country: 1 }));
  });

  it("P-16: an update can change the title or status, not the date or letter type", async () => {
    await assertSucceeds(setDoc(aliceDoc(), VALID()));
    await assertSucceeds(updateDoc(aliceDoc(), { title: "Pay the bill", status: "done" }));
    await assertFails(updateDoc(aliceDoc(), { dueDateIso: "2027-01-15" }));
    await assertFails(updateDoc(aliceDoc(), { dueDate: Timestamp.fromMillis(Date.UTC(2027, 0, 15, 12)) }));
    await assertFails(updateDoc(aliceDoc(), { letterType: "tax" }));
  });

  it("denies everything outside users/{uid}/deadlines", async () => {
    await assertFails(setDoc(doc(alice(), "users/alice"), { any: 1 }));
    await assertFails(setDoc(doc(alice(), "other/x"), { any: 1 }));
  });
});
