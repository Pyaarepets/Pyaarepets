import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PyaarePets", template: "%s · PyaarePets" },
  description: "Discover and book trusted pet care: grooming, vets, boarding, training and more.",
};

export const viewport: Viewport = {
  themeColor: "#f05d23",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
