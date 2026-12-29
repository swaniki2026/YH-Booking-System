import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile || !["Admin", "CEO", "Owner"].includes(profile.role)) redirect("/home");
  return <>{children}</>;
}
