import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { formatDateTime, formatMoney, formatSlot } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { db } from "@/lib/supabase/admin";
import type { Booking, BookingStatus } from "@/lib/types";
import { BookingActions } from "./booking-actions";

const STATUSES: (BookingStatus | "all")[] = ["all", "confirmed", "pending", "cancelled", "expired", "payment_conflict"];
const WHEN = ["upcoming", "past", "all"] as const;

const badge: Record<BookingStatus, string> = {
  confirmed: "bg-green-100 text-green-800",
  pending: "bg-amber-100 text-amber-800",
  cancelled: "bg-stone-200 text-stone-700",
  expired: "bg-stone-100 text-stone-500",
  payment_conflict: "bg-red-100 text-red-800",
};

export default async function AdminBookingsPage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (typeof sp.status === "string" && STATUSES.includes(sp.status as BookingStatus) ? sp.status : "confirmed") as BookingStatus | "all";
  const when = (typeof sp.when === "string" && (WHEN as readonly string[]).includes(sp.when) ? sp.when : "upcoming") as (typeof WHEN)[number];
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const settings = await getSettings();
  const now = new Date().toISOString();

  let query = db().from("bookings").select("*").limit(500);
  if (status !== "all") query = query.eq("status", status);
  if (when === "upcoming") query = query.gte("slot_end", now).order("slot_start", { ascending: true });
  else if (when === "past") query = query.lt("slot_end", now).order("slot_start", { ascending: false });
  else query = query.order("slot_start", { ascending: false });
  if (q) {
    const safe = q.replace(/[%,()]/g, "");
    query = query.or(`customer_email.ilike.%${safe}%,customer_name.ilike.%${safe}%,customer_phone.ilike.%${safe}%`);
  }
  const { data, error } = await query;
  const bookings = (data ?? []) as Booking[];

  const { count: conflicts } = await db()
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("status", "payment_conflict");

  const href = (p: Record<string, string>) => {
    const params = new URLSearchParams({ status, when, ...(q ? { q } : {}), ...p });
    return `/admin?${params}`;
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold">Bookings</h1>

      {!!conflicts && (
        <Link href={href({ status: "payment_conflict", when: "all" })}
          className="mt-4 block rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          ⚠ {conflicts} paid booking{conflicts > 1 ? "s" : ""} need attention (paid, but the slot was unavailable).
          Contact the customer and refund or reschedule from the Razorpay dashboard.
        </Link>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {STATUSES.map((s) => (
          <Link key={s} href={href({ status: s })}
            className={`rounded-full px-3 py-1 text-sm ring-1 ${s === status ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-200"}`}>
            {s.replace("_", " ")}
          </Link>
        ))}
        <span className="mx-2 h-5 w-px bg-stone-300" />
        {WHEN.map((w) => (
          <Link key={w} href={href({ when: w })}
            className={`rounded-full px-3 py-1 text-sm ring-1 ${w === when ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-200"}`}>
            {w}
          </Link>
        ))}
        <form className="ml-auto flex gap-2" action="/admin">
          <input type="hidden" name="status" value={status} />
          <input type="hidden" name="when" value={when} />
          <input name="q" defaultValue={q} placeholder="Search name, email, phone"
            className="w-56 rounded-lg border border-stone-300 px-3 py-1.5 text-sm" />
          <button className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm text-white">Search</button>
        </form>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error.message}</p>}

      <div className="mt-6 overflow-x-auto rounded-xl bg-white ring-1 ring-stone-200">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-stone-500">No bookings found.</td></tr>
            )}
            {bookings.map((b) => (
              <tr key={b.id} className="border-b border-stone-100 align-top last:border-0">
                <td className="px-4 py-3">
                  <div className="font-medium">{formatSlot(b.slot_start, b.slot_end, settings.timezone)}</div>
                  <div className="font-mono text-xs text-stone-400">{b.id.slice(0, 8).toUpperCase()}</div>
                </td>
                <td className="px-4 py-3">
                  <div>{b.customer_name}</div>
                  <a className="text-stone-500 underline" href={`mailto:${b.customer_email}`}>{b.customer_email}</a>
                  {b.customer_phone && <div className="text-stone-500">{b.customer_phone}</div>}
                  {b.notes && <div className="mt-1 max-w-xs text-xs text-stone-500">“{b.notes}”</div>}
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge[b.status]}`}>{b.status.replace("_", " ")}</span>
                  {b.cancelled_at && (
                    <div className="mt-1 text-xs text-stone-500">by {b.cancelled_by} · {formatDateTime(b.cancelled_at, settings.timezone)}</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div>{formatMoney(b.amount_paise, b.currency)}</div>
                  {b.razorpay_payment_id && <div className="font-mono text-xs text-stone-500">{b.razorpay_payment_id}</div>}
                  {b.paid_at && <div className="text-xs text-stone-500">{formatDateTime(b.paid_at, settings.timezone)}</div>}
                </td>
                <td className="px-4 py-3">
                  <BookingActions id={b.id} status={b.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
