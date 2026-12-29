export function toPaise(value: string | number): number {
  if (typeof value === "number") return Math.round(value * 100);
  const cleaned = String(value).replace(/[₹,\s]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

export function fromPaise(paise: number): string {
  return (paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatINR(paise: number): string {
  return `₹${fromPaise(paise)}`;
}
