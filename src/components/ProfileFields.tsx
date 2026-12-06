import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ADDRESS_MAX, NAME_MAX } from "@/lib/profile";

// The name + address inputs, shared by Settings and the consent dialog's ProfilePrompt. Saving stays with the caller.

interface Props {
  fullName: string;
  address: string;
  onFullName: (v: string) => void;
  onAddress: (v: string) => void;
  className?: string;
}

export default function ProfileFields({ fullName, address, onFullName, onAddress, className }: Props) {
  const nameId = useId();
  const addressId = useId();
  return (
    <div className={className}>
      <div className="space-y-2">
        <Label htmlFor={nameId}>Your full name</Label>
        <Input
          id={nameId}
          value={fullName}
          onChange={(e) => onFullName(e.target.value)}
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
          onChange={(e) => onAddress(e.target.value)}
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
    </div>
  );
}
