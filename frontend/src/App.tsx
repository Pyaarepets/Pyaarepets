import { lazy, Suspense } from "react";
import { FrappeProvider } from "frappe-react-sdk";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Logo } from "@/components/Logo";
import { Loading } from "@/components/ui";
import { GuestOnly } from "@/features/auth/components/GuestOnly";
import ForgotPasswordPage from "@/features/auth/pages/ForgotPasswordPage";
import LoginPage from "@/features/auth/pages/LoginPage";
import SignupPage from "@/features/auth/pages/SignupPage";
import UpdatePasswordPage from "@/features/auth/pages/UpdatePasswordPage";
import Home from "@/features/home/pages/HomePage";
import { SignedIn } from "@/features/profile/components/SignedIn";
import { sessionUser } from "@/lib/frappe";

// Each page's code downloads when the page is first opened, so the first visit stays small.
const BusinessEnquiriesPage = lazy(
  () => import("@/features/business/pages/BusinessEnquiriesPage"),
);
const BusinessPage = lazy(
  () => import("@/features/business/pages/BusinessPage"),
);
const ListingPage = lazy(() => import("@/features/business/pages/ListingPage"));
const ReportsPage = lazy(() => import("@/features/business/pages/ReportsPage"));
const ChatPage = lazy(() => import("@/features/chat/pages/ChatPage"));
const ChatsPage = lazy(() => import("@/features/chat/pages/ChatsPage"));
const EnquiriesPage = lazy(() => import("@/features/care/pages/EnquiriesPage"));
const FindCarePage = lazy(() => import("@/features/care/pages/FindCarePage"));
const ProviderPage = lazy(() => import("@/features/care/pages/ProviderPage"));
const DashboardPage = lazy(() => import("@/features/home/pages/DashboardPage"));
const PrivacyPage = lazy(() => import("@/features/legal/pages/PrivacyPage"));
const TermsPage = lazy(() => import("@/features/legal/pages/TermsPage"));
const NotificationsPage = lazy(
  () => import("@/features/notifications/pages/NotificationsPage"),
);
const PassportPage = lazy(
  () => import("@/features/passport/pages/PassportPage"),
);
const PublicPassportPage = lazy(
  () => import("@/features/passport/pages/PublicPassportPage"),
);
const AddRecordPage = lazy(() => import("@/features/pets/pages/AddRecordPage"));
const PetProfilePage = lazy(
  () => import("@/features/pets/pages/PetProfilePage"),
);
const PetsPage = lazy(() => import("@/features/pets/pages/PetsPage"));
const RemindersPage = lazy(() => import("@/features/pets/pages/RemindersPage"));
const TimelinePage = lazy(() => import("@/features/pets/pages/TimelinePage"));
const AccountPage = lazy(() => import("@/features/profile/pages/AccountPage"));
const ProfilePage = lazy(() => import("@/features/profile/pages/ProfilePage"));
const CasePage = lazy(() => import("@/features/support/pages/CasePage"));
const HelpPage = lazy(() => import("@/features/support/pages/HelpPage"));

// Empty = same origin (Frappe serves this app at pyaarepets.com). If the front-end is hosted
// separately later, set VITE_FRAPPE_URL to the Frappe site URL at build time.
const FRAPPE_URL = import.meta.env.VITE_FRAPPE_URL ?? "";
// Realtime (new chat messages) uses Frappe's socket.io namespace, named after the site. The served page
// sets window.site_name; the Vite dev server (no Jinja) uses VITE_SITE_NAME and VITE_SOCKET_PORT.
const PAGE_SITE = window.site_name?.startsWith("{{")
  ? undefined
  : window.site_name;
const SITE_NAME = PAGE_SITE || import.meta.env.VITE_SITE_NAME;
// Only signed-in people get a realtime connection (sign-in and sign-out reload the page).
const SIGNED_IN = sessionUser() !== null;

export function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Loading />}>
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
            <Route path="/pets/:pet/passport" element={<PassportPage />} />
            <Route path="/reminders" element={<RemindersPage />} />
            <Route path="/care" element={<FindCarePage />} />
            <Route path="/care/:provider" element={<ProviderPage />} />
            <Route path="/enquiries" element={<EnquiriesPage />} />
            <Route path="/chats" element={<ChatsPage />} />
            <Route path="/chats/:chat" element={<ChatPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/help/cases/:case" element={<CasePage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/my-profile" element={<ProfilePage />} />
            <Route path="/business" element={<BusinessPage />} />
            <Route path="/business/listing" element={<ListingPage />} />
            <Route
              path="/business/enquiries"
              element={<BusinessEnquiriesPage />}
            />
            <Route path="/business/reports" element={<ReportsPage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold tracking-tight">
        Page not found
      </h1>
      <Link
        to="/"
        className="mt-4 inline-block font-semibold text-brand-text hover:underline"
      >
        Go to the home page
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <FrappeProvider
      url={FRAPPE_URL}
      enableSocket={!!SITE_NAME && SIGNED_IN}
      siteName={SITE_NAME}
      socketPort={import.meta.env.VITE_SOCKET_PORT}
    >
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </FrappeProvider>
  );
}
