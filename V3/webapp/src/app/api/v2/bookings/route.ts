import { NextRequest, NextResponse } from "next/server";
import { getV2BookingByIdOrNo, listV2Bookings, updateV2BookingApprovals, upsertV2Booking } from "@/lib/v2-db";
import { checkBookingDuplicates } from "@/lib/duplicate-check";
import { sendPushToCreator } from "@/lib/web-push";
import type { BookingRecord } from "@/lib/types";

export async function GET(req: NextRequest) {
  const bookingNo = req.nextUrl.searchParams.get("bookingNo")?.trim();
  if (bookingNo) {
    const one = await getV2BookingByIdOrNo(bookingNo);
    if (!one.booking) {
      return NextResponse.json({ ok: false, error: "Booking not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, source: one.source, booking: one.booking });
  }
  const res = await listV2Bookings();
  return NextResponse.json({ ok: true, source: res.source, bookings: res.bookings });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      booking?: BookingRecord;
      corporateOverride?: boolean;
    };
    if (!body.booking) {
      return NextResponse.json({ ok: false, error: "Missing booking payload" }, { status: 400 });
    }
    const existing = await getV2BookingByIdOrNo(body.booking.bookingNo).catch(() => ({ booking: null }));
    const isNewBooking = !existing.booking;

    // Server-side duplicate enforcement (Chassis/Engine always; 2-vehicle phone limit on new bookings)
    const { bookings: allBookings } = await listV2Bookings();
    const dup = checkBookingDuplicates(body.booking, allBookings);
    if (dup.chassisConflict) {
      return NextResponse.json(
        {
          ok: false,
          code: "DUPLICATE_CHASSIS",
          error: `Chassis No. ${body.booking.chassisNo} is already assigned to booking ${dup.chassisConflict.bookingNo}.`,
        },
        { status: 409 }
      );
    }
    if (dup.engineConflict) {
      return NextResponse.json(
        {
          ok: false,
          code: "DUPLICATE_ENGINE",
          error: `Engine No. ${body.booking.engineNo} is already assigned to booking ${dup.engineConflict.bookingNo}.`,
        },
        { status: 409 }
      );
    }
    if (isNewBooking && dup.exceedsTwoVehicleLimit) {
      const canOverride = dup.canCorporateOverride && Boolean(body.corporateOverride);
      if (!canOverride) {
        const list = dup.phoneMatches.map((m) => m.bookingNo).join(", ");
        return NextResponse.json(
          {
            ok: false,
            code: "MAX_VEHICLES_REACHED",
            error: `Limit reached: ${body.booking.phone} already has ${dup.phoneMatches.length} active bookings (${list}). A customer can book at most 2 vehicles.`,
          },
          { status: 409 }
        );
      }
    }

    const res = await upsertV2Booking(body.booking);

    // Push Event 1: New Booking Created
    if (isNewBooking) {
      void sendPushToCreator(body.booking, {
        title: `New Booking · ${body.booking.bookingNo}`,
        body: `${body.booking.name} booked ${body.booking.model}.`,
      });
    }

    return NextResponse.json({ ok: true, source: res.source, booking: res.booking });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid booking payload" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      bookingNo?: string;
      approvals?: BookingRecord["approvals"];
    };
    if (!body.bookingNo || !body.approvals) {
      return NextResponse.json({ ok: false, error: "Missing bookingNo or approvals" }, { status: 400 });
    }
    const prev = await getV2BookingByIdOrNo(body.bookingNo).catch(() => ({ booking: null }));
    const res = await updateV2BookingApprovals(body.bookingNo, body.approvals);

    if (prev.booking) {
      // Push Event 2: Accounts OK Approved
      if (!prev.booking.approvals?.accountsOk && body.approvals.accountsOk) {
        void sendPushToCreator(prev.booking, {
          title: `Accounts OK Approved · ${prev.booking.bookingNo}`,
          body: `Tax & Vahan unlocked for ${prev.booking.name} (${prev.booking.model}).`,
        });
      }
      // Push Event 3: HSRP Plate Received
      if (!prev.booking.approvals?.hsrpRecdDate && body.approvals.hsrpRecdDate) {
        void sendPushToCreator(prev.booking, {
          title: `HSRP Received · ${prev.booking.bookingNo}`,
          body: `${prev.booking.name}'s number plate arrived (${body.approvals.hsrpRecdDate}) — ready for delivery!`,
        });
      }
    }

    return NextResponse.json({ ok: res.ok, source: res.source });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid approvals payload" }, { status: 400 });
  }
}
