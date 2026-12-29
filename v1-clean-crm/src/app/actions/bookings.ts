"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/auth";
import { nextBookingNumber } from "@/lib/booking-number";
import { toPaise } from "@/lib/money";
import { validateParivahanFilename } from "@/lib/parivahan-naming";
import { COMPONENTS } from "@/lib/types";

export type BookingFormState = { error?: string };

export type CustomerLookup = {
  name: string;
  surname: string;
  father_name: string;
  address: string;
  city: string;
  pincode: string;
  age: string;
  email: string;
  model: string;
  colour: string;
  financier: string;
};

const schema = z.object({
  booking_date: z.string().min(1),
  branch: z.string().min(1),
  business_line: z.enum(["RedWing", "BigWing"]),
  customer_name: z.string().min(2),
  customer_mobile: z.string().regex(/^\d{10}$/),
  model: z.string().min(1),
  colour: z.string().min(1),
  finance_mode: z.enum(["cash", "finance"]),
  financier: z.string().optional(),
  delivery_committed_date: z.string().optional(),
  consent: z.string().optional(),
});

export async function getModelDefaults(model: string) {
  const supabase = await createAdminClient();
  const { data } = await supabase.from("model_component_defaults").select("*").eq("model", model).maybeSingle();
  if (!data) return null;
  return {
    ex_showroom: String(Number(data.ex_showroom_paise) / 100),
    insurance: String(Number(data.insurance_paise) / 100),
    standard: String(Number(data.std_accessories_paise) / 100),
    rsa: String(Number(data.rsa_paise) / 100),
    extended_warranty: String(Number(data.extended_warranty_paise) / 100),
    helmets: String(Number(data.helmets_paise) / 100),
  };
}

export type CustomerSuggestion = CustomerLookup & {
  mobile: string;
  source: "booking" | "quote";
};

