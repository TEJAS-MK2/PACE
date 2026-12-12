import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PACE — Move with purpose",
  description: "Your training, your people, your pace. Track activities and understand your progress.",
  applicationName: "PACE",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "PACE" },
  openGraph: {
    type: "website",
    title: "PACE — Move with purpose",
    description: "Track your training, discover routes and move with your community. Find your pace with PACE.",
    siteName: "PACE",
  },
  twitter: {
    card: "summary",
    title: "PACE — Move with purpose",
    description: "Track your training, discover routes and move with your community. Find your pace with PACE.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f3" },
    { media: "(prefers-color-scheme: dark)", color: "#101311" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
