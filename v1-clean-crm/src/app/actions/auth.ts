"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";

export type AuthState = { error?: string };

const loginSchema = z.object({
  mobile: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit mobile number"),
  password: z.string().min(1, "Enter your password"),
});

const passwordSchema = z
  .object({ password: z.string().min(8, "Use at least 8 characters"), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] });

export async function login(_state: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    mobile: String(formData.get("mobile") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: `${parsed.data.mobile}@yashhonda.local`,
    password: parsed.data.password,
  });
  if (error) return { error: "Invalid mobile number or password" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("must_change_password")
    .eq("mobile", parsed.data.mobile)
    .maybeSingle();

  redirect(profile?.must_change_password ? "/change-password" : "/home");
}

export async function demoLogin(mobile: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: `${mobile}@yashhonda.local`,
    password: mobile,
  });
  if (error) return;
  const { data: profile } = await supabase.from("profiles").select("must_change_password").eq("mobile", mobile).maybeSingle();
  redirect(profile?.must_change_password ? "/change-password" : "/home");
}

export async function changePassword(_state: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = passwordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired. Sign in again." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };

  await supabase.from("profiles").update({ must_change_password: false }).eq("id", user.id);
  redirect("/home");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function resetPasswordToMobile(userId: string, mobile: string) {
  const caller = await getProfile();
  if (!caller || !["Owner", "Admin", "CEO"].includes(caller.role)) throw new Error("Unauthorized");
  if (!/^\d{10}$/.test(mobile)) throw new Error("Invalid mobile number");
  const { createClient: createAdminClient } = await import("@supabase/supabase-js");
  const admin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
  const { error } = await admin.auth.admin.updateUserById(userId, { password: mobile });
  if (error) throw error;
  await admin.from("profiles").update({ must_change_password: true }).eq("id", userId);
}
