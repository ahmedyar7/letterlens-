import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type FirestoreDataConverter,
  type FirestoreError,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { COUNTRIES, LETTER_TYPES } from "@/types";
import { db } from "./db";
import { deadlineId, noonUtcMillis, type DeadlineData, type DeadlineStatus } from "./deadlineModel";

// The ONLY module that writes deadlines to Firestore (plus the DEV-only rules self-test in the Dev Lab).
// Path: users/{uid}/deadlines/{id}. Metadata only; firestore.rules rejects any other field.

export * from "./deadlineModel";

export interface StoredDeadline extends DeadlineData {
  id: string;
  createdAt: Date | null;
}

const LETTER_TYPE_SET: ReadonlySet<string> = new Set(LETTER_TYPES);
const COUNTRY_SET: ReadonlySet<string> = new Set(COUNTRIES);

/** Reads are validated, so a malformed document can't break the Deadlines page. */
export const deadlineConverter: FirestoreDataConverter<StoredDeadline> = {
  toFirestore: (d) => d, // writes go through saveDeadline/restoreDeadline below, which build the exact allow-list
  fromFirestore(snap: QueryDocumentSnapshot): StoredDeadline {
    const d = snap.data();
    const amount =
      d.amount && typeof d.amount.value === "number" && typeof d.amount.currency === "string"
        ? { value: d.amount.value, currency: d.amount.currency }
        : null;
    return {
      id: snap.id,
      title: String(d.title ?? ""),
      letterType: LETTER_TYPE_SET.has(d.letterType) ? d.letterType : "other",
      senderName: String(d.senderName ?? ""),
      dueDateIso: String(d.dueDateIso ?? ""),
      amount,
      status: d.status === "done" ? "done" : "open",
      inferenceSource: d.inferenceSource === "in_cloud" ? "in_cloud" : "on_device",
      // LL-003: only an explicit true counts. Documents saved before the field existed show "Please verify".
      verified: d.verified === true,
      country: COUNTRY_SET.has(d.country) ? d.country : "de",
      createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate() : null,
    };
  },
};

const deadlinesCol = (uid: string) => collection(db, "users", uid, "deadlines");
const deadlineRef = (uid: string, id: string) => doc(db, "users", uid, "deadlines", id);

/** Exactly the stored fields, in one place. */
function fields(data: DeadlineData) {
  return {
    title: data.title,
    letterType: data.letterType,
    senderName: data.senderName,
    dueDateIso: data.dueDateIso,
    dueDate: Timestamp.fromMillis(noonUtcMillis(data.dueDateIso)),
    amount: data.amount ? { value: data.amount.value, currency: data.amount.currency } : null,
    status: data.status,
    inferenceSource: data.inferenceSource,
    verified: data.verified,
    country: data.country,
  };
}

/**
 * Saves with a deterministic id. A first save creates the doc (createdAt = server time). Saving again
 * overwrites the metadata but keeps createdAt and the current status (the rules require createdAt unchanged).
 */
export async function saveDeadline(uid: string, data: DeadlineData): Promise<string> {
  const id = deadlineId(data);
  const ref = deadlineRef(uid, id);
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists()) {
      const { status: _ignored, ...rest } = fields(data);
      tx.update(ref, rest);
    } else {
      tx.set(ref, { ...fields(data), createdAt: serverTimestamp() });
    }
  });
  return id;
}

/** Live list ordered by dueDateIso. Returns the unsubscribe function. */
export function watchDeadlines(
  uid: string,
  onChange: (deadlines: StoredDeadline[]) => void,
  onError: (e: FirestoreError) => void,
): () => void {
  const q = query(deadlinesCol(uid), orderBy("dueDateIso")).withConverter(deadlineConverter);
  return onSnapshot(q, (snap) => onChange(snap.docs.map((d) => d.data())), onError);
}

/** P-20: one read of the whole list, to copy it to a linked Google account. */
export async function listDeadlines(uid: string): Promise<StoredDeadline[]> {
  const snap = await getDocs(deadlinesCol(uid).withConverter(deadlineConverter));
  return snap.docs.map((d) => d.data());
}

export function setStatus(uid: string, id: string, status: DeadlineStatus): Promise<void> {
  return updateDoc(deadlineRef(uid, id), { status });
}

/** Deletes and returns the deleted metadata so the UI can offer Undo. */
export async function deleteDeadline(uid: string, id: string): Promise<DeadlineData | null> {
  const ref = deadlineRef(uid, id).withConverter(deadlineConverter);
  const snap = await getDoc(ref);
  await deleteDoc(ref);
  if (!snap.exists()) return null;
  const { id: _id, createdAt: _createdAt, ...data } = snap.data();
  return data;
}

/** Undo a delete. A restore is a CREATE under the rules, so it gets a NEW createdAt (serverTimestamp). */
export async function restoreDeadline(uid: string, id: string, data: DeadlineData): Promise<void> {
  await setDoc(deadlineRef(uid, id), { ...fields(data), createdAt: serverTimestamp() });
}