export async function searchCustomersByMobilePrefix(query: string): Promise<CustomerSuggestion[]> {
  const digits = String(query ?? "").replace(/\D/g, "");
  if (digits.length < 1) return [];
  const profile = await getProfile();
  if (!profile) return [];

  const supabase = await createAdminClient();
  const [bookingResult, quoteResult] = await Promise.all([
    supabase.from("bookings")
      .select("customer_mobile,customer_name,customer_surname,father_name,address,city,pincode,age,customer_email,model,colour,financier")
      .ilike("customer_mobile", `%${digits}%`)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase.from("quotes")
      .select("mobile,customer_name,model,colour")
      .ilike("mobile", `%${digits}%`)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const byMobile = new Map<string, CustomerSuggestion>();

  for (const b of bookingResult.data ?? []) {
    const mobile = String(b.customer_mobile ?? "");
    if (!mobile || byMobile.has(mobile)) continue;
    byMobile.set(mobile, {
      mobile,
      source: "booking",
      name: String(b.customer_name ?? ""),
      surname: String(b.customer_surname ?? ""),
      father_name: String(b.father_name ?? ""),
      address: String(b.address ?? ""),
      city: String(b.city ?? ""),
      pincode: String(b.pincode ?? ""),
      age: b.age ? String(b.age) : "",
      email: String(b.customer_email ?? ""),
      model: String(b.model ?? ""),
      colour: String(b.colour ?? ""),
      financier: String(b.financier ?? ""),
    });
  }

  for (const q of quoteResult.data ?? []) {
    const mobile = String(q.mobile ?? "");
    if (!mobile || byMobile.has(mobile)) continue;
    byMobile.set(mobile, {
      mobile,
      source: "quote",
      name: String(q.customer_name ?? ""),
      surname: "",
      father_name: "",
      address: "",
      city: "",
      pincode: "",
      age: "",
      email: "",
      model: String(q.model ?? ""),
      colour: String(q.colour ?? ""),
      financier: "",
    });
  }

  return Array.from(byMobile.values())
    .sort((a, b) => {
      const aStarts = a.mobile.startsWith(digits) ? 0 : 1;
      const bStarts = b.mobile.startsWith(digits) ? 0 : 1;
      return aStarts - bStarts;
    })
    .slice(0, 8);
}

export async function searchCustomerByMobile(mobile: string): Promise<CustomerLookup | null> {
  const digits = String(mobile ?? "").replace(/\D/g, "");
  if (!/^\d{10}$/.test(digits)) return null;
  const profile = await getProfile();
  if (!profile) return null;

  const supabase = await createAdminClient();
  const [bookingResult, quoteResult] = await Promise.all([
    supabase.from("bookings")
      .select("customer_name,customer_surname,father_name,address,city,pincode,age,customer_email,model,colour,financier")
      .eq("customer_mobile", digits).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("quotes")
      .select("customer_name,model,colour")
      .eq("mobile", digits).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const booking = bookingResult.data;
  const quote = quoteResult.data;
  const source = booking ?? quote;
  if (!source) return null;

  return {
    name: String(source.customer_name ?? ""),
    surname: String(booking?.customer_surname ?? ""),
    father_name: String(booking?.father_name ?? ""),
    address: String(booking?.address ?? ""),
    city: String(booking?.city ?? ""),
    pincode: String(booking?.pincode ?? ""),
    age: booking?.age ? String(booking.age) : "",
    email: String(booking?.customer_email ?? ""),
    model: String(source.model ?? ""),
    colour: String(source.colour ?? ""),
    financier: String(booking?.financier ?? ""),
  };
}

async function storeFile(supabase: Awaited<ReturnType<typeof createAdminClient>>, file: File, path: string) {
  const { error } = await supabase.storage.from("documents").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

export async function createBooking(_state: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const profile = await getProfile();
  if (!profile) return { error: "Session expired. Sign in again." };

  const parsed = schema.safeParse({
    booking_date: formData.get("booking_date"),
    branch: formData.get("branch"),
    business_line: formData.get("business_line"),
    customer_name: formData.get("customer_name"),
    customer_mobile: formData.get("customer_mobile"),
    model: formData.get("model"),
    colour: formData.get("colour"),
    finance_mode: formData.get("finance_mode"),
    financier: String(formData.get("financier") ?? "") || undefined,
    delivery_committed_date: String(formData.get("delivery_committed_date") ?? "") || undefined,
    consent: String(formData.get("consent") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  if (parsed.data.consent !== "on") return { error: "Customer consent to store identity documents is required." };

  const docEntries = [
    ["booking_form", "Booking form"],
    ["pan_card", "PAN card"],
    ["aadhaar_card", "Aadhaar / identity proof"],
    ["electricity_bill", "Electricity bill"],
    ["water_bill", "Water bill"],
  ] as const;
  for (const [key, category] of docEntries) {
    const file = formData.get(key) as File | null;
    if (file && file.size > 0) {
      const check = validateParivahanFilename(file.name, category, parsed.data.customer_mobile);
      if (!check.ok) return { error: `${category}: ${check.error}` };
    }
  }

  const values = Object.fromEntries(COMPONENTS.map((c) => [c.key, String(formData.get(`amount_${c.key}`) ?? "0")]));
  const supabase = await createAdminClient();
  const number = await nextBookingNumber(new Date(`${parsed.data.booking_date}T00:00:00+05:30`));

  const accessoryNames = formData.getAll("accessory_name").map(String);
  const accessoryPrices = formData.getAll("accessory_price").map(String);
  const accessoryFoc = formData.getAll("accessory_foc").map(String);
  const optionalAccessories = accessoryNames.map((name, i) => ({
    name, price_paise: toPaise(accessoryPrices[i] ?? "0"), foc: accessoryFoc[i] === "on",
  }));

  const amounts = COMPONENTS.map((c) => ({
    component_key: c.key, label: c.label,
    included: true,
    amount_paise: toPaise(values[c.key]),
  }));
  const hpExtra = parsed.data.finance_mode === "finance" ? 50000 : 0;
  const optionalTotal = optionalAccessories.filter((a) => !a.foc).reduce((s, a) => s + a.price_paise, 0);
  const total = amounts.reduce((s, a) => s + a.amount_paise, 0) + optionalTotal + hpExtra;
  const totals: Record<string, string | number | boolean> = Object.fromEntries(amounts.map((a) => [a.component_key, a.amount_paise]));
  totals.optional_accessories = optionalTotal;
  totals.hp_charge_extra = hpExtra;
  totals.send_whatsapp = formData.get("send_whatsapp") === "on";

  const { data: inserted, error } = await supabase.from("bookings").insert({
    booking_number: number,
    booking_date: parsed.data.booking_date,
    customer_name: parsed.data.customer_name,
    customer_surname: String(formData.get("customer_surname") ?? "") || null,
    father_name: String(formData.get("father_name") ?? "") || null,
    address: String(formData.get("address") ?? "") || null,
    city: String(formData.get("city") ?? "") || null,
    pincode: String(formData.get("pincode") ?? "") || null,
    age: Number(formData.get("age") ?? 0) || null,
    customer_mobile: parsed.data.customer_mobile,
    customer_email: String(formData.get("customer_email") ?? "") || null,
    model: parsed.data.model, colour: parsed.data.colour,
    branch: parsed.data.branch, business_line: parsed.data.business_line,
    sales_executive_id: profile.id,
    financier: parsed.data.finance_mode === "finance" ? (parsed.data.financier ?? null) : null,
    finance_mode: parsed.data.finance_mode,
    hp_charge_paise: hpExtra,
    optional_accessories: optionalAccessories,
    rsa_paise: toPaise(values.rsa ?? "0"),
    extended_warranty_paise: toPaise(values.extended_warranty ?? "0"),
    delivery_committed_date: parsed.data.delivery_committed_date ?? null,
    totals, total_due_paise: total, verified_paise: 0, outstanding_paise: total,
    state: "draft", stage: 1, status: "Booking created",
  }).select("id").single();
  if (error) return { error: error.message };

  await supabase.from("price_components").insert(amounts.map((a) => ({ ...a, booking_id: inserted.id })));
  for (const [key, category] of [
    ["booking_form", "Booking form"],
    ["pan_card", "PAN card"],
    ["aadhaar_card", "Aadhaar / identity proof"],
    ["electricity_bill", "Electricity bill"],
    ["water_bill", "Water bill"],
  ] as const) {
    const file = formData.get(key) as File | null;
    if (file && file.size > 0) {
      const path = await storeFile(supabase, file, `${inserted.id}/${encodeURIComponent(category)}/${Date.now()}-${file.name}`);
      const { data: rule } = await supabase.from("document_rules").select("size_limit_kb").eq("category", category).maybeSingle();
      const limitKb = Number(rule?.size_limit_kb ?? 200);
      await supabase.from("documents").insert({
        booking_id: inserted.id, category, storage_path: path, version: 1,
        mime_type: file.type, size_bytes: file.size, compressed: true, is_current: true, uploaded_by: profile.id,
        remarks: file.size > limitKb * 1024 ? `Oversized (${Math.round(file.size / 1024)} KB > ${limitKb} KB) — approval required` : null,
      });
    }
  }
  await supabase.from("consents").insert({
    booking_id: inserted.id, accepted: true, accepted_at: new Date().toISOString(), accepted_by: profile.id,
  });
  await supabase.from("audit_log").insert({
    actor_id: profile.id, action: "Booking created", entity_type: "booking", entity_id: inserted.id,
    metadata: { booking_number: number, total_paise: total, finance_mode: parsed.data.finance_mode },
  });

  revalidatePath("/bookings"); revalidatePath("/home");
  redirect(`/bookings/${inserted.id}`);
}
