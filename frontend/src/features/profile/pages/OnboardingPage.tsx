import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { Alert, Button, Note, SelectField, TextField } from "@/components/ui";
import { useCompleteOnboarding, useMyProfile } from "@/features/profile/api";
import { cleanFullName, isValidFullName, withoutKey } from "@/lib/validation";
import { usePageTitle } from "@/lib/usePageTitle";

const IN_SHORT: [IconName, string, string][] = [
  ["paw", "What we keep:", "your account details, the pets, records and documents you add."],
  ["shield", "Who sees it:", "only you. Providers see what you send in an enquiry. Passport visitors see only what you choose to share."],
  ["lock", "Your control:", "change optional choices or delete your account at any time."],
];

type Errors = Partial<Record<"name" | "city" | "terms" | "privacy", string>>;

/** PP-01: two steps (About you → Privacy choices). Nothing is ticked for the user. */
export default function OnboardingPage() {
  usePageTitle("Set up your account");
  const navigate = useNavigate();
  const profile = useMyProfile();
  const save = useCompleteOnboarding();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(profile.data?.message.full_name ?? "");
  const [city, setCity] = useState(profile.data?.message.city ?? "");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  function next(e: FormEvent) {
    e.preventDefault();
    const found: Errors = {};
    if (!isValidFullName(name)) found.name = "Add your name (2–80 characters)";
    if (city !== "Surat") found.city = "Choose your city";
    setErrors(found);
    if (!Object.keys(found).length) setStep(2);
  }

  async function finish(e: FormEvent) {
    e.preventDefault();
    const found: Errors = {};
    if (!terms) found.terms = "Tick to agree to the Terms of use";
    if (!privacy) found.privacy = "Tick to agree to the use of your data";
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const updated = await save.call({
        full_name: cleanFullName(name),
        city,
        accept_terms: true,
        accept_privacy: true,
        marketing_consent: marketing,
      });
      await profile.mutate({ message: updated }, { revalidate: false });
      navigate("/home", { replace: true });
    } catch {
      // shown by <ErrorAlert error={save.error} />
    }
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-8 sm:py-14">
      <div className="flex items-center justify-between">
        <Logo />
        <span className="text-sm font-medium text-ink-muted">Step {step} of 2</span>
      </div>
      <ol className="mt-6 grid grid-cols-2 gap-2 text-sm font-semibold" aria-label="Steps">
        {["About you", "Your privacy choices"].map((label, i) => (
          <li
            key={label}
            aria-current={step === i + 1 ? "step" : undefined}
            className={`border-t-4 pt-2 ${step >= i + 1 ? "border-brand text-ink" : "border-line text-ink-muted"}`}
          >
            {i + 1} · {label}
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <form noValidate onSubmit={next} className="mt-8 space-y-5">
          <div>
            <h1 className="text-[28px] font-bold leading-tight tracking-tight">Set up your account</h1>
            <p className="mt-2 text-ink-muted">Just two quick steps. You can change these later.</p>
          </div>
          <TextField
            label="Your name"
            autoComplete="name"
            maxLength={80}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((x) => withoutKey(x, "name"));
            }}
            error={errors.name}
            hint="How providers will see you when you send an enquiry"
          />
          <SelectField
            label="City"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setErrors((x) => withoutKey(x, "city"));
            }}
            placeholder="Choose your city"
            options={["Surat"]}
            error={errors.city}
            hint="PyaarePets is piloting in Surat. More cities after the pilot."
          />
          <Button type="submit" full>
            Continue
          </Button>
        </form>
      ) : (
        <form noValidate onSubmit={finish} className="mt-8 space-y-5">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">Your privacy choices</h1>
          <Note icon="alert">
            Draft wording for review. The final consent text, privacy notice and grievance contact will come from
            legal counsel.
          </Note>
          {(errors.terms || errors.privacy) && (
            <Alert>
              <strong>Two agreements are needed to continue.</strong> Tick both required boxes, or go back. Product
              news is optional.
            </Alert>
          )}
          <section className="rounded-lg border border-line bg-card p-4">
            <h2 className="font-semibold">In short</h2>
            <ul className="mt-2 space-y-2 text-sm text-ink-muted">
              {IN_SHORT.map(([icon, lead, text]) => (
                <li key={lead} className="flex gap-2">
                  <Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0 text-brand-text" />
                  <span>
                    <strong className="text-ink">{lead}</strong> {text}
                  </span>
                </li>
              ))}
            </ul>
            <a href="/privacy" target="_blank" className="mt-3 inline-block text-sm font-semibold text-brand-text">
              Read the full privacy notice
            </a>
          </section>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm text-ink-muted">Nothing is ticked for you. Required items are marked.</legend>
            <Consent
              checked={terms}
              onChange={(v) => {
                setTerms(v);
                setErrors((x) => withoutKey(x, "terms"));
              }}
              title="I agree to the Terms of use"
              required
              error={errors.terms}
            >
              The rules for using PyaarePets, including that health records are for your own organisation and are not
              medical advice.
            </Consent>
            <Consent
              checked={privacy}
              onChange={(v) => {
                setPrivacy(v);
                setErrors((x) => withoutKey(x, "privacy"));
              }}
              title="I agree to PyaarePets using my data as described in the privacy notice"
              required
              error={errors.privacy}
            >
              Needed to store your pets, records and reminders and to send them to you.
            </Consent>
            <Consent checked={marketing} onChange={setMarketing} title="Send me product news and offers">
              Occasional emails. Turn this off any time in Account.
            </Consent>
          </fieldset>
          <ErrorAlert error={save.error} />
          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button type="submit" className="flex-1" loading={save.loading}>
              Finish setup
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}

function Consent({
  checked,
  onChange,
  title,
  required,
  error,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  required?: boolean;
  error?: string;
  children: string;
}) {
  return (
    <label
      className={`flex gap-3 rounded-lg border bg-card p-4 ${error ? "border-danger" : "border-line"} cursor-pointer`}
    >
      <input
        type="checkbox"
        className="mt-1 h-5 w-5 shrink-0 accent-brand"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-invalid={!!error || undefined}
      />
      <span>
        <span className="font-semibold">
          {title} <span className="font-normal text-ink-muted">{required ? "(required)" : "(optional)"}</span>
        </span>
        <span className="mt-1 block text-sm text-ink-muted">{children}</span>
        {error && <span className="mt-1 block text-sm text-danger">{error}</span>}
      </span>
    </label>
  );
}
