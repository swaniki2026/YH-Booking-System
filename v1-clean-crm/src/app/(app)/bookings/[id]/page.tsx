import { notFound } from "next/navigation";
import { BookingCockpit } from "@/components/bookings/booking-cockpit";
import { BookingDetail } from "@/components/bookings/booking-detail";
import { canSeeContacts, getProfile, isPrivileged } from "@/lib/auth";
import { getBooking } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function BookingPage({ params, searchParams }: PageProps<"/bookings/[id]">) {
  const { id } = await params;
  const { view } = await searchParams;
  const [booking, profile] = await Promise.all([getBooking(id), getProfile()]);
  if (!booking) notFound();
  const showContacts = profile ? await canSeeContacts(profile) : false;
  const isAdmin = profile ? isPrivileged(profile) : false;
  const supabase = createAdminClient();
  const [receiptResult, commentResult, stageEventResult, documentResult] = await Promise.all([
    supabase.from("receipts").select("reference,received_on,amount_paise,payment_mode,status").eq("booking_id", id),
    supabase.from("phase_comments").select("id,activity,text,author,created_at,row_key").eq("booking_id", id),
    supabase.from("stage_events").select("to_stage,action,created_at").eq("booking_id", id).order("created_at"),
    supabase.from("documents").select("id,category,storage_path,mime_type,size_bytes,is_current,approved").eq("booking_id", id).eq("is_current", true),
  ]);
  const receipts = (receiptResult.data ?? []).map((r) => ({
    reference: String(r.reference), received_on: String(r.received_on).slice(0, 10),
    amount_paise: Number(r.amount_paise), payment_mode: String(r.payment_mode), status: String(r.status),
  }));

  if (view === "detailed") {
    return <BookingDetail booking={booking} showContacts={showContacts} receipts={receipts.map((r) => ({ reference: r.reference, received_on: r.received_on, amount: r.amount_paise, payment_mode: r.payment_mode, status: r.status }))} />;
  }

  const people = await supabase.from("profiles").select("id,name");
  const names = new Map((people.data ?? []).map((p) => [String(p.id), String(p.name)]));
  const commentRows = commentResult.data ?? (commentResult.error?.message.includes("row_key")
    ? (await supabase.from("phase_comments").select("id,activity,text,author,created_at").eq("booking_id", id)).data ?? []
    : []);
  const comments = commentRows.map((c) => ({
    id: Number(c.id), activity: Number(c.activity), text: String(c.text),
    author: c.author ? (names.get(String(c.author)) ?? "Staff") : "Staff", created_at: String(c.created_at),
    rowKey: String((c as Record<string, unknown>).row_key ?? ""),
  }));
  const stageEvents = (stageEventResult.data ?? []).map((e) => ({
    stage: Number(e.to_stage), action: String(e.action), createdAt: String(e.created_at),
  }));

  const documents = await Promise.all((documentResult.data ?? []).map(async (d) => {
    const path = String(d.storage_path ?? "");
    const { data: signed } = path
      ? await supabase.storage.from("documents").createSignedUrl(path, 3600)
      : { data: null };
    return {
      id: String(d.id), category: String(d.category), path,
      mimeType: String(d.mime_type ?? ""), sizeBytes: Number(d.size_bytes ?? 0),
      approved: Boolean(d.approved), url: signed?.signedUrl ?? "",
    };
  }));

  return <BookingCockpit booking={booking} receipts={receipts} comments={comments} stageEvents={stageEvents} showContacts={showContacts} isAdmin={isAdmin} documents={documents} />;
}
