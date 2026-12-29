import { NextRequest, NextResponse } from "next/server";
import { getClientFolderName } from "@/lib/model-master";
import { listV2Bookings, uploadV2DocumentDataUrl, upsertV2Booking } from "@/lib/v2-db";
import { verifyCaptureToken } from "../token/route";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      token?: string;
      bookingNo?: string;
      docKey?: string;
      pdfDataUrl?: string;
      sizeKB?: number;
      lowQuality?: boolean;
      aiNote?: string;
      ocrMismatch?: string;
      extractedAddress?: string;
      extractedName?: string;
      extractedPin?: string;
    };

    let targetBookingNo = body.bookingNo || "";
    if (body.token) {
      const verified = verifyCaptureToken(body.token);
      if (!verified) {
        return NextResponse.json({ ok: false, error: "Magic link expired or invalid." }, { status: 401 });
      }
      targetBookingNo = verified.bookingNo;
    }

    if (!targetBookingNo || !body.docKey || !body.pdfDataUrl) {
      return NextResponse.json({ ok: false, error: "Missing booking, docKey, or pdfDataUrl" }, { status: 400 });
    }

    const { bookings } = await listV2Bookings();
    const booking = bookings.find((b) => b.bookingNo.toLowerCase() === targetBookingNo.toLowerCase());
    if (!booking) {
      return NextResponse.json({ ok: false, error: "Booking not found" }, { status: 404 });
    }

    const targetDoc = booking.docs.find((d) => d.key === body.docKey);
    if (!targetDoc) {
      return NextResponse.json({ ok: false, error: "Document slot not found for this booking type" }, { status: 400 });
    }

    const ch4 = (booking.chassisNo || "PENDING").trim().slice(-4) || "PENDING";
    const filename = `${targetDoc.prefix}${ch4}.pdf`;
    const sizeKB = Math.min(300, Math.max(1, Number(body.sizeKB) || 180));

    await uploadV2DocumentDataUrl(booking, filename, body.pdfDataUrl);

    const updatedDocs = booking.docs.map((d) =>
      d.key === body.docKey
        ? {
            ...d,
            filename,
            ext: ".pdf" as const,
            uploaded: true,
            sizeKB,
            lowQuality: Boolean(body.lowQuality),
            aiNote: body.aiNote || d.aiNote,
            ocrMismatch: body.ocrMismatch || undefined,
            extractedAddress: body.extractedAddress || d.extractedAddress,
            extractedName: body.extractedName || d.extractedName,
            extractedPin: body.extractedPin || d.extractedPin,
            dataUrl: body.pdfDataUrl,
          }
        : d
    );

    const updatedBooking = { ...booking, docs: updatedDocs };
    await upsertV2Booking(updatedBooking);

    return NextResponse.json({
      ok: true,
      filename,
      folderName: getClientFolderName(updatedBooking),
      booking: updatedBooking,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Capture upload failed" }, { status: 500 });
  }
}
