import { Navigate } from "react-router-dom";
import { PageBody, PageError, TopBar } from "@/components/AppShell";
import { Card, Loading } from "@/components/ui";
import { useBusiness } from "@/features/business/api";
import { AddBranchCard } from "@/features/business/components/AddBranchCard";
import { BranchSwitcher } from "@/features/business/components/BranchSwitcher";
import { BusinessForm } from "@/features/business/components/BusinessForm";
import { GalleryCard } from "@/features/business/components/GalleryCard";
import { HolidaysEditor } from "@/features/business/components/HolidaysEditor";
import { HoursEditor } from "@/features/business/components/HoursEditor";
import { RatesEditor } from "@/features/business/components/RatesEditor";
import { useBranch } from "@/features/business/useBranch";
import { usePageTitle } from "@/lib/usePageTitle";

/** Business details, rate card and opening hours. */
export default function ListingPage() {
  usePageTitle("Business details");
  const { account, id } = useBranch();
  const { data: business, error } = useBusiness(id);
  if (error) return <PageError title="Business details" back="/account" error={error} />;
  // No application yet: the business page is where it starts.
  if (account && !account.business) return <Navigate to="/business" replace />;
  if (!business) return <Loading />;
  return (
    <>
      <TopBar title="Business details" subtitle="What parents see on your listing" back="/account" />
      <PageBody key={business.name}>
        <BranchSwitcher />
        <Card>
          <h2 className="mb-3 text-lg font-semibold">About your business</h2>
          <BusinessForm business={business} />
        </Card>
        <GalleryCard business={business} />
        <RatesEditor business={business} />
        <HoursEditor business={business} />
        <HolidaysEditor business={business} />
        <AddBranchCard />
      </PageBody>
    </>
  );
}
