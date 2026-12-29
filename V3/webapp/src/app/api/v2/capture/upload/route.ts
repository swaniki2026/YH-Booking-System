import { NextRequest, NextResponse } from "next/server";
import { verifyCaptureToken } from "@/lib/capture-token";
import { getClientFolderName } from "@/lib/model-master";
import { getV2BookingByIdOrNo, uploadV2DocumentDataUrl, upsertV2Booking } from "@/lib/v2-db";
import { sendPushToCreator } from "@/lib/web-push";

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

    const { booking } = await getV2BookingByIdOrNo(targetBookingNo);
    if (!booking) {
      return NextResponse.json({ ok: false, error: "Booking not found" }, { status: 404 });
    }

    const sizeKB = Math.max(1, Number(body.sizeKB) || 150);
    if (sizeKB > 200) {
      return NextResponse.json(
        { ok: false, error: `File is ${sizeKB} KB — Parivahan requires under 200 KB.` },
        { status: 400 }
      );
    }

    const ch4 = (booking.chassisNo || "PENDING").trim().slice(-4) || "PENDING";

    // Receipt upload flow:
    // - "receipt:idx:<N>" updates existing receipt row N in-place (attaches scan to R1/R2)
    // - "receipt:<label>" appends a new receipt row (R1, R2, R3...)
    if (body.docKey.startsWith("receipt:")) {
      const idxMatch = body.docKey.match(/^receipt:idx:(\d+)$/);
      const existingReceipts = Array.isArray(booking.receipts) ? [...booking.receipts] : [];
      const targetIdx = idxMatch ? Number(idxMatch[1]) : -1;
      const isExisting = targetIdx >= 0 && targetIdx < existingReceipts.length;
      const rNum = isExisting ? targetIdx + 1 : existingReceipts.length + 1;
      const rLabel = `R${rNum}`;
      const filename = `RECEIPT_${rLabel}_${ch4}.pdf`;
      const uploaded = await uploadV2DocumentDataUrl(booking, filename, body.pdfDataUrl, { skipSignedUrl: true });
      const today = new Date();
      const dd = String(today.getDate()).padStart(2, "0");
      const mm = String(today.getMonth() + 1).padStart(2, "0");
      const yyyy = today.getFullYear();

      if (isExisting) {
        existingReceipts[targetIdx] = {
          ...existingReceipts[targetIdx],
          label: existingReceipts[targetIdx].label || rLabel,
          receiptNo: existingReceipts[targetIdx].receiptNo || rLabel,
          uploaded: true,
          sizeKB,
          storagePath: uploaded?.storagePath || existingReceipts[targetIdx].storagePath,
          dataUrl: undefined,
        };
      } else {
        existingReceipts.push({
          receiptNo: rLabel,
          label: rLabel,
          date: `${dd}-${mm}-${yyyy}`,
          mode: "Online" as const,
          amount: 0,
          uploaded: true,
          sizeKB,
          storagePath: uploaded?.storagePath || undefined,
        });
      }

      const updatedBooking = {
        ...booking,
        receipts: existingReceipts,
      };
      await upsertV2Booking(updatedBooking);
      return NextResponse.json({
        ok: true,
        filename,
        receiptLabel: rLabel,
        folderName: getClientFolderName(updatedBooking),
        booking: updatedBooking,
      });
    }

    const targetDoc = booking.docs.find((d) => d.key === body.docKey);
    if (!targetDoc) {
      return NextResponse.json({ ok: false, error: "Document slot not found for this booking type" }, { status: 400 });
    }

    const filename = `${targetDoc.prefix}${ch4}.pdf`;

    const uploadedDoc = await uploadV2DocumentDataUrl(booking, filename, body.pdfDataUrl, { skipSignedUrl: true });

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
            storagePath: uploadedDoc?.storagePath || d.storagePath,
            dataUrl: undefined,
          }
        : d
    );

    const updatedBooking = { ...booking, docs: updatedDocs };
    await upsertV2Booking(updatedBooking);

    // Push Event 4 & 5: KYC Doc Uploaded / AI Flagged
    if (body.lowQuality || body.ocrMismatch) {
      void sendPushToCreator(updatedBooking, {
        title: `AI Flagged Document · ${updatedBooking.bookingNo}`,
        body: `${targetDoc.name} needs re-upload (${body.ocrMismatch || body.aiNote || "low quality"}).`,
      });
    } else {
      void sendPushToCreator(updatedBooking, {
        title: `New KYC Uploaded · ${updatedBooking.bookingNo}`,
        body: `${updatedBooking.name} uploaded ${targetDoc.name} (${sizeKB} KB).`,
      });
    }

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
