import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import type { BookingRecord } from "@/lib/types";

const BUCKET = "v2-documents";
const SUBS_PATH = "_system/push-subscriptions.json";

interface StoredSub {
  userKey: string;
  device: string;
  subscription: webpush.PushSubscription | null;
  updatedAt: string;
}

let configured = false;
function ensureVapid(): boolean {
  const pub = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
  const priv = process.env.VAPID_PRIVATE_KEY || "";
  const subj = process.env.VAPID_SUBJECT || "mailto:contactus@swaniki.com";
  if (!pub || !priv) return false;
  if (!configured) {
    webpush.setVapidDetails(subj, pub, priv);
    configured = true;
  }
  return true;
}

export async function sendPushToCreator(
  booking: Pick<BookingRecord, "bookingNo" | "salesExec" | "name" | "model">,
  payload: { title: string; body: string; url?: string; icon?: string }
): Promise<{ sent: number; skipped: boolean }> {
  try {
    if (!ensureVapid()) return { sent: 0, skipped: true };
    const creatorKey = String(booking.salesExec || "").trim().toLowerCase();
    if (!creatorKey) return { sent: 0, skipped: true };

    const admin = createAdminClient();
    if (!admin) return { sent: 0, skipped: true };

    const { data, error } = await admin.storage.from(BUCKET).download(SUBS_PATH);
    if (error || !data) return { sent: 0, skipped: true };

    const subs = JSON.parse(await data.text()) as StoredSub[];
    if (!Array.isArray(subs) || subs.length === 0) return { sent: 0, skipped: false };

    // Strictly target ONLY subscriptions belonging to the booking's creator
    const targets = subs.filter((s) => s.subscription?.endpoint && s.userKey === creatorKey);
    if (targets.length === 0) return { sent: 0, skipped: false };

    const msg = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || `/?booking=${encodeURIComponent(booking.bookingNo)}`,
      icon: payload.icon || "/icons/bs-desk-192.png",
    });

    const deadEndpoints = new Set<string>();
    let sent = 0;

    await Promise.all(
      targets.map(async (t) => {
        try {
          await webpush.sendNotification(t.subscription as webpush.PushSubscription, msg);
          sent += 1;
        } catch (err: unknown) {
          const code = (err as { statusCode?: number })?.statusCode;
          if (code === 404 || code === 410) {
            if (t.subscription?.endpoint) deadEndpoints.add(t.subscription.endpoint);
          }
        }
      })
    );

    if (deadEndpoints.size > 0) {
      const pruned = subs.filter((s) => !deadEndpoints.has(s.subscription?.endpoint || ""));
      await admin.storage.from(BUCKET).upload(SUBS_PATH, Buffer.from(JSON.stringify(pruned, null, 2)), {
        contentType: "application/json",
        upsert: true,
      });
    }

    return { sent, skipped: false };
  } catch {
    return { sent: 0, skipped: true };
  }
}
