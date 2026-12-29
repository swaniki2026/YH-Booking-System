import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "v2-documents";
const LOG_PATH = "_config/whatsapp-log.json";
const MAX_ENTRIES = 500;

export type WhatsAppLogStatus = "sent" | "fallback" | "failed";

export interface WhatsAppLogEntry {
  id: string;
  at: string; // ISO timestamp
  bookingNo: string;
  customerName: string;
  phone: string;
  status: WhatsAppLogStatus;
  templateName: string;
  messageId?: string;
  error?: string;
}

export interface WhatsAppLogStore {
  counts: {
    total: number;
    sent: number;
    fallback: number;
    failed: number;
  };
  entries: WhatsAppLogEntry[];
}

const EMPTY_LOG: WhatsAppLogStore = {
  counts: { total: 0, sent: 0, fallback: 0, failed: 0 },
  entries: [],
};

export async function readWhatsAppLog(): Promise<WhatsAppLogStore> {
  const admin = createAdminClient();
  if (!admin) return EMPTY_LOG;
  try {
    const { data, error } = await admin.storage.from(BUCKET).download(LOG_PATH);
    if (error || !data) return EMPTY_LOG;
    const text = await data.text();
    const parsed = JSON.parse(text) as Partial<WhatsAppLogStore>;
    const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
    const counts = parsed.counts || {
      total: entries.length,
      sent: entries.filter((e) => e.status === "sent").length,
      fallback: entries.filter((e) => e.status === "fallback").length,
      failed: entries.filter((e) => e.status === "failed").length,
    };
    return { counts, entries };
  } catch {
    return EMPTY_LOG;
  }
}

export async function clearWhatsAppLog(): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  try {
    const blob = new Blob([JSON.stringify(EMPTY_LOG)], { type: "application/json" });
    await admin.storage
      .from(BUCKET)
      .upload(LOG_PATH, blob, { upsert: true, contentType: "application/json" });
  } catch {
    // ignore
  }
}

export async function appendWhatsAppLog(
  entry: Omit<WhatsAppLogEntry, "id" | "at">
): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  try {
    const current = await readWhatsAppLog();
    const nextEntry: WhatsAppLogEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
    };
    const nextStore: WhatsAppLogStore = {
      counts: {
        total: (current.counts.total || 0) + 1,
        sent: (current.counts.sent || 0) + (entry.status === "sent" ? 1 : 0),
        fallback: (current.counts.fallback || 0) + (entry.status === "fallback" ? 1 : 0),
        failed: (current.counts.failed || 0) + (entry.status === "failed" ? 1 : 0),
      },
      entries: [nextEntry, ...current.entries].slice(0, MAX_ENTRIES),
    };
    const blob = new Blob([JSON.stringify(nextStore)], { type: "application/json" });
    await admin.storage
      .from(BUCKET)
      .upload(LOG_PATH, blob, { upsert: true, contentType: "application/json" });
  } catch {
    // Non-blocking: never fail a WhatsApp send because logging failed
  }
}
