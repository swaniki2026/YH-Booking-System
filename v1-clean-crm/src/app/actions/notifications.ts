"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { cached } from "@/lib/server-cache";
import { getProfile } from "@/lib/auth";

export async function getNotifications() {
  const profile = await getProfile();
  if (!profile) return [];
  const supabase = createAdminClient();
  return cached(`notifications:${profile.id}`, 2000, async () => {
    const { data } = await supabase
      .from("notifications")
      .select("id,title,body,read,related_booking_id,created_at")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(20);
    return data ?? [];
  });
}

export async function markNotificationsRead(ids: string[]) {
  const profile = await getProfile();
  if (!profile || ids.length === 0) return;
  const supabase = createAdminClient();
  await supabase.from("notifications").update({ read: true }).in("id", ids).eq("user_id", profile.id);
  revalidatePath("/", "layout");
}
