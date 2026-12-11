import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { Disclaimer } from "@/components/Disclaimer";
import { Logo } from "@/components/Logo";
import { Card, Loading, Pill } from "@/components/ui";
import { usePublicPassport } from "@/features/passport/api";
import { formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";
import { formatMobileForDisplay } from "@/lib/validation";

const ageText = (days: number) =>
  days >= 365 ? `${Math.floor(days / 365)} year${days >= 730 ? "s" : ""}` : `${Math.max(1, Math.floor(days / 30))} months`;

/** public passport (QR scan): read-only, only owner-chosen fields, never indexed. */
export default function PublicPassportPage() {
  usePageTitle("Pet passport");
  const { token } = useParams();
  const { data, error } = usePublicPassport(token);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  return (
    <main className="mx-auto max-w-lg space-y-5 px-4 py-8">
      <div className="flex items-center justify-between">
        <Logo />
        <Pill>Read-only</Pill>
      </div>
      {!data && !error && <Loading />}
      {(error || data?.available === false) && (
        <Card className="text-center">
          <h1 className="text-xl font-bold">This passport link isn't available</h1>
          <p className="mt-2 text-ink-muted">The owner may have turned it off, or it has expired. Ask them to share a new link.</p>
        </Card>
      )}
      {data?.available && (
        <>
          <Card className="text-center">
            {data.photo && <img src={data.photo} alt="" className="mx-auto h-28 w-28 rounded-full object-cover" />}
            <h1 className="mt-3 text-3xl font-bold">{data.pet_name}</h1>
            <p className="text-ink-muted">
              {[data.breed || data.species, data.sex !== "Unknown" && data.sex, data.age_days != null && ageText(data.age_days)]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </Card>
          {(data.records.length > 0 || data.microchip_id || data.owner_phone) && (
            <Card>
              <dl className="space-y-3">
                {data.records.map((r) => (
                  <div key={`${r.record_type}-${r.title}-${r.record_date}`}>
                    <dt className="text-sm text-ink-muted">{r.record_type}</dt>
                    <dd className="font-medium">
                      {r.title} · {formatDate(r.record_date)}
                      {r.condition_status && ` · ${r.condition_status}`}
                      {r.next_due_date && ` · next due ${formatDate(r.next_due_date)}`}
                    </dd>
                  </div>
                ))}
                {data.microchip_id && (
                  <div>
                    <dt className="text-sm text-ink-muted">Microchip</dt>
                    <dd className="font-medium">{data.microchip_id}</dd>
                  </div>
                )}
                {data.owner_phone && (
                  <div>
                    <dt className="text-sm text-ink-muted">Owner phone</dt>
                    <dd className="font-medium">
                      <a href={`tel:${data.owner_phone}`}>{formatMobileForDisplay(data.owner_phone)}</a>
                    </dd>
                  </div>
                )}
              </dl>
            </Card>
          )}
          <p className="text-sm text-ink-muted">
            Shared by the owner{data.expires_on ? ` until ${formatDate(data.expires_on)}` : ""}. Contact details,
            documents and other records stay private unless the owner chose to share them.
          </p>
          <Disclaimer />
        </>
      )}
    </main>
  );
}
