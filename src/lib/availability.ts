import "server-only";
import { db } from "@/lib/supabase/admin";
import { getBlockedDates, getSettings } from "@/lib/settings";
import { generateSlots, overlaps } from "@/lib/slots";
import type { Settings, Slot } from "@/lib/types";

/** Slots on `date` that are offered AND not taken by a confirmed booking or a live hold. */
export async function getAvailableSlots(date: string, settings?: Settings): Promise<Slot[]> {
  const s = settings ?? (await getSettings());
  const blocked = new Set((await getBlockedDates()).map((b) => b.date));
  const slots = generateSlots(s, date, blocked);
  if (slots.length === 0) return [];

  const nowIso = new Date().toISOString();
  const { data, error } = await db()
    .from("bookings")
    .select("slot_start, slot_end, status, hold_expires_at")
    .in("status", ["pending", "confirmed"])
    .lt("slot_start", slots[slots.length - 1].end)
    .gt("slot_end", slots[0].start);
  if (error) throw new Error(error.message);

  const taken = (data ?? [])
    .filter((b) => b.status === "confirmed" || b.hold_expires_at > nowIso)
    .map((b) => ({ start: b.slot_start as string, end: b.slot_end as string }));

  return slots.filter((slot) => !taken.some((t) => overlaps(slot, t)));
}

/** True if `slotStart` is one of the slots currently offered and free. */
export async function findAvailableSlot(slotStart: string, date: string, settings: Settings): Promise<Slot | null> {
  const slots = await getAvailableSlots(date, settings);
  const wanted = new Date(slotStart).getTime();
  return slots.find((s) => new Date(s.start).getTime() === wanted) ?? null;
}
