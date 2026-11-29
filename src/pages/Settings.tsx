import { useId, useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import StateMessage from "@/components/StateMessage";
import { clearProfile, getProfile, isProfileSet, setProfile } from "@/lib/profile";
import type { UserProfile } from "@/lib/redact";

// The user's own name + address for local redaction (D3.1). localStorage only (profile.ts), never uploaded.

const NAME_MAX = 100;
const ADDRESS_MAX = 300;

const cleanName = (s: string) => s.trim().replace(/\s+/g, " ");
const cleanAddress = (s: string) =>
  s
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("\n");

export default function Settings() {
  const nameId = useId();
  const addressId = useId();
  const [stored, setStored] = useState<UserProfile>(() => getProfile());
  const [fullName, setFullName] = useState(() => stored.fullName ?? "");
  const [address, setAddress] = useState(() => stored.address ?? "");
  const [storageBlocked, setStorageBlocked] = useState(false);

  function fill(p: UserProfile) {
    setStored(p);
    setFullName(p.fullName ?? "");
    setAddress(p.address ?? "");
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const next: UserProfile = { fullName: cleanName(fullName), address: cleanAddress(address) };
    if (isProfileSet(next)) {
      if (!setProfile(next)) {
        // Keep what was typed in the form; nothing was stored (D4.2).
        setStorageBlocked(true);
        return;
      }
    } else {
      clearProfile();
    }
    setStorageBlocked(false);
    fill(next);
    toast.success("Saved on this device");
  }

  function clear() {
    const previous = getProfile();
    clearProfile();
    fill({});
    toast("Your details were removed from this browser", {
      action: isProfileSet(previous)
        ? {
            label: "Undo",
            onClick: () => {
              setProfile(previous);
              fill(previous);
            },
          }
        : undefined,
    });
  }

  const nothingToClear = !isProfileSet(stored) && !fullName.trim() && !address.trim();

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>

      <section aria-labelledby="profile-heading" className="space-y-4 rounded-xl border p-4 sm:p-6">
        <div className="space-y-2">
          <h2 id="profile-heading" className="text-lg font-semibold">
            Your details
          </h2>
          <p className="flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-950">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Used only to remove your details before anything is sent to the cloud. Stored in this browser only, never
            uploaded.
          </p>
        </div>

        {storageBlocked && (
          <StateMessage
            variant="warning"
            title="This browser didn't let LetterLens save your details."
            body="This can happen in a private window. Redaction still removes IBANs, reference numbers, phone numbers, emails and names after Frau or Herr."
          />
        )}

        <form onSubmit={save} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={nameId}>Your full name</Label>
            <Input
              id={nameId}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              maxLength={NAME_MAX}
              placeholder="e.g. Ayesha Khan"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={addressId}>Your address</Label>
            <Textarea
              id={addressId}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              autoComplete="street-address"
              maxLength={ADDRESS_MAX}
              rows={3}
              placeholder={"e.g. Leopoldstraße 112\n80802 München"}
              aria-describedby={`${addressId}-hint`}
            />
            <p id={`${addressId}-hint`} className="text-sm text-muted-foreground">
              One line per row, e.g. street and house number, then postcode and city.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit">Save</Button>
            <Button type="button" variant="outline" onClick={clear} disabled={nothingToClear}>
              Clear
            </Button>
          </div>
        </form>

        <p className="text-sm text-muted-foreground">
          Sample letters use a fictional recipient, so this doesn't change them. Try it with pasted text.
        </p>
      </section>
    </div>
  );
}
