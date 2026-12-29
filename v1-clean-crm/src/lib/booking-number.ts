import { createClient } from "./supabase/server";

export async function nextBookingNumber(date = new Date()) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("next_booking_sequence", { p_year: date.getFullYear() });
  if (error) throw error;
  const seq = String(data as number).padStart(4, "0");
  return `YH-BK-${yy}${mm}-${seq}`;
}
