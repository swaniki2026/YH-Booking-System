import { NextRequest, NextResponse } from "next/server";
import { getClientFolderName } from "@/lib/model-master";
import { getSignedDocUrl, getV2BookingByIdOrNo } from "@/lib/v2-db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      storagePath?: string;
      bookingNo?: string;
      filename?: string;
      docKey?: string;
    };

    let storagePath = (body.storagePath || "").trim();

    if (!storagePath && body.bookingNo) {
      const { booking } = await getV2BookingByIdOrNo(body.bookingNo);
      if (booking) {
        if (body.docKey) {
          const foundDoc = booking.docs.find((d) => d.key === body.docKey);
          if (foundDoc?.storagePath) storagePath = foundDoc.storagePath;
        }
        if (!storagePath && body.filename) {
          const lower = body.filename.toLowerCase();
          const byName = booking.docs.find((d) => d.filename.toLowerCase() === lower);
          if (byName?.storagePath) {
            storagePath = byName.storagePath;
          } else {
            const byRcpt = booking.receipts.find((r) => r.storagePath && r.storagePath.toLowerCase().endsWith(lower));
            if (byRcpt?.storagePath) storagePath = byRcpt.storagePath;
          }
        }
        if (!storagePath && body.filename) {
          const folder = getClientFolderName(booking);
          storagePath = `${folder}/${body.filename}`;
        }
      }
    }

    if (!storagePath) {
      return NextResponse.json({ ok: false, error: "Storage path not found." }, { status: 404 });
    }

    const url = await getSignedDocUrl(storagePath);
    if (!url) {
      return NextResponse.json({ ok: false, error: "Could not create signed URL." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, url, storagePath });
  } catch {
    return NextResponse.json({ ok: false, error: "Signed URL request failed." }, { status: 500 });
  }
}
