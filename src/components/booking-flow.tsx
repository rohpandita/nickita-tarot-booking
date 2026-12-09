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

const dateLabel = (date: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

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
        theme: { color: "#1c1917" },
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
      <div className="rounded-2xl bg-white p-8 text-stone-600 ring-1 ring-stone-200">
        There are no dates open for booking right now. Please check back later.
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <section className="rounded-2xl bg-white p-6 ring-1 ring-stone-200">
        <h2 className="text-lg font-semibold">1. Choose a date</h2>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {dates.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => chooseDate(d)}
              className={`shrink-0 rounded-xl px-4 py-3 text-sm ring-1 transition ${
                d === date ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-200 hover:ring-stone-400"
              }`}
            >
              {dateLabel(d)}
            </button>
          ))}
        </div>

        <h2 className="mt-8 text-lg font-semibold">2. Choose a time</h2>
        <p className="mt-1 text-xs text-stone-500">Times shown in {timezone.replace("_", " ")}</p>
        <div className="mt-4">
          {slotsError ? (
            <p className="text-sm text-red-600">{slotsError}</p>
          ) : slots === null ? (
            <p className="text-sm text-stone-500">Loading times…</p>
          ) : slots.length === 0 ? (
            <p className="text-sm text-stone-500">No times left on this date. Please try another day.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.map((s) => (
                <button
                  key={s.start}
                  type="button"
                  onClick={() => setSlot(s)}
                  className={`rounded-lg px-3 py-2 text-sm ring-1 transition ${
                    slot?.start === s.start
                      ? "bg-stone-900 text-white ring-stone-900"
                      : "bg-white ring-stone-200 hover:ring-stone-400"
                  }`}
                >
                  {timeLabel(s.start)}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 ring-1 ring-stone-200">
        <h2 className="text-lg font-semibold">3. Your details</h2>
        {slot && date ? (
          <p className="mt-2 rounded-lg bg-stone-100 px-3 py-2 text-sm">
            {dateLabel(date)} · {timeLabel(slot.start)} – {timeLabel(slot.end)}
          </p>
        ) : (
          <p className="mt-2 text-sm text-stone-500">Pick a date and time first.</p>
        )}

        <form onSubmit={pay} className="mt-4 space-y-3">
          <Field label="Full name" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
          <Field label="Email" type="email" required value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Field label="Phone (optional)" type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
          <label className="block text-sm">
            <span className="text-stone-700">Notes (optional)</span>
            <textarea
              value={form.notes}
              maxLength={500}
              rows={2}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-900"
            />
          </label>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <strong>No refunds.</strong> You can cancel your booking using the link in your confirmation email,
            but payments are not refunded.
            <label className="mt-2 flex items-start gap-2">
              <input
                type="checkbox"
                required
                checked={acceptPolicy}
                onChange={(e) => setAcceptPolicy(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I agree to the{" "}
                <Link href="/refund-policy" target="_blank" className="underline">
                  cancellation &amp; refund policy
                </Link>{" "}
                and{" "}
                <Link href="/terms" target="_blank" className="underline">
                  terms
                </Link>
                .
              </span>
            </label>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          {paymentsEnabled ? (
            <button
              type="submit"
              disabled={!slot || !acceptPolicy || busy}
              className="w-full rounded-lg bg-stone-900 px-4 py-3 font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              {busy ? "Opening payment…" : `Pay ${priceLabel} & book`}
            </button>
          ) : (
            <p className="rounded-lg bg-stone-100 p-3 text-center text-sm text-stone-600">
              Online payments are not set up yet. Please check back soon.
            </p>
          )}
          <p className="text-center text-xs text-stone-500">
            Your time is held for {holdMinutes} minutes while you pay.
          </p>
        </form>
      </section>
    </div>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="text-stone-700">{props.label}</span>
      <input
        type={props.type ?? "text"}
        required={props.required}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-900"
      />
    </label>
  );
}
