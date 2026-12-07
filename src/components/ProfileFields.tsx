import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/hooks/useT";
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
  const { t } = useT();
  return (
    <div className={className}>
      <div className="space-y-2">
        <Label htmlFor={nameId}>{t("pf.name")}</Label>
        <Input
          id={nameId}
          value={fullName}
          onChange={(e) => onFullName(e.target.value)}
          autoComplete="name"
          maxLength={NAME_MAX}
          placeholder={t("pf.namePlaceholder")}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={addressId}>{t("pf.address")}</Label>
        <Textarea
          id={addressId}
          value={address}
          onChange={(e) => onAddress(e.target.value)}
          autoComplete="street-address"
          maxLength={ADDRESS_MAX}
          rows={3}
          placeholder={t("pf.addressPlaceholder")}
          aria-describedby={`${addressId}-hint`}
        />
        <p id={`${addressId}-hint`} className="text-sm text-muted-foreground">
          {t("pf.addressHint")}
        </p>
      </div>
    </div>
  );
}
