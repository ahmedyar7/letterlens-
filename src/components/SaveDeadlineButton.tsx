import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, BookmarkPlus, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import NeedsInternet from "@/components/NeedsInternet";
import { useCloud } from "@/hooks/useCloud";
import { toUserError, type AnalysisResult } from "@/lib/analysis";
import { formatLong } from "@/lib/dates";
import { toDeadlineData } from "@/lib/deadlineModel";
import { ensureSignedIn } from "@/lib/firebase";
import type { UserProfile } from "@/lib/redact";
import { REASON_TEXT, type ValidatedDeadline, type ValidatedExtraction } from "@/lib/validate";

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
  const [phase, setPhase] = useState<"idle" | "confirming" | "saving" | "saved">("idle");
  const [checkedLetter, setCheckedLetter] = useState(false);
  const confirmId = useId();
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
      else toast.warning("Saved with a “Please verify” mark.", { action: view });
    } catch (e) {
      setPhase("idle");
      toast.error(errorCode(e) === "permission-denied" ? "Couldn't save this deadline. Please reload the page." : toUserError(e).message);
    }
  }

  // LL-003: an unverified date is only saved after the user confirms it against the letter.
  function onClick() {
    if (deadline.check.ok) void save();
    else {
      setCheckedLetter(false);
      setPhase("confirming");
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
    <>
      <Button size="sm" onClick={onClick} disabled={(phase !== "idle" && phase !== "confirming") || unparseable}>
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

      <Dialog open={phase === "confirming"} onOpenChange={(open) => !open && setPhase("idle")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-700" aria-hidden /> Check this date first
            </DialogTitle>
            <DialogDescription>
              LetterLens couldn't confirm <strong className="text-foreground">{formatLong(deadline.dateIso)}</strong> in the letter.
            </DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {deadline.check.reasons.map((r) => (
              <li key={r}>{REASON_TEXT[r]}</li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">It will be saved with a “Please verify” mark, also in calendar files.</p>
          <div className="flex items-center gap-2">
            <Checkbox id={confirmId} checked={checkedLetter} onCheckedChange={(v) => setCheckedLetter(v === true)} />
            <Label htmlFor={confirmId} className="font-normal">
              I checked the letter and this date is correct
            </Label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPhase("idle")}>
              Cancel
            </Button>
            <Button disabled={!checkedLetter} onClick={() => void save()}>
              Save anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
