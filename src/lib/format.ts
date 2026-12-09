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

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function to12h(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, "0")}` + suffix : `${hour}${suffix}`;
}

/** e.g. "Sat & Sun · 8pm–10pm" built from the weekly opening hours. */
export function describeHours(weekly: Record<string, { start: string; end: string }[]>): string {
  const groups = new Map<string, number[]>();
  // Monday-first order reads more naturally
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const ranges = weekly[String(day)] ?? [];
    if (!ranges.length) continue;
    const key = ranges.map((r) => `${to12h(r.start)}–${to12h(r.end)}`).join(", ");
    groups.set(key, [...(groups.get(key) ?? []), day]);
  }
  return [...groups.entries()]
    .map(([hours, days]) => {
      const names = days.map((d) => DAY_NAMES[d]);
      const label = names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}` : names[0];
      return `${label} · ${hours}`;
    })
    .join("  |  ");
}

/** True if `iso` is within the last `ms` milliseconds (evaluated per request on the server). */
export function isWithin(iso: string | null, ms: number): boolean {
  return !!iso && Date.now() - new Date(iso).getTime() < ms;
}
