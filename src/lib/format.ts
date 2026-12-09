import { formatInTimeZone } from "date-fns-tz";

export function formatMoney(paise: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(paise / 100);
}

export function formatSlot(startIso: string, endIso: string, timezone: string): string {
  const day = formatInTimeZone(startIso, timezone, "EEEE, d MMMM yyyy");
  const from = formatInTimeZone(startIso, timezone, "h:mm a");
  const to = formatInTimeZone(endIso, timezone, "h:mm a");
  return `${day}, ${from} – ${to}`;
}

export function formatTime(iso: string, timezone: string): string {
  return formatInTimeZone(iso, timezone, "h:mm a");
}

export function formatDateTime(iso: string, timezone: string): string {
  return formatInTimeZone(iso, timezone, "d MMM yyyy, h:mm a");
}
