"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { BookingError, cancelBooking, resendConfirmation } from "@/lib/bookings";
import { adminEmails } from "@/lib/env";
import { db } from "@/lib/supabase/admin";
import { authClient } from "@/lib/supabase/server";
import type { WeeklyHours } from "@/lib/types";

export type ActionState = { ok?: string; error?: string } | null;

// ---------- auth ----------

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!adminEmails().includes(email)) return { error: "Invalid email or password." };

  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Invalid email or password." };
  redirect("/admin");
}

export async function signOut() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ---------- bookings ----------

export async function adminCancelBooking(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const notify = formData.get("notify") === "on";
  try {
    await cancelBooking(id, "admin", { notify });
  } catch (e) {
    return { error: e instanceof BookingError ? e.message : "Could not cancel." };
  }
  revalidatePath("/admin");
  return { ok: "Booking cancelled." };
}

export async function adminResendEmail(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    await resendConfirmation(String(formData.get("id") ?? ""));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not send." };
  }
  revalidatePath("/admin");
  return { ok: "Confirmation email sent." };
}

// ---------- settings ----------

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Times must be HH:MM");

const settingsSchema = z.object({
  business_name: z.string().trim().min(1).max(100),
  service_name: z.string().trim().min(1).max(100),
  service_description: z.string().trim().max(500),
  contact_email: z.email(),
  contact_phone: z.string().trim().max(30),
  address: z.string().trim().max(300),
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown timezone"),
  price_rupees: z.coerce.number().min(1, "Price must be at least 1"),
  slot_minutes: z.coerce.number().int().min(5).max(480),
  booking_window_days: z.coerce.number().int().min(1).max(365),
  min_notice_minutes: z.coerce.number().int().min(0),
  hold_minutes: z.coerce.number().int().min(5).max(60),
});

export async function saveSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: `${issue.path.join(".")}: ${issue.message}` };
  }

  const weekly: WeeklyHours = {};
  for (let day = 0; day < 7; day++) {
    weekly[day] = [];
    if (formData.get(`open_${day}`) !== "on") continue;
    const start = time.safeParse(formData.get(`start_${day}`));
    const end = time.safeParse(formData.get(`end_${day}`));
    if (!start.success || !end.success || start.data >= end.data) {
      return { error: `Opening hours for day ${day}: closing time must be after opening time.` };
    }
    weekly[day] = [{ start: start.data, end: end.data }];
  }

  const { price_rupees, ...rest } = parsed.data;
  const { error } = await db()
    .from("settings")
    .update({
      ...rest,
      price_paise: Math.round(price_rupees * 100),
      weekly_hours: weekly,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: "Settings saved." };
}

export async function addBlockedDate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const date = String(formData.get("date") ?? "");
  const reason = String(formData.get("reason") ?? "").slice(0, 200);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick a date." };
  const { error } = await db().from("blocked_dates").upsert({ date, reason });
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  return { ok: "Date blocked." };
}

export async function removeBlockedDate(formData: FormData): Promise<void> {
  await requireAdmin();
  await db().from("blocked_dates").delete().eq("date", String(formData.get("date") ?? ""));
  revalidatePath("/admin/settings");
}
