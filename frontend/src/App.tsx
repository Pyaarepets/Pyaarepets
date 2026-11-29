import { FrappeProvider } from "frappe-react-sdk";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { GuestOnly } from "@/features/auth/components/GuestOnly";
import Home from "@/features/home/pages/HomePage";
import LoginPage from "@/features/auth/pages/LoginPage";
import PrivacyPage from "@/features/legal/pages/PrivacyPage";
import ProfilePage from "@/features/profile/pages/ProfilePage";
import SignupPage from "@/features/auth/pages/SignupPage";
import TermsPage from "@/features/legal/pages/TermsPage";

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
      <Route path="/my-profile" element={<ProfilePage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold tracking-tight">Page not found</h1>
      <Link to="/" className="mt-4 inline-block font-semibold text-brand-700 hover:underline">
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
