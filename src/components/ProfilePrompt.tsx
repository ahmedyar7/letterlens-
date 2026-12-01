import { useId, useState, type FormEvent } from "react";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ADDRESS_MAX, cleanAddress, cleanName, isProfileSet, NAME_MAX, setProfile } from "@/lib/profile";

// LL-001: asked in the consent dialog before a cloud send when Settings is empty. Pattern rules can't recognise every
// name, so the user's own details are the most reliable thing to remove. Saved in localStorage only (profile.ts).

interface Props {
  /** called after the details were saved, so the caller can redact again */
  onSaved: () => void;
}

export default function ProfilePrompt({ onSaved }: Props) {
  const nameId = useId();
  const addressId = useId();
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function save(e: FormEvent) {
    e.preventDefault();
    const next = { fullName: cleanName(fullName), address: cleanAddress(address) };
    if (!isProfileSet(next)) return setProblem("Enter your name or your address.");
    if (!setProfile(next)) return setProblem("This browser didn't let LetterLens save your details.");
    setProblem(null);
    onSaved();
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="flex items-start gap-2">
        <UserRound className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong>Add your name and address first.</strong> LetterLens then removes them for sure. They stay in this browser
          only and are never uploaded.
        </span>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={nameId}>Your full name</Label>
          <Input id={nameId} value={fullName} maxLength={NAME_MAX} autoComplete="name" onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={addressId}>Your address</Label>
          <Textarea
            id={addressId}
            value={address}
            rows={2}
            maxLength={ADDRESS_MAX}
            autoComplete="street-address"
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
      </div>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <Button type="submit" size="sm" variant="outline">
        Save and remove them
      </Button>
    </form>
  );
}
