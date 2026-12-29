import { NextRequest, NextResponse } from "next/server";
import { getStaffCapturePin, setStaffCapturePin } from "@/lib/v2-db";

export async function GET() {
  try {
    const pin = await getStaffCapturePin();
    return NextResponse.json({ ok: true, pin });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not load PIN." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { pin?: string };
    const nextPin = (body.pin || "").trim();
    if (!/^\d{4,8}$/.test(nextPin)) {
      return NextResponse.json({ ok: false, error: "PIN must be 4 to 8 digits." }, { status: 400 });
    }
    const saved = await setStaffCapturePin(nextPin);
    if (!saved) {
      return NextResponse.json({ ok: false, error: "Could not save PIN to storage." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, pin: nextPin });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to update PIN." }, { status: 500 });
  }
}
