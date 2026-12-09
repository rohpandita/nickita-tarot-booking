import { requireAdmin } from "@/lib/admin-auth";
import { getBlockedDates, getSettings } from "@/lib/settings";
import { removeBlockedDate } from "../../actions";
import { BlockDateForm, SettingsForm } from "./forms";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [settings, blocked] = await Promise.all([getSettings(), getBlockedDates()]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-stone-500">
          These details appear on your booking page and on the Contact, Terms and Refund policy pages.
        </p>
      </div>

      <SettingsForm settings={settings} />

      <section className="rounded-xl bg-white p-6 ring-1 ring-stone-200">
        <h2 className="text-lg font-semibold">Blocked dates</h2>
        <p className="mt-1 text-sm text-stone-500">No bookings can be made on these dates (holidays, leave, etc.).</p>
        <BlockDateForm />
        <ul className="mt-4 divide-y divide-stone-100 text-sm">
          {blocked.filter((b) => b.date >= today).length === 0 && <li className="py-2 text-stone-500">No upcoming blocked dates.</li>}
          {blocked
            .filter((b) => b.date >= today)
            .map((b) => (
              <li key={b.date} className="flex items-center justify-between py-2">
                <span>
                  <span className="font-medium">{b.date}</span>
                  {b.reason && <span className="text-stone-500"> · {b.reason}</span>}
                </span>
                <form action={removeBlockedDate}>
                  <input type="hidden" name="date" value={b.date} />
                  <button className="text-red-600 underline">Remove</button>
                </form>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
