import Link from "next/link";
import { CancelButton } from "@/components/cancel-button";
import { getBooking } from "@/lib/bookings";
import { formatMoney, formatSlot } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { verifyCancelToken } from "@/lib/tokens";

export default async function CancelPage({ params }: PageProps<"/cancel/[token]">) {
  const { token } = await params;
  const raw = decodeURIComponent(token);
  const bookingId = verifyCancelToken(raw);
  const booking = bookingId ? await getBooking(bookingId) : null;

  if (!booking) {
    return (
      <Shell title="Link not valid">
        <p className="text-stone-400">This cancellation link is invalid. Please use the link from your confirmation email.</p>
      </Shell>
    );
  }

  const settings = await getSettings();
  const when = formatSlot(booking.slot_start, booking.slot_end, settings.timezone);
  const canCancel = booking.status === "confirmed" && new Date(booking.slot_start) > new Date();

  return (
    <Shell title={booking.status === "cancelled" ? "Booking cancelled" : "Cancel your booking"}>
      <dl className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-5 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-stone-500">When</dt><dd className="text-right">{when}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-stone-500">Name</dt><dd>{booking.customer_name}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-stone-500">Paid</dt><dd>{formatMoney(booking.amount_paise, booking.currency)}</dd></div>
      </dl>
      {canCancel ? (
        <>
          <p className="mt-6 rounded-xl border border-amber-300/20 bg-amber-300/[0.07] p-4 text-sm text-amber-100/90">
            <strong className="text-amber-200">Cancellations are not refunded.</strong> If you cancel, you will not get your payment back.
          </p>
          <CancelButton token={raw} />
        </>
      ) : booking.status === "cancelled" ? (
        <p className="mt-6 text-sm text-stone-400">This booking has been cancelled. We hope to see you another evening.</p>
      ) : (
        <p className="mt-6 text-sm text-stone-400">This booking can no longer be cancelled online.</p>
      )}
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-lg px-5 py-12 sm:py-20">
      <div className="animate-rise-in rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl shadow-black/40 backdrop-blur-xl">
        <h1 className="mb-6 font-display text-3xl text-white">{title}</h1>
        {children}
        <Link href="/" className="mt-8 inline-block text-sm text-stone-400 underline underline-offset-4 hover:text-white">
          Back to booking page
        </Link>
      </div>
    </main>
  );
}
