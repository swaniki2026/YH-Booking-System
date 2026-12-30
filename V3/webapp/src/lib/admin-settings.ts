export interface WhatsAppSettings {
  enableKycLink: boolean;
  enableReceiptConfirm: boolean;
  enableBalanceReminder: boolean;
  enableVehicleReady: boolean;
  linkExpiryHours: 6 | 24 | 72;
  kycTemplate: string;
  receiptTemplate: string;
  balanceTemplate: string;
  readyTemplate: string;
}

export interface SmartDefaultsSettings {
  defaultRtoCode: string;
  defaultServiceCharge: number;
  defaultHpFee: number;
  maxDiscountPctWithoutManager: number;
  maxUploadKB?: number;
  extensionDownloadUrl: string;
}

export interface OfficeHoursSettings {
  enabled: boolean;
  startTime: string; // "HH:MM" 24-hour IST
  endTime: string;   // "HH:MM" 24-hour IST
}

export interface AdminSettings {
  whatsapp: WhatsAppSettings;
  defaults: SmartDefaultsSettings;
  officeHours?: OfficeHoursSettings;
}

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  whatsapp: {
    enableKycLink: true,
    enableReceiptConfirm: true,
    enableBalanceReminder: true,
    enableVehicleReady: true,
    linkExpiryHours: 24,
    kycTemplate:
      "Hi {name}, please upload your KYC documents for your Honda {model} booking ({bookingNo}) here: {link}\n\nThis is an automated message — replies are not monitored. For further assistance, please reach out to the sales representative that assisted you.",
    receiptTemplate:
      "Hi {name}, we have received payment for booking {bookingNo} ({model}). Thank you for choosing Yash Honda!",
    balanceTemplate:
      "Hi {name}, your remaining balance for booking {bookingNo} ({model}) is {balance}. Please complete payment to proceed with RTO passing.",
    readyTemplate:
      "Hi {name}, great news! Your Honda {model} ({bookingNo}) is ready for delivery at Yash Honda.",
  },
  defaults: {
    defaultRtoCode: "MH-61",
    defaultServiceCharge: 1000,
    defaultHpFee: 500,
    maxDiscountPctWithoutManager: 5,
    maxUploadKB: 200,
    extensionDownloadUrl: "https://addons.mozilla.org/developers/addon/3180590/versions",
  },
};

export function getEffectiveUploadLimitKB(configuredKB?: number): number {
  const raw = Number(configuredKB);
  const base = Number.isFinite(raw) && raw >= 60 ? Math.round(raw) : 200;
  return Math.max(50, base - 10);
}

export function fillWhatsAppTemplate(
  template: string,
  vars: { name?: string; bookingNo?: string; model?: string; balance?: string; link?: string }
): string {
  return template
    .replaceAll("{name}", vars.name || "Customer")
    .replaceAll("{bookingNo}", vars.bookingNo || "")
    .replaceAll("{model}", vars.model || "vehicle")
    .replaceAll("{balance}", vars.balance || "")
    .replaceAll("{link}", vars.link || "");
}
