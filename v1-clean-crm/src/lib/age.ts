const NOW = Date.now();

export function ageInDays(createdAt: string) {
  const diff = NOW - new Date(createdAt).getTime();
  return Math.max(1, Math.round(diff / 86400000));
}
