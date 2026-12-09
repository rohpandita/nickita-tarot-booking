"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Slot } from "@/lib/types";

type Props = {
  dates: string[];
  timezone: string;
  priceLabel: string;
  holdMinutes: number;
  paymentsEnabled: boolean;
};

type OrderResponse = {
  bookingId: string;
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  businessName: string;
  description: string;
  holdMinutes: number;
  customer: { name: string; email: string; phone: string };
};

type RazorpaySuccess = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };

type RazorpayInstance = {
  open: () => void;
  on: (event: "payment.failed", cb: (resp: { error?: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function dateParts(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "UTC" }).format(d);
  return { weekday: f({ weekday: "short" }), day: f({ day: "numeric" }), month: f({ month: "short" }) };
}

function loadCheckoutScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the payment window. Check your connection."));
    document.body.appendChild(script);
  });
}

export function BookingFlow({ dates, timezone, priceLabel, holdMinutes, paymentsEnabled }: Props) {
  const router = useRouter();
  const [date, setDate] = useState<string | null>(dates[0] ?? null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", notes: "" });
  const [acceptPolicy, setAcceptPolicy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const timeLabel = (iso: string) =>
    new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date(iso));

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    fetch(`/api/availability?date=${date}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Could not load times.");
        return body.slots as Slot[];
      })
      .then((s) => {
        if (!cancelled) {
          setSlots(s);
          setSlotsError(null);
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setSlotsError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [date, reloadKey]);

  function chooseDate(d: string) {
    setDate(d);
    setSlots(null);
    setSlot(null);
    setError(null);
  }

  function refreshSlots() {
    setSlots(null);
    setSlot(null);
    setReloadKey((k) => k + 1);
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, slotStart: slot.start, acceptPolicy }),
      });
      const order = (await res.json()) as OrderResponse & { error?: string };
      if (!res.ok) {
        if (res.status === 409) refreshSlots();
        throw new Error(order.error ?? "Could not start the booking.");
      }

      await loadCheckoutScript();
      if (!window.Razorpay) throw new Error("Payment window failed to load.");

      const rzp = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: order.businessName,
        description: order.description,
        prefill: { name: order.customer.name, email: order.customer.email, contact: order.customer.phone },
        notes: { booking_id: order.bookingId },
        timeout: order.holdMinutes * 60, // closes the window when the slot hold ends
        theme: { color: "#f472b6" },
        handler: async (resp: RazorpaySuccess) => {
          // Payment done in the popup. The server verifies it with Razorpay.
          await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(resp),
          }).catch(() => null);
          router.push(`/booking/${order.bookingId}`);
        },
        modal: {
          ondismiss: async () => {
            await fetch("/api/bookings/release", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ bookingId: order.bookingId, orderId: order.orderId }),
            }).catch(() => null);
            setBusy(false);
            setError("Payment was not completed, so the time was released. You can try again.");
            refreshSlots();
          },
        },
      });
      rzp.on("payment.failed", (resp) => {
        setError(resp.error?.description ?? "Payment failed. You can retry in the payment window.");
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  if (dates.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/[0.04] p-10 text-center text-stone-400 backdrop-blur-xl">
        There are no sessions open for booking right now. Please check back soon.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className={card}>
        <Step n={1} title="Choose a date" />
        <div className="mt-5 flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
          {dates.map((d) => {
            const p = dateParts(d);
            const active = d === date;
            return (
              <button
                key={d}
                type="button"
                onClick={() => chooseDate(d)}
                className={`group flex w-20 shrink-0 flex-col items-center rounded-2xl border px-3 py-3 transition duration-200 ${
                  active
                    ? "border-rose-300/60 bg-gradient-to-b from-rose-300/25 to-fuchsia-400/10 shadow-[0_0_30px_-8px_rgba(253,164,175,0.6)]"
                    : "border-white/10 bg-white/[0.03] hover:-translate-y-0.5 hover:border-white/25"
                }`}
              >
                <span className={`text-[11px] uppercase tracking-widest ${active ? "text-rose-200" : "text-stone-500"}`}>{p.weekday}</span>
                <span className="mt-1 font-display text-2xl text-white">{p.day}</span>
                <span className="text-xs text-stone-400">{p.month}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex items-baseline justify-between">
          <Step n={2} title="Choose a time" />
          <span className="text-xs text-stone-500">{timezone.replace("_", " ")} time</span>
        </div>
        <div className="mt-5 min-h-24">
          {slotsError ? (
            <p className="text-sm text-red-300">{slotsError}</p>
          ) : slots === null ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-white/[0.05]" />
              ))}
            </div>
          ) : slots.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-stone-400">
              All sessions on this date are taken. Try another day.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {slots.map((s) => {
                const active = slot?.start === s.start;
                return (
                  <button
                    key={s.start}
                    type="button"
                    onClick={() => setSlot(s)}
                    className={`rounded-xl border px-4 py-3 text-left transition duration-200 ${
                      active
                        ? "border-rose-300/70 bg-rose-300 text-[#1a0f1a] shadow-[0_0_30px_-6px_rgba(253,164,175,0.8)]"
                        : "border-white/10 bg-white/[0.03] text-stone-100 hover:border-rose-200/40 hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="block text-base font-semibold">{timeLabel(s.start)}</span>
                    <span className={`block text-xs ${active ? "text-[#1a0f1a]/70" : "text-stone-500"}`}>until {timeLabel(s.end)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className={card}>
        <Step n={3} title="Your details" />
        {slot && date ? (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-rose-200/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">
            <span className="text-lg">✿</span>
            <span>
              {dateParts(date).weekday}, {dateParts(date).day} {dateParts(date).month} · {timeLabel(slot.start)} – {timeLabel(slot.end)}
            </span>
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-white/10 px-4 py-3 text-sm text-stone-500">
            Pick a date and time first.
          </p>
        )}

        <form onSubmit={pay} className="mt-5 space-y-4">
          <Field label="Full name" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} autoComplete="name" />
          <Field label="Email" type="email" required value={form.email} onChange={(v) => setForm({ ...form, email: v })} autoComplete="email" />
          <Field label="Phone (optional)" type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} autoComplete="tel" />
          <label className="block text-sm">
            <span className="text-stone-400">Notes (optional)</span>
            <textarea
              value={form.notes}
              maxLength={500}
              rows={2}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputClass}
            />
          </label>

          <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.07] p-4 text-sm text-amber-100/90">
            <p>
              <strong className="text-amber-200">No refunds.</strong> You can cancel using the link in your confirmation
              email, but payments are not refunded.
            </p>
            <label className="mt-3 flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                required
                checked={acceptPolicy}
                onChange={(e) => setAcceptPolicy(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-rose-300"
              />
              <span>
                I agree to the{" "}
                <Link href="/refund-policy" target="_blank" className="underline decoration-amber-200/40 underline-offset-2 hover:text-white">
                  cancellation &amp; refund policy
                </Link>{" "}
                and{" "}
                <Link href="/terms" target="_blank" className="underline decoration-amber-200/40 underline-offset-2 hover:text-white">
                  terms
                </Link>
                .
              </span>
            </label>
          </div>

          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

          {paymentsEnabled ? (
            <button
              type="submit"
              disabled={!slot || !acceptPolicy || busy}
              className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-rose-300 via-pink-300 to-fuchsia-300 px-4 py-3.5 font-semibold text-[#1a0f1a] shadow-[0_10px_40px_-10px_rgba(244,114,182,0.7)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-stone-700 disabled:via-stone-700 disabled:to-stone-700 disabled:text-stone-400 disabled:shadow-none"
            >
              {busy ? "Opening payment…" : `Pay ${priceLabel} & book`}
            </button>
          ) : (
            <p className="rounded-xl bg-white/5 p-3 text-center text-sm text-stone-400">
              Online payments are not set up yet. Please check back soon.
            </p>
          )}
          <p className="text-center text-xs text-stone-500">
            🔒 Secure payment by Razorpay · your time is held for {holdMinutes} minutes
          </p>
        </form>
      </section>
    </div>
  );
}

const card = "min-w-0 rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-7";
const inputClass =
  "mt-1.5 w-full rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-stone-100 outline-none transition placeholder:text-stone-600 focus:border-rose-300/60 focus:ring-4 focus:ring-rose-300/10";

function Step({ n, title }: { n: number; title: string }) {
  return (
    <h2 className="flex items-center gap-3 text-lg font-semibold text-white">
      <span className="grid h-7 w-7 place-items-center rounded-full border border-rose-200/30 bg-rose-300/10 text-sm text-rose-200">{n}</span>
      {title}
    </h2>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="text-stone-400">{props.label}</span>
      <input
        type={props.type ?? "text"}
        required={props.required}
        value={props.value}
        autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value)}
        className={inputClass}
      />
    </label>
  );
}
