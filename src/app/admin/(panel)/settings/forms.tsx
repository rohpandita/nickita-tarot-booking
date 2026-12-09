"use client";

import { useActionState } from "react";
import { addBlockedDate, saveSettings } from "../../actions";
import type { Settings } from "@/lib/types";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const input = "mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-900";

function Text({ label, name, defaultValue, type = "text", hint }: { label: string; name: string; defaultValue: string | number; type?: string; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="text-stone-700">{label}</span>
      <input name={name} type={type} defaultValue={defaultValue} step={type === "number" ? "any" : undefined} className={input} />
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

export function SettingsForm({ settings: s }: { settings: Settings }) {
  const [state, action, pending] = useActionState(saveSettings, null);

  return (
    <form action={action} className="space-y-6">
      <section className="grid gap-4 rounded-xl bg-white p-6 ring-1 ring-stone-200 sm:grid-cols-2">
        <h2 className="text-lg font-semibold sm:col-span-2">Business</h2>
        <Text label="Business name" name="business_name" defaultValue={s.business_name} />
        <Text label="Service name" name="service_name" defaultValue={s.service_name} />
        <label className="block text-sm sm:col-span-2">
          <span className="text-stone-700">Service description</span>
          <textarea name="service_description" defaultValue={s.service_description} rows={2} className={input} />
        </label>
        <Text label="Contact email" name="contact_email" type="email" defaultValue={s.contact_email} />
        <Text label="Contact phone" name="contact_phone" defaultValue={s.contact_phone} />
        <div className="sm:col-span-2">
          <Text label="Business address" name="address" defaultValue={s.address} hint="Razorpay requires a contact address on your website." />
        </div>
      </section>

      <section className="grid gap-4 rounded-xl bg-white p-6 ring-1 ring-stone-200 sm:grid-cols-3">
        <h2 className="text-lg font-semibold sm:col-span-3">Booking rules</h2>
        <Text label="Price (₹)" name="price_rupees" type="number" defaultValue={s.price_paise / 100} />
        <Text label="Slot length (minutes)" name="slot_minutes" type="number" defaultValue={s.slot_minutes} />
        <Text label="Timezone" name="timezone" defaultValue={s.timezone} hint="e.g. Asia/Kolkata" />
        <Text label="Book up to (days ahead)" name="booking_window_days" type="number" defaultValue={s.booking_window_days} />
        <Text label="Minimum notice (minutes)" name="min_notice_minutes" type="number" defaultValue={s.min_notice_minutes} />
        <Text label="Payment hold (minutes)" name="hold_minutes" type="number" defaultValue={s.hold_minutes} hint="Unpaid slots are released after this. 5–60." />
      </section>

      <section className="rounded-xl bg-white p-6 ring-1 ring-stone-200">
        <h2 className="text-lg font-semibold">Opening hours</h2>
        <div className="mt-4 space-y-2">
          {DAYS.map((day, i) => {
            const range = s.weekly_hours[String(i)]?.[0];
            return (
              <div key={day} className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex w-32 items-center gap-2">
                  <input type="checkbox" name={`open_${i}`} defaultChecked={!!range} /> {day}
                </label>
                <input type="time" name={`start_${i}`} defaultValue={range?.start ?? "09:00"} className="rounded-lg border border-stone-300 px-2 py-1" />
                <span className="text-stone-400">to</span>
                <input type="time" name={`end_${i}`} defaultValue={range?.end ?? "17:00"} className="rounded-lg border border-stone-300 px-2 py-1" />
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex items-center gap-4">
        <button disabled={pending} className="rounded-lg bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700 disabled:bg-stone-400">
          {pending ? "Saving…" : "Save settings"}
        </button>
        {state?.ok && <p className="text-sm text-green-700">{state.ok}</p>}
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      </div>
    </form>
  );
}

export function BlockDateForm() {
  const [state, action, pending] = useActionState(addBlockedDate, null);
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-2">
      <label className="text-sm">
        <span className="text-stone-700">Date</span>
        <input type="date" name="date" required className="mt-1 block rounded-lg border border-stone-300 px-3 py-2" />
      </label>
      <label className="flex-1 text-sm">
        <span className="text-stone-700">Reason (optional)</span>
        <input name="reason" className="mt-1 block w-full rounded-lg border border-stone-300 px-3 py-2" />
      </label>
      <button disabled={pending} className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:bg-stone-400">Block date</button>
      {state?.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
