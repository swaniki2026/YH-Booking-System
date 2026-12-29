import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "v2-documents";
const CONFIG_PATH = "_config/whatsapp-config.json";

export type WhatsAppProvider = "meta" | "qr_bridge" | "manual";

export interface WhatsAppConfig {
  provider: WhatsAppProvider;
  // Meta Cloud API
  phoneNumberId: string;
  accessToken: string;
  templateName: string;
  templateLang: string;
  displayLabel: string;
  // QR Bridge
  qrBridgeUrl: string;
  qrBridgeSecret: string;
  qrDailyCap: number;
  qrMonthlyCap: number;
  qrDelaySec: number;
  qrJitter: boolean;
  qrFreeTextTemplate: string;
}

export interface PublicWhatsAppConfig {
  configured: boolean;
  source: "admin" | "env" | "none";
  provider: WhatsAppProvider;
  phoneNumberId: string;
  tokenMasked: string;
  templateName: string;
  templateLang: string;
  displayLabel: string;
  qrBridgeUrl: string;
  qrSecretMasked: string;
  qrDailyCap: number;
  qrMonthlyCap: number;
  qrDelaySec: number;
  qrJitter: boolean;
  qrFreeTextTemplate: string;
}

const DEFAULT_QR_TEXT =
  "Hi {name}, please upload your KYC documents for your Honda {model} booking ({bookingNo}) here: {link}\n\nReply directly here if you need help from our showroom team!";

function maskSecret(secret: string): string {
  const t = (secret || "").trim();
  if (!t) return "";
  if (t.length <= 8) return "••••••••";
  return `••••••••${t.slice(-6)}`;
}

async function readStoredConfig(): Promise<Partial<WhatsAppConfig> | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin.storage.from(BUCKET).download(CONFIG_PATH);
    if (error || !data) return null;
    const text = await data.text();
    return JSON.parse(text) as Partial<WhatsAppConfig>;
  } catch {
    return null;
  }
}

