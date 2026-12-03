import { FrappeProvider } from "frappe-react-sdk";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { GuestOnly } from "@/features/auth/components/GuestOnly";
import ForgotPasswordPage from "@/features/auth/pages/ForgotPasswordPage";
import LoginPage from "@/features/auth/pages/LoginPage";
import SignupPage from "@/features/auth/pages/SignupPage";
import UpdatePasswordPage from "@/features/auth/pages/UpdatePasswordPage";
import BusinessEnquiriesPage from "@/features/business/pages/BusinessEnquiriesPage";
import BusinessPage from "@/features/business/pages/BusinessPage";
import ListingPage from "@/features/business/pages/ListingPage";
import EnquiriesPage from "@/features/care/pages/EnquiriesPage";
import FindCarePage from "@/features/care/pages/FindCarePage";
import ProviderPage from "@/features/care/pages/ProviderPage";
import DashboardPage from "@/features/home/pages/DashboardPage";
import Home from "@/features/home/pages/HomePage";
import PrivacyPage from "@/features/legal/pages/PrivacyPage";
import TermsPage from "@/features/legal/pages/TermsPage";
import NotificationsPage from "@/features/notifications/pages/NotificationsPage";
import PassportPage from "@/features/passport/pages/PassportPage";
import PublicPassportPage from "@/features/passport/pages/PublicPassportPage";
import SharePage from "@/features/passport/pages/SharePage";
import AddRecordPage from "@/features/pets/pages/AddRecordPage";
import DocumentsPage from "@/features/pets/pages/DocumentsPage";
import PetProfilePage from "@/features/pets/pages/PetProfilePage";
import PetsPage from "@/features/pets/pages/PetsPage";
import RemindersPage from "@/features/pets/pages/RemindersPage";
import TimelinePage from "@/features/pets/pages/TimelinePage";
import { SignedIn } from "@/features/profile/components/SignedIn";
import AccountPage from "@/features/profile/pages/AccountPage";
import ProfilePage from "@/features/profile/pages/ProfilePage";
import HelpPage from "@/features/support/pages/HelpPage";

// Empty = same origin (Frappe serves this app at pyaarepets.com). If the front-end is hosted
// separately later, set VITE_FRAPPE_URL to the Frappe site URL at build time.
const FRAPPE_URL = import.meta.env.VITE_FRAPPE_URL ?? "";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route
        path="/sign-in"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/signup"
        element={
          <GuestOnly>
            <SignupPage />
          </GuestOnly>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/update-password" element={<UpdatePasswordPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/passport/:token" element={<PublicPassportPage />} />
      <Route element={<SignedIn />}>
        <Route path="/home" element={<DashboardPage />} />
        <Route path="/pets" element={<PetsPage />} />
        <Route path="/pets/:pet" element={<PetProfilePage />} />
        <Route path="/pets/:pet/timeline" element={<TimelinePage />} />
        <Route path="/pets/:pet/records/new" element={<AddRecordPage />} />
        <Route path="/pets/:pet/documents" element={<DocumentsPage />} />
        <Route path="/pets/:pet/share" element={<SharePage />} />
        <Route path="/pets/:pet/passport" element={<PassportPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/care" element={<FindCarePage />} />
        <Route path="/care/:provider" element={<ProviderPage />} />
        <Route path="/enquiries" element={<EnquiriesPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/my-profile" element={<ProfilePage />} />
        <Route path="/business" element={<BusinessPage />} />
        <Route path="/business/listing" element={<ListingPage />} />
        <Route path="/business/enquiries" element={<BusinessEnquiriesPage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold tracking-tight">Page not found</h1>
      <Link to="/" className="mt-4 inline-block font-semibold text-brand-text hover:underline">
        Go to the home page
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <FrappeProvider url={FRAPPE_URL} enableSocket={false}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </FrappeProvider>
  );
}
