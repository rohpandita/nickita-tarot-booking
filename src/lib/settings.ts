import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/supabase/admin";
import type { Settings } from "@/lib/types";

export async function getSettings(): Promise<Settings> {
  await connection(); // always read fresh settings at request time, never at build time
  const { data, error } = await db().from("settings").select("*").eq("id", 1).single();
  if (error || !data) {
    throw new Error(`Could not load settings. Did you run supabase/schema.sql? (${error?.message})`);
  }
  return data as Settings;
}

export async function getBlockedDates(): Promise<{ date: string; reason: string }[]> {
  await connection();
  const { data, error } = await db().from("blocked_dates").select("date, reason").order("date");
  if (error) throw new Error(error.message);
  return data ?? [];
}