export async function readWhatsAppConfig(): Promise<{
  config: WhatsAppConfig;
  source: "admin" | "env" | "none";
}> {
  const stored = await readStoredConfig();
  const envPhone = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  const envToken = (process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
  const envTpl = (process.env.WHATSAPP_TEMPLATE_NAME || "kyc_upload_link").trim();
  const envLang = (process.env.WHATSAPP_TEMPLATE_LANG || "en").trim();

  const provider: WhatsAppProvider =
    stored?.provider === "qr_bridge" || stored?.provider === "manual" ? stored.provider : "meta";

  const phoneNumberId = (stored?.phoneNumberId || envPhone).trim();
  const accessToken = (stored?.accessToken || envToken).trim();
  const templateName = (stored?.templateName || envTpl || "kyc_upload_link").trim();
  const templateLang = (stored?.templateLang || envLang || "en").trim();
  const displayLabel = (stored?.displayLabel || "").trim();

  const qrBridgeUrl = (stored?.qrBridgeUrl || "").trim().replace(/\/+$/, "");
  const qrBridgeSecret = (stored?.qrBridgeSecret || "").trim();
  const qrDailyCap = Math.max(1, Number(stored?.qrDailyCap) || 50);
  const qrMonthlyCap = Math.max(1, Number(stored?.qrMonthlyCap) || 1000);
  const qrDelaySec = Math.max(0, Number(stored?.qrDelaySec ?? 15));
  const qrJitter = stored?.qrJitter !== false;
  const qrFreeTextTemplate = (stored?.qrFreeTextTemplate || DEFAULT_QR_TEXT).trim();

  const source: "admin" | "env" | "none" =
    stored?.phoneNumberId && stored?.accessToken
      ? "admin"
      : envPhone && envToken
        ? "env"
        : phoneNumberId && accessToken
          ? "admin"
          : "none";

  return {
    config: {
      provider,
      phoneNumberId,
      accessToken,
      templateName,
      templateLang,
      displayLabel,
      qrBridgeUrl,
      qrBridgeSecret,
      qrDailyCap,
      qrMonthlyCap,
      qrDelaySec,
      qrJitter,
      qrFreeTextTemplate,
    },
    source,
  };
}

export async function getPublicWhatsAppConfig(): Promise<PublicWhatsAppConfig> {
  const { config, source } = await readWhatsAppConfig();
  const metaOk = Boolean(config.phoneNumberId && config.accessToken);
  const qrOk = Boolean(config.qrBridgeUrl);
  return {
    configured:
      config.provider === "manual" ? true : config.provider === "qr_bridge" ? qrOk : metaOk,
    source,
    provider: config.provider,
    phoneNumberId: config.phoneNumberId,
    tokenMasked: maskSecret(config.accessToken),
    templateName: config.templateName,
    templateLang: config.templateLang,
    displayLabel: config.displayLabel,
    qrBridgeUrl: config.qrBridgeUrl,
    qrSecretMasked: maskSecret(config.qrBridgeSecret),
    qrDailyCap: config.qrDailyCap,
    qrMonthlyCap: config.qrMonthlyCap,
    qrDelaySec: config.qrDelaySec,
    qrJitter: config.qrJitter,
    qrFreeTextTemplate: config.qrFreeTextTemplate,
  };
}

export async function saveWhatsAppConfig(
  patch: Partial<WhatsAppConfig>
): Promise<{ ok: boolean; error?: string; publicConfig?: PublicWhatsAppConfig }> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Supabase admin client unavailable." };

  const current = await readWhatsAppConfig();
  const next: WhatsAppConfig = {
    provider:
      patch.provider === "meta" || patch.provider === "qr_bridge" || patch.provider === "manual"
        ? patch.provider
        : current.config.provider,
    phoneNumberId:
      patch.phoneNumberId !== undefined ? patch.phoneNumberId.trim() : current.config.phoneNumberId,
    accessToken:
      patch.accessToken && patch.accessToken.trim() && !patch.accessToken.includes("••")
        ? patch.accessToken.trim()
        : current.config.accessToken,
    templateName:
      (patch.templateName !== undefined ? patch.templateName.trim() : current.config.templateName) ||
      "kyc_upload_link",
    templateLang:
      (patch.templateLang !== undefined ? patch.templateLang.trim() : current.config.templateLang) ||
      "en",
    displayLabel:
      patch.displayLabel !== undefined ? patch.displayLabel.trim() : current.config.displayLabel,
    qrBridgeUrl:
      patch.qrBridgeUrl !== undefined
        ? patch.qrBridgeUrl.trim().replace(/\/+$/, "")
        : current.config.qrBridgeUrl,
    qrBridgeSecret:
      patch.qrBridgeSecret && patch.qrBridgeSecret.trim() && !patch.qrBridgeSecret.includes("••")
        ? patch.qrBridgeSecret.trim()
        : current.config.qrBridgeSecret,
    qrDailyCap:
      patch.qrDailyCap !== undefined ? Math.max(1, Number(patch.qrDailyCap) || 50) : current.config.qrDailyCap,
    qrMonthlyCap:
      patch.qrMonthlyCap !== undefined
        ? Math.max(1, Number(patch.qrMonthlyCap) || 1000)
        : current.config.qrMonthlyCap,
    qrDelaySec:
      patch.qrDelaySec !== undefined ? Math.max(0, Number(patch.qrDelaySec) || 0) : current.config.qrDelaySec,
    qrJitter: patch.qrJitter !== undefined ? Boolean(patch.qrJitter) : current.config.qrJitter,
    qrFreeTextTemplate:
      patch.qrFreeTextTemplate !== undefined
        ? patch.qrFreeTextTemplate.trim() || DEFAULT_QR_TEXT
        : current.config.qrFreeTextTemplate,
  };

  try {
    const blob = new Blob([JSON.stringify(next)], { type: "application/json" });
    const { error } = await admin.storage
      .from(BUCKET)
      .upload(CONFIG_PATH, blob, { upsert: true, contentType: "application/json" });
    if (error) return { ok: false, error: error.message };
    return { ok: true, publicConfig: await getPublicWhatsAppConfig() };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to save WhatsApp config." };
  }
}
