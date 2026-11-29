import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookmarkPlus, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import NeedsInternet from "@/components/NeedsInternet";
import { useCloud } from "@/hooks/useCloud";
import { toUserError, type AnalysisResult } from "@/lib/analysis";
import { toDeadlineData } from "@/lib/deadlineModel";
import { ensureSignedIn } from "@/lib/firebase";
import type { UserProfile } from "@/lib/redact";
import type { ValidatedDeadline, ValidatedExtraction } from "@/lib/validate";

interface Props {
  deadline: ValidatedDeadline;
  extraction: ValidatedExtraction;
  source: AnalysisResult["source"];
  profile?: UserProfile;
}

function errorCode(e: unknown): string {
  return typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
}

export default function SaveDeadlineButton({ deadline, extraction, source, profile }: Props) {
  const [phase, setPhase] = useState<"idle" | "saving" | "saved">("idle");
  const navigate = useNavigate();
  const cloud = useCloud();
  const unparseable = deadline.check.reasons.includes("date_unparseable");

  async function save() {
    setPhase("saving");
    try {
      const user = await ensureSignedIn();
      // Loaded on click: the Firestore SDK isn't part of the startup bundle (Day 4 Part A, finding 16).
      const { saveDeadline } = await import("@/lib/deadlines");
      await saveDeadline(user.uid, toDeadlineData({ deadline, extraction, source, profile }));
      setPhase("saved");
      const view = { label: "View", onClick: () => navigate("/deadlines") };
      if (deadline.check.ok) toast.success("Saved to Deadlines", { action: view });
      else toast.warning("Saved. Remember to verify the date.", { action: view });
    } catch (e) {
      setPhase("idle");
      toast.error(errorCode(e) === "permission-denied" ? "Couldn't save. Please reload the page." : toUserError(e).message);
    }
  }

  // Offline (or App Check stalled): saving needs Firestore (no offline cache), so the button is disabled with a hint.
  if (cloud !== "ready" && phase !== "saved") {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <Button size="sm" disabled>
          <BookmarkPlus aria-hidden /> Save deadline
        </Button>
        <NeedsInternet status={cloud} />
      </span>
    );
  }

  return (
    <Button size="sm" onClick={save} disabled={phase !== "idle" || unparseable}>
      {phase === "saved" ? (
        <>
          <Check aria-hidden /> Saved ✓
        </>
      ) : phase === "saving" ? (
        <>
          <Loader2 className="animate-spin" aria-hidden /> Saving…
        </>
      ) : (
        <>
          <BookmarkPlus aria-hidden /> Save deadline
        </>
      )}
    </Button>
  );
}
