export function maskPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length > 4 ? `${digits.slice(0, 2)}••••${digits.slice(-4)}` : "••••";
}

export function maskEmail(value: string) {
  if (!value.includes("@")) return value;
  const [name, domain] = value.split("@");
  const masked = name.length > 2 ? `${name[0]}•••${name[name.length - 1]}` : `${name[0]}••`;
  return `${masked}@${domain}`;
}
