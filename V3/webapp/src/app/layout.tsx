import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { V2StoreProvider } from "@/lib/v2-store";
import { GlobalActivityBar } from "@/components/GlobalActivityBar";
import { AppUpdateAndExtPrompt } from "@/components/AppUpdateAndExtPrompt";
import { OfficeHoursGate } from "@/components/OfficeHoursGate";
import { AppInputHelpers } from "@/components/AppInputHelpers";
import { GlobalConfirmHost } from "@/components/ConfirmDialog";
import { DoubleBackExitGuard } from "@/components/DoubleBackExitGuard";
import "./globals.css";
import "./redesign.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "BS Desk — Yash Honda Booking System",
  description: "Yash Honda Booking System V3 — BS Desk, BS Mobile & BS Extn",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BS Desk",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={figtree.variable} data-yh-fs="s" suppressHydrationWarning>
      <body>
        <GlobalActivityBar />
        <AppUpdateAndExtPrompt />
        <AppInputHelpers />
        <GlobalConfirmHost />
        <DoubleBackExitGuard />
        <V2StoreProvider>
          <OfficeHoursGate>{children}</OfficeHoursGate>
        </V2StoreProvider>
      </body>
    </html>
  );
}
