import { useId, useState, type FormEvent } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import PageHeader from "@/components/PageHeader";
import StateMessage from "@/components/StateMessage";
import { ADDRESS_MAX, cleanAddress, cleanName, clearProfile, getProfile, isProfileSet, NAME_MAX, setProfile } from "@/lib/profile";
import type { UserProfile } from "@/lib/redact";

// The user's own name + address for local redaction (D3.1). localStorage only (profile.ts), never uploaded.

// What redact.ts (layer 1) removes. Keep in step with the rules there.
const REMOVED = [
  "Your name and address from this page",
  "The recipient address block (name, street, postcode and city lines above it)",
  "Names after Frau, Herr, An or a greeting like “Hallo”",
  "IBANs, a Steuernummer, and numbers after labels like Kundennummer, Aktenzeichen or Mietkonto",
  "Email addresses and phone numbers",
  "Dates of birth after “geb.” or “geboren am”",
];

// Pattern rules can't recognise every name (e.g. other people mentioned in the text). Saving your own details
// here is the most reliable way to keep them out.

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
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader title="Settings">
        Add your name and address once, so LetterLens can take them out of every letter before you send anything.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
      <section aria-labelledby="profile-heading" className="space-y-5 rounded-xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="space-y-2">
          <h2 id="profile-heading" className="text-lg font-semibold">
            Your details
          </h2>
          <p className="flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-950">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Used only to remove your details before anything is sent to the cloud. Stored in this browser only, never
            uploaded. On a shared computer, press Clear when you&apos;re done.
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

      <aside aria-labelledby="removed-heading" className="space-y-3 text-sm">
        <h2 id="removed-heading" className="text-base font-semibold">
          What gets removed before sending
        </h2>
        <ul className="space-y-2 text-muted-foreground">
          {REMOVED.map((r) => (
            <li key={r} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
              {r}
            </li>
          ))}
        </ul>
        <p className="border-t pt-3 text-muted-foreground">
          Deadlines and amounts stay in the text. These rules can miss a detail, so check the preview before you approve it.
        </p>
      </aside>
      </div>
    </div>
  );
}
