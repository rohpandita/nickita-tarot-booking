import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { SakuraRain } from "@/components/sakura-rain";
import { getBooking } from "@/lib/bookings";
import { formatMoney, formatSlot, isWithin } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function BookingStatusPage({ params }: PageProps<"/booking/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [booking, settings] = await Promise.all([getBooking(id), getSettings()]);
  if (!booking) notFound();

  const when = formatSlot(booking.slot_start, booking.slot_end, settings.timezone);
  // Petals fall when the booking has just been paid (not on every later visit).
  const justPaid = booking.status === "confirmed" && isWithin(booking.paid_at, 30 * 60 * 1000);

  const view = {
    confirmed: {
      icon: "🌸",
      title: "You're booked!",
      text: `A confirmation is on its way to ${booking.customer_email}. It includes a link to cancel if your plans change.`,
    },
    pending: {
      icon: "⏳",
      title: "Confirming your payment…",
      text: "This usually takes a few seconds. This page refreshes automatically.",
    },
    expired: {
      icon: "🌙",
      title: "Booking not completed",
      text: "We didn't receive payment in time, so this session was released. If money was deducted, it will be handled automatically. Contact us if you need help.",
    },
    cancelled: { icon: "🍂", title: "Booking cancelled", text: "This booking has been cancelled." },
    payment_conflict: {
      icon: "💌",
      title: "We received your payment",
      text: "Unfortunately the session was taken before your payment completed. We'll contact you shortly to sort this out.",
    },
  }[booking.status];

  return (
    <main className="mx-auto max-w-lg px-5 py-12 sm:py-20">
      {booking.status === "pending" && <AutoRefresh seconds={3} />}
      {justPaid && <SakuraRain />}
      <div className="animate-rise-in rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center shadow-2xl shadow-black/40 backdrop-blur-xl">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-rose-300/30 to-fuchsia-400/20 text-3xl ring-1 ring-rose-200/30">
          {view.icon}
        </div>
        <h1 className="mt-5 font-display text-3xl text-white sm:text-4xl">{view.title}</h1>
        <p className="mt-3 text-stone-400">{view.text}</p>

        <dl className="mt-8 space-y-3 rounded-2xl border border-white/10 bg-black/20 p-5 text-left text-sm">
          <Row label="Session" value={settings.service_name} />
          <Row label="When" value={when} />
          <Row label="Name" value={booking.customer_name} />
          <Row label="Amount" value={formatMoney(booking.amount_paise, booking.currency)} />
          <Row label="Reference" value={booking.id.slice(0, 8).toUpperCase()} mono />
        </dl>

        <Link
          href="/"
          className="mt-8 inline-flex rounded-xl border border-white/15 px-5 py-2.5 text-sm text-stone-200 transition hover:border-rose-200/40 hover:text-white"
        >
          Back to booking page
        </Link>
      </div>
    </main>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-500">{label}</dt>
      <dd className={`text-right text-stone-100 ${mono ? "font-mono tracking-wider" : ""}`}>{value}</dd>
    </div>
  );
}
