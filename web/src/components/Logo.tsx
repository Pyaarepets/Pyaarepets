import Link from "next/link";

export function PawIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="var(--color-brand-500)" />
      <g fill="#fff">
        <ellipse cx="10" cy="12.5" rx="2.4" ry="3" />
        <ellipse cx="22" cy="12.5" rx="2.4" ry="3" />
        <ellipse cx="14" cy="8.6" rx="2.2" ry="2.8" />
        <ellipse cx="18" cy="8.6" rx="2.2" ry="2.8" />
        <path d="M16 14.5c-3.6 0-6.5 4-6.5 6.6 0 2 1.6 2.9 3.3 2.9 1.3 0 2.1-.7 3.2-.7s1.9.7 3.2.7c1.7 0 3.3-.9 3.3-2.9 0-2.6-2.9-6.6-6.5-6.6z" />
      </g>
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="PyaarePets home">
      <PawIcon />
      <span className={`text-lg font-bold tracking-tight ${light ? "text-white" : "text-ink-900"}`}>
        Pyaare<span className={light ? "text-brand-200" : "text-brand-500"}>Pets</span>
      </span>
    </Link>
  );
}
