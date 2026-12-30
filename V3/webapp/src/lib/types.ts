export type UserRole = "Manager" | "Accounts" | "Admin" | "Staff";
export type RtoPassingType = "Individual" | "Company" | "BH";
export type BookingType = "Normal" | "CSD" | "Corporate" | "BH";
export type PassingTick = "MH-61" | "BH" | "MH-14" | "Other";

export interface ModelColourDetail {
  name: string;
  simpleName?: string;
  hex: string;
}

export interface ColourMasterEntry {
  code: string;
  name: string; // Simple colour name (e.g. Black, Blue, Red)
  hex: string;
  aliases?: string; // Optional comma-separated official Honda names / notes
  active: boolean;
}

export interface ModelGroupEntry {
  code: string;
  name: string; // e.g. Scooters, Motorcycles, BigBikes, EV
  division: string; // RedWing | BigWing | Both
  quotePrefix?: string;
  active: boolean;
}

export interface AccessoryMasterEntry {
  id: string;
  name: string;
  partNo?: string;
  kind: "std" | "opt";
  division?: "RedWing" | "BigWing" | "Both";
  modelApplicability?: string;
  amount: number;
  isPriceEditable: boolean;
  sortOrder?: number;
  active: boolean;
}

export interface ModelAccessorySpec {
  id: string;
  name: string;
  partNo?: string;
  productType?: string;
  amount: number;
  isStandard: boolean;
  isPriceEditable: boolean;
}

export interface ModelMasterEntry {
  code: string;
  name: string;
  group: string;
  segment: string;
  cc: string;
  ccDisplacement?: number;
  exShowroom: number;
  csdExShowroom?: number;
  onRoadPrice?: number;
  tcs: string;
  insurance: number;
  rtoInd: number;
  rtoComp: number;
  rtoBh: number;
  std: number;
  opt: number;
  ew: number;
  ceramic: number;
  rsa: number;
  helmets: number;
  hypo: number;
  servCharges?: number;
  waitingPeriodDays?: number;
  colors: string[];
  colourDetails?: ModelColourDetail[];
  mappedAccessories?: ModelAccessorySpec[];
  downpayment: number;
  emi24: number;
  emi36: number;
  emi48: number;
  active: boolean;
}

export interface PricingHead {
  key: string;
  label: string;
  val: number;
}

export interface AccessoryItem {
  id: string;
  name: string;
  kind: "std" | "opt";
  division?: "RedWing" | "BigWing" | "Both";
  modelApplicability?: string;
  amount: number;
  checked: boolean;
  foc: boolean;
}

export type ReceiptMode = "Cash" | "Online" | "UPI" | "Card" | "Financier" | "JV" | "Cheque";

export interface ReceiptItem {
  receiptNo?: string;
  label: string;
  date: string;
  mode: ReceiptMode;
  amount: number;
  uploaded: boolean;
  sizeKB?: number;
  storagePath?: string;
  dataUrl?: string;
}

export type DocCategory = "book" | "kyc" | "rto" | "tax" | "csd" | "corp" | "exch";

export interface DocumentItem {
  key: string;
  cat: DocCategory;
  catLabel: string;
  name: string;
  prefix: string;
  ext: ".pdf" | ".jpg";
  filename: string;
  uploaded: boolean;
  sizeKB: number;
  lowQuality: boolean;
  ocrMismatch?: string;
  aiNote?: string;
  extractedAddress?: string;
  extractedName?: string;
  extractedPin?: string;
  storagePath?: string;
  dataUrl?: string;
}

export interface ApprovalsState {
  passingOk: boolean;
  passingName: string;
  accountsOk: boolean;
  taxPressName: string;
  taxPaid: boolean;
  hsrpOrdered: boolean;
  hsrpOrderDate: string;
  hsrpRecdDate: string;
  managerWarningOverrideBy?: string;
  managerWarningOverrideAt?: string;
  docsMergedOverrideBy?: string;
  docsMergedOverrideAt?: string;
  docsMergedOverrideNote?: string;
  parivahanSubmittedAt?: string;
  parivahanSubmittedBy?: string;
  pdiCompletedAt?: string;
  pdiCompletedBy?: string;
  deliveredAt?: string;
  deliveredBy?: string;
  sentBackReason?: string;
  sentBackBy?: string;
  sentBackAt?: string;
  stageEnteredAt?: string;
}

export interface BookingAuditEntry {
  id: string;
  at: string;
  user: string;
  source: "BS Desk" | "BS Mobile" | "BS Extn" | "KYC Link" | "AI Check";
  action: string;
  detail: string;
  from?: string;
  to?: string;
}

export interface BookingRecord {
  id: number;
  bookingNo: string;
  bookingDate: string;
  bookingType?: BookingType;
  branch: string;
  businessLine: string;
  salesExec: string;
  ageingDays: number;
  auditLog?: BookingAuditEntry[];
  name: string;
  middleName: string;
  lastName: string;
  fatherHusbandName?: string;
  waitingPeriod?: string;
  waitingPeriodDays?: number;
  tentativeDeliveryDate?: string;
  waitingPeriodConfirmed?: boolean;
  waitingPeriodConfirmedAt?: string;
  ward?: string;
  email: string;
  pan: string;
  city: string;
  address: string;
  pinCode: string;
  age: number;
  phone: string;
  phone2?: string;
  nominee: string;
  nomineeRelationship?: string;
  mode: string;
  financier: string;
  loanAmount: number;
  downPayment: number;
  hypothecation: string;
  selfInsurance?: boolean;
  rsaSelected?: boolean;
  ewSelected?: boolean;
  ridingGearName?: string;
  hsrpPlateNumber?: string;
  model: string;
  variant: string;
  color: string;
  chassisNo: string;
  engineNo: string;
  keyNo: string;
  allotNoDate?: string;
  regnDate?: string;
  rtoCode: string;
  rtoType: RtoPassingType;
  passingType?: PassingTick;
  passingOther?: string;
  stageHistory: string;
  overrideStage?: number;
  pricing: PricingHead[];
  accessories?: AccessoryItem[];
  receipts: ReceiptItem[];
  docs: DocumentItem[];
  approvals: ApprovalsState;
}

export interface BranchEntry {
  code: string;
  name: string;
  city: string;
  primaryRto: string;
  segment: string;
  active: boolean;
}

export interface FinancierEntry {
  code: string;
  name: string;
  category?: "Bank" | "NBFC" | "OEM Finance";
  active: boolean;
}
