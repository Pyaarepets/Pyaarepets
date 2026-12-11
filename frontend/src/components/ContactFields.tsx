import { SelectField, TextField } from "@/components/ui";
import type { Contact } from "@/lib/contact";
import { INDIAN_STATES } from "@/lib/states";

type Props = {
  value: Contact;
  errors: Partial<Record<keyof Contact, string>>;
  onChange: (field: keyof Contact, value: string) => void;
};

/** Mobile number, Address line 1, City, State and Pincode. */
export function ContactFields({ value, errors, onChange }: Props) {
  return (
    <>
      <TextField
        label="Mobile number"
        name="mobile_no"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        prefix="+91"
        placeholder="10-digit mobile number"
        value={value.mobile_no}
        onChange={(e) => onChange("mobile_no", e.target.value)}
        error={errors.mobile_no}
      />
      <TextField
        label="Address line 1"
        name="address"
        autoComplete="address-line1"
        placeholder="House no., street, area"
        maxLength={500}
        value={value.address}
        onChange={(e) => onChange("address", e.target.value)}
      />
      <TextField
        label="City"
        name="city"
        autoComplete="address-level2"
        value={value.city}
        onChange={(e) => onChange("city", e.target.value)}
      />
      <SelectField
        label="State"
        name="state"
        value={value.state}
        onChange={(e) => onChange("state", e.target.value)}
        options={INDIAN_STATES}
      />
      <TextField
        label="Pincode"
        name="pincode"
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={6}
        placeholder="6 digits"
        value={value.pincode}
        onChange={(e) => onChange("pincode", e.target.value.replace(/\D/g, ""))}
        error={errors.pincode}
      />
    </>
  );
}
