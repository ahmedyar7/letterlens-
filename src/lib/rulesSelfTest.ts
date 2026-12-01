import { deleteDoc, doc, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./db";
import { ensureSignedIn } from "./firebase";

// DEV-ONLY Firestore rules self-test (the only Firestore write outside deadlines.ts). Used from the Dev Lab.
// 1. A VALID deadline must be accepted — otherwise the rules deny everything (e.g. not deployed, locked default).
// 2. The same deadline plus `ocrText` must be rejected with permission-denied (hasOnly()).

const code = (e: unknown) => (typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "unknown");

export async function rulesSelfTest(): Promise<string> {
  if (!import.meta.env.DEV) return "DEV only";
  const { uid } = await ensureSignedIn();
  const validRef = doc(db, "users", uid, "deadlines", "__rules_selftest_valid");
  const badRef = doc(db, "users", uid, "deadlines", "__rules_selftest_bad");
  const valid = {
    title: "Rules self-test",
    letterType: "other",
    senderName: "LetterLens",
    dueDateIso: "2026-12-15",
    dueDate: Timestamp.fromMillis(Date.UTC(2026, 11, 15, 12)),
    amount: null,
    status: "open",
    inferenceSource: "on_device",
    verified: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(validRef, valid);
    await deleteDoc(validRef);
  } catch (e) {
    return `RULES NOT DEPLOYED ✗ (a valid deadline was rejected: ${code(e)})`;
  }

  try {
    await setDoc(badRef, { ...valid, ocrText: "test" });
  } catch (e) {
    return code(e) === "permission-denied" ? "permission-denied ✓" : `unexpected error: ${code(e)}`;
  }
  await deleteDoc(badRef).catch(() => undefined);
  return "RULES NOT DEPLOYED ✗ (an extra ocrText field was accepted)";
}
