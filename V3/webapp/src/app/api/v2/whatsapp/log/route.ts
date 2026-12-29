import { NextResponse } from "next/server";
import { clearWhatsAppLog, readWhatsAppLog } from "@/lib/whatsapp-log";

export const runtime = "nodejs";

export async function GET() {
  const log = await readWhatsAppLog();
  return NextResponse.json({ ok: true, ...log });
}

export async function DELETE() {
  await clearWhatsAppLog();
  return NextResponse.json({ ok: true });
}
