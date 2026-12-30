import {
  forwardRef,
  useState,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import { Link, type LinkProps } from "react-router-dom";
import { Icon, type IconName } from "@/components/Icon";
import { cx } from "@/lib/cx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
  full?: boolean;
};

type Variant = "primary" | "secondary" | "ghost" | "danger";

const buttonClass = (variant: Variant, full?: boolean, className?: string) =>
  cx(
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition",
    "disabled:cursor-not-allowed disabled:opacity-60",
    variant === "primary" && "bg-brand text-brand-on shadow-sm hover:bg-brand-deep active:bg-brand-deep",
    variant === "secondary" && "border border-line bg-card text-ink hover:border-line-strong hover:bg-sunken",
    variant === "ghost" && "text-brand-text hover:bg-brand-tint",
    variant === "danger" && "border border-danger/40 bg-card text-danger hover:bg-danger-tint",
    full && "w-full",
    className,
  );

export function Button({ variant = "primary", loading, full, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button {...rest} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass(variant, full, className)}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

/** A router link that looks like a Button. */
export function ButtonLink({ variant = "primary", full, className, ...rest }: LinkProps & { variant?: Variant; full?: boolean }) {
  return <Link {...rest} className={buttonClass(variant, full, className)} />;
}

export function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Field label; `required` adds a red asterisk outside the label so the accessible name stays clean. */
function FieldLabel({ id, label, required }: { id: string; label: string; required?: boolean }) {
  return (
    <div className="mb-1.5 flex gap-0.5 text-sm font-medium text-ink">
      <label htmlFor={id}>{label}</label>
      {required && (
        <span aria-hidden="true" className="text-danger">
          *
        </span>
      )}
    </div>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  prefix?: string;
};

export const TextField = forwardRef<HTMLInputElement, FieldProps>(function TextField(
  { label, hint, error, prefix, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={className}>
      <FieldLabel id={inputId} label={label} required={rest.required} />
      <div
        className={cx(
          "flex h-11 items-center rounded-xl border bg-card transition focus-within:ring-2",
          error
            ? "border-danger focus-within:ring-danger/20"
            : "border-line focus-within:border-brand focus-within:ring-brand/15",
        )}
      >
        {prefix && (
          <span className="border-r border-line px-3 text-[15px] font-medium text-ink-muted">{prefix}</span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy}
          className="h-full w-full rounded-xl bg-transparent px-3.5 text-[15px] text-ink outline-none placeholder:text-ink-muted focus-visible:outline-none"
          {...rest}
        />
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export function Alert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "rounded-xl px-4 py-3 text-sm",
        tone === "error" && "bg-danger-tint text-danger",
        tone === "success" && "bg-success-tint text-success",
        tone === "info" && "bg-brand-tint text-brand-text",
      )}
    >
      {children}
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-lg border border-line bg-card p-4 shadow-card sm:p-5", className)}>{children}</div>;
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-muted">
      <span className="h-px flex-1 bg-sunken" />
      {label}
      <span className="h-px flex-1 bg-sunken" />
    </div>
  );
}


/** Label + hint/error wrapper shared by the select and textarea fields (TextField has its own). */
function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <FieldLabel id={id} label={label} required={required} />
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const CONTROL =
  "w-full rounded-xl border bg-card px-3.5 text-[15px] text-ink outline-none transition focus:ring-2 focus-visible:outline-none";

/** Compact input style for editable tables (services, rates, hours). Label each input with aria-label. */
export const compactControl =
  "h-10 w-full rounded-lg border border-line bg-card px-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-60";
const controlState = (error?: string | null) =>
  error ? "border-danger focus:ring-danger/20" : "border-line focus:border-brand focus:ring-brand/15";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  options: (string | { value: string; label: string })[];
  placeholder?: string;
};

export function SelectField({ label, hint, error, options, placeholder, className, id, ...rest }: SelectProps) {
  const autoId = useId();
  const selectId = id || autoId;
  return (
    <FieldShell id={selectId} label={label} hint={hint} error={error} required={rest.required} className={className}>
      <select
        id={selectId}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined}
        className={cx(CONTROL, "h-11 pr-10", controlState(error))}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const { value, label: text } = typeof o === "string" ? { value: o, label: o } : o;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </FieldShell>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: ReactNode;
  error?: string | null;
};

export function TextAreaField({ label, hint, error, className, id, rows = 4, ...rest }: TextAreaProps) {
  const autoId = useId();
  const areaId = id || autoId;
  return (
    <FieldShell id={areaId} label={label} hint={hint} error={error} required={rest.required} className={className}>
      <textarea
        id={areaId}
        rows={rows}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${areaId}-error` : hint ? `${areaId}-hint` : undefined}
        className={cx(CONTROL, "py-3", controlState(error))}
        {...rest}
      />
    </FieldShell>
  );
}

/** On/off switch with a visible label (role="switch"). */
export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <p id={id} className="text-[15px] font-medium text-ink">
          {label}
        </p>
        {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60",
          checked ? "bg-brand" : "bg-line-strong/40",
        )}
      >
        <span
          className={cx(
            "absolute top-1 h-5 w-5 rounded-full bg-card shadow transition-all",
            checked ? "left-6" : "left-1",
          )}
        />
      </button>
    </div>
  );
}

/** Segmented tabs (role="tablist"); the caller renders the selected panel. */
const TAB_LIST = "flex gap-1 overflow-x-auto rounded-xl bg-sunken p-1";
const tabClass = (active: boolean) =>
  cx(
    "flex h-9 min-w-fit flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold transition",
    active ? "bg-card text-ink shadow-card" : "text-ink-muted hover:text-ink",
  );

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={TAB_LIST}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={tabClass(t.value === value)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** A tab row where every tab is its own page (a link), with an optional count. */
export function LinkTabs({ tabs, current, label }: { tabs: { value: string; label: string; to: string; count?: number; countLabel?: string }[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className={TAB_LIST}>
      {tabs.map((t) => (
        <Link key={t.value} to={t.to} aria-current={t.value === current ? "page" : undefined} className={tabClass(t.value === current)}>
          {t.label}
          <CountBadge count={t.count ?? 0} label={t.countLabel ?? "new"} />
        </Link>
      ))}
    </nav>
  );
}

type Tone = "brand" | "accent" | "success" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<Tone, string> = {
  brand: "bg-brand-tint text-brand-text",
  accent: "bg-accent-tint text-accent-text",
  success: "bg-success-tint text-success",
  warning: "bg-warning-tint text-warning",
  danger: "bg-danger-tint text-danger",
  info: "bg-info-tint text-info",
  neutral: "bg-sunken text-ink-muted",
};

/** Status colours used across enquiries, applications, evidence and support cases. */
const STATUS_TONES: Record<string, Tone> = {
  Submitted: "info",
  Responded: "brand",
  "Appointment Proposed": "accent",
  Confirmed: "success",
  Completed: "success",
  "No Show": "danger",
  Cancelled: "neutral",
  Declined: "neutral",
  Draft: "neutral",
  "Under Review": "info",
  "More Info Needed": "warning",
  Approved: "success",
  Rejected: "danger",
  Suspended: "danger",
  Pending: "info",
  Accepted: "success",
  Open: "info",
  Replied: "brand",
  "On Hold": "warning",
  Resolved: "success",
  Closed: "neutral",
  Upcoming: "brand",
  Snoozed: "accent",
  Done: "success",
};

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", TONES[tone])}>
      {children}
    </span>
  );
}

/** Coloured by `status`; `label` shows other words for it (a business's own wording). */
export function StatusPill({ status, label }: { status: string; label?: string }) {
  return <Pill tone={STATUS_TONES[status] ?? "neutral"}>{label ?? status}</Pill>;
}

export function EmptyState({
  icon = "paw",
  title,
  children,
  action,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-card px-6 py-10 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-tint text-brand-text">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-ink">{title}</h2>
      {children && <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-16 text-ink-muted" role="status">
      <Spinner /> {label}
    </div>
  );
}

/** Small reassurance note (privacy, "not medical advice", etc.). */
export function Note({ icon = "info", children }: { icon?: IconName; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md bg-sunken px-3.5 py-3 text-sm text-ink-muted">
      <Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Pick one option from a row of chips (role="radiogroup"). */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  scroll,
}: {
  label: string;
  options: readonly (T | { value: T; label: string })[];
  value: T;
  onChange: (value: T) => void;
  /** One swipeable row on phones, for long lists. */
  scroll?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx("flex gap-2", scroll ? "overflow-x-auto pb-1 sm:flex-wrap" : "flex-wrap")}>
      {options.map((o) => {
        const { value: v, label: text } = typeof o === "string" ? { value: o, label: o } : o;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={v === value}
            onClick={() => onChange(v)}
            className={cx(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition",
              v === value ? "border-brand bg-brand-tint text-brand-text" : "border-line bg-card text-ink-muted hover:text-ink",
            )}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

/** Pick any number of options from a row of chips (role="group", aria-pressed). */
export function ChipMultiGroup({
  label,
  options,
  value,
  onChange,
  disabled,
  error,
  hint,
}: {
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  error?: string;
  hint?: string;
}) {
  const noteId = useId();
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o]);
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      <div role="group" aria-label={label} aria-describedby={error || hint ? noteId : undefined} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value.includes(o)}
            disabled={disabled}
            onClick={() => toggle(o)}
            className={cx(
              "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-60",
              value.includes(o) ? "border-brand bg-brand-tint text-brand-text" : "border-line bg-card text-ink-muted hover:text-ink",
            )}
          >
            {o}
          </button>
        ))}
      </div>
      {(error || hint) && (
        <p id={noteId} className={cx("mt-1.5 text-sm", error ? "text-danger" : "text-ink-muted")}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

/** A button that opens the file picker. */
export function FileButton({
  label,
  onFile,
  onFiles,
  accept = ".pdf,image/jpeg,image/png,image/webp",
  icon = "upload",
  primary,
  className,
  children,
}: {
  label: string;
  onFile?: (file: File) => void;
  /** Lets the user pick several files at once. */
  onFiles?: (files: File[]) => void;
  accept?: string;
  icon?: IconName;
  primary?: boolean;
  /** Replaces the button look (e.g. an "add" tile); `children` replace the icon and label. */
  className?: string;
  children?: ReactNode;
}) {
  return (
    <label
      className={
        className ??
        cx(
          "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-sm font-semibold",
          primary ? "bg-brand text-brand-on" : "border border-line bg-card text-ink",
        )
      }
    >
      {children ?? (
        <>
          <Icon name={icon} className="h-4 w-4" /> {label}
        </>
      )}
      <input
        type="file"
        accept={accept}
        multiple={!!onFiles}
        className="sr-only"
        aria-label={label}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files.length) return;
          if (onFiles) onFiles(files);
          else onFile?.(files[0]);
        }}
      />
    </label>
  );
}

/** Small count (e.g. unread messages); nothing when it is zero. */
export function CountBadge({ count, label }: { count: number; label: string }) {
  if (!count) return null;
  return (
    <span
      aria-label={`${count} ${label}`}
      className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold leading-none text-brand-on"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

type MenuItem = { label: string; icon: IconName; danger?: boolean; onSelect: () => void };

/**
 * A button that opens a menu of actions: the ⋯ icon by default, or a labelled secondary button
 * (`label` and `icon`, e.g. "Snooze") that opens its menu from the left.
 */
export function MoreMenu({ items, label, icon = "more" }: { items: MenuItem[]; label?: string; icon?: IconName }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={label ? undefined : "More actions"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={
          label
            ? buttonClass("secondary", false, "h-9 px-3 text-sm")
            : "grid h-10 w-10 place-items-center rounded-full text-ink-muted hover:bg-sunken"
        }
      >
        <Icon name={icon} className={label ? "h-4 w-4" : undefined} />
        {label}
      </button>
      {open && (
        <div
          role="menu"
          className={cx(
            "absolute top-full z-20 mt-1 w-48 overflow-hidden rounded-lg border border-line bg-card py-1 shadow-lift",
            label ? "left-0" : "right-0",
          )}
        >
          {items.map(({ label, icon, danger, onSelect }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              className={cx(
                "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] hover:bg-sunken",
                danger && "text-danger",
              )}
              onClick={() => {
                setOpen(false);
                onSelect();
              }}
            >
              <Icon name={icon} className={cx("h-4 w-4", !danger && "text-ink-muted")} /> {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
