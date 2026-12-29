export type UserRole = "Manager" | "Accounts" | "Admin" | "Staff";
export type RtoPassingType = "Individual" | "Company" | "BH";
export type BookingType = "Normal" | "CSD" | "Corporate" | "Exchange";
export type PassingTick = "MH-12" | "BH" | "MH-14" | "Other";

export interface ModelMasterEntry {
  code: string;
  name: string;
  group: string;
  segment: string;
  cc: string;
  exShowroom: number;
  csdExShowroom?: number;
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
  colors: string[];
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
  name: string;
  middleName: string;
  lastName: string;
  fatherHusbandName?: string;
  waitingPeriod?: string;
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
  mode: string;
  financier: string;
  loanAmount: number;
  downPayment: number;
  hypothecation: string;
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
