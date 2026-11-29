import type { NextConfig } from "next";

// Server-side URL of the Frappe backend. Never exposed to the browser.
const FRAPPE_URL = (process.env.FRAPPE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Same-origin proxy to Frappe: the browser only ever talks to this web app, so Frappe's
  // HttpOnly `sid` cookie is first-party and works for Frappe OTP, password and Google logins.
  async rewrites() {
    return [
      { source: "/api/method/:path*", destination: `${FRAPPE_URL}/api/method/:path*` },
      { source: "/api/resource/:path*", destination: `${FRAPPE_URL}/api/resource/:path*` },
      { source: "/files/:path*", destination: `${FRAPPE_URL}/files/:path*` },
      { source: "/private/files/:path*", destination: `${FRAPPE_URL}/private/files/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
