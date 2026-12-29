import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "BS Mobile — Yash Honda Staff Assist",
  description: "Employee mobile capture, booking search & KYC upload tool",
  manifest: "/manifest-capture.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BS Mobile",
  },
};

export default function CaptureLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
