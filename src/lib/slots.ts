import { addDays, addMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Settings, Slot } from "@/lib/types";

/** Today's date (YYYY-MM-DD) in the business timezone. */
export function todayInZone(timezone: string, now = new Date()): string {
  return formatInTimeZone(now, timezone, "yyyy-MM-dd");
}

/** The list of bookable dates (YYYY-MM-DD) from today, inside the booking window. */
export function bookableDates(settings: Settings, blocked: Set<string>, now = new Date()): string[] {
  const today = todayInZone(settings.timezone, now);
  const [y, m, d] = today.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  const dates: string[] = [];
  for (let i = 0; i < settings.booking_window_days; i++) {
    const date = addDays(base, i).toISOString().slice(0, 10);
    if (blocked.has(date)) continue;
    if ((settings.weekly_hours[String(weekday(date))] ?? []).length === 0) continue;
    dates.push(date);
  }
  return dates;
}

export function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isValidDateString(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Every slot the business offers on a date (before removing booked ones),
 * already filtered by minimum notice and booking window.
 */
export function generateSlots(settings: Settings, date: string, blocked: Set<string>, now = new Date()): Slot[] {
  if (!isValidDateString(date) || blocked.has(date)) return [];

  const today = todayInZone(settings.timezone, now);
  const lastDate = bookableWindowEnd(settings, now);
  if (date < today || date > lastDate) return [];

  const ranges = settings.weekly_hours[String(weekday(date))] ?? [];
  const earliest = addMinutes(now, settings.min_notice_minutes);
  const slots: Slot[] = [];

  for (const range of ranges) {
    const rangeStart = fromZonedTime(`${date}T${range.start}:00`, settings.timezone);
    const rangeEnd = fromZonedTime(`${date}T${range.end}:00`, settings.timezone);
    for (
      let start = rangeStart;
      addMinutes(start, settings.slot_minutes) <= rangeEnd;
      start = addMinutes(start, settings.slot_minutes)
    ) {
      if (start < earliest) continue;
      slots.push({ start: start.toISOString(), end: addMinutes(start, settings.slot_minutes).toISOString() });
    }
  }
  return slots;
}

function bookableWindowEnd(settings: Settings, now: Date): string {
  const [y, m, d] = todayInZone(settings.timezone, now).split("-").map(Number);
  return addDays(new Date(Date.UTC(y, m - 1, d)), settings.booking_window_days - 1).toISOString().slice(0, 10);
}

export function overlaps(a: Slot, b: { start: string; end: string }): boolean {
  return new Date(a.start) < new Date(b.end) && new Date(b.start) < new Date(a.end);
}
