import { Card } from "@/components/ui";
import type { Listing } from "@/features/care/api";
import { formatPrice } from "@/lib/format";

const LINK = "inline-flex h-10 items-center rounded-xl border border-line bg-card px-4 text-sm font-semibold";

/** Services offered, contact links and directions. Shows nothing when the business added none. */
export function ProviderExtras({ p }: { p: Listing }) {
  const offers = [
    ...(p.subcategories ?? []),
    p.home_visit && "Home visits",
    p.doorstep_delivery && "Doorstep delivery",
    p.store_pickup && "In-store pickup",
    p.online_consultation && "Online consultation",
    p.emergency_service && "Emergency service",
    !!p.consultation_fee && `Consultation ${formatPrice(p.consultation_fee)}`,
    ...(p.answers ?? []).map((a) => `${a.question}: ${a.answer}`),
  ].filter(Boolean) as string[];
  const digits = (p.whatsapp ?? "").replace(/\D/g, "");
  const links = [
    ["WhatsApp", digits && `https://wa.me/${digits.length === 10 ? "91" : ""}${digits}`],
    ["Directions", p.latitude && p.longitude ? `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}` : ""],
    ["Website", p.website],
    ["Instagram", p.instagram],
    ["Facebook", p.facebook],
  ].filter(([, href]) => href?.startsWith("https://"));
  if (!offers.length && !links.length) return null;
  return (
    <Card>
      {offers.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {offers.map((o) => (
            <li key={o} className="rounded-full border border-line px-3 py-1 text-sm">
              {o}
            </li>
          ))}
        </ul>
      )}
      {links.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {links.map(([label, href]) => (
            <a key={label} href={href as string} target="_blank" rel="noopener noreferrer nofollow" className={LINK}>
              {label}
            </a>
          ))}
        </div>
      )}
    </Card>
  );
}
