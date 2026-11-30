import { getFirestore } from "firebase/firestore";
import { app } from "./firebase";

// Firestore, split out of firebase.ts (Day 4 Part A, finding 16): the Firestore SDK is ~700 kB of startup JS.
// Only deadlines.ts and the DEV-only rulesSelfTest.ts import this, and the app reaches deadlines.ts only through
// a lazy route (Deadlines page) or a dynamic import (Save deadline). App Check and Auth are still initialised at
// startup in firebase.ts, before any Firebase call, so Firestore requests carry App Check tokens as before.
export const db = getFirestore(app);
