import "server-only";
import { formatInTimeZone } from "date-fns-tz";
import { db } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { findAvailableSlot } from "@/lib/availability";
import { capturePayment, fetchPayment, razorpay } from "@/lib/razorpay";
import { sendAdminNotification, sendCancellationEmail, sendConfirmationEmail } from "@/lib/email";
import type { Booking, Settings } from "@/lib/types";

export class BookingError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export async function getBooking(id: string): Promise<Booking | null> {
  const { data, error } = await db().from("bookings").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data as Booking | null;
}

type NewBooking = { name: string; email: string; phone: string; notes: string; slotStart: string };

/** Hold the slot in the database, then create the matching Razorpay order. */
export async function createBookingWithOrder(input: NewBooking) {
  const settings = await getSettings();
  const date = formatInTimeZone(input.slotStart, settings.timezone, "yyyy-MM-dd");
  const slot = await findAvailableSlot(input.slotStart, date, settings);
  if (!slot) throw new BookingError("Sorry, that time is no longer available. Please pick another.", 409);

  const { data, error } = await db().rpc("create_booking_hold", {
    p_name: input.name,
    p_email: input.email,
    p_phone: input.phone,
    p_notes: input.notes,
    p_slot_start: slot.start,
    p_slot_end: slot.end,
    p_amount_paise: settings.price_paise,
    p_currency: settings.currency,
    p_hold_minutes: settings.hold_minutes,
  });
  if (error) {
    if (error.message.includes("SLOT_TAKEN")) {
      throw new BookingError("Someone just booked that time. Please pick another.", 409);
    }
    throw new Error(error.message);
  }
  const booking = data as Booking;

  try {
    const order = await razorpay().orders.create({
      amount: booking.amount_paise,
      currency: booking.currency,
      receipt: booking.id,
      notes: { booking_id: booking.id },
    });
    const { error: updateError } = await db()
      .from("bookings")
      .update({ razorpay_order_id: order.id })
      .eq("id", booking.id);
    if (updateError) throw new Error(updateError.message);
    return { booking: { ...booking, razorpay_order_id: order.id }, order, settings };
  } catch (err) {
    // Could not start payment: release the slot right away.
    await db().from("bookings").update({ status: "expired" }).eq("id", booking.id).eq("status", "pending");
    throw err;
  }
}

/**
 * Called by BOTH the browser (after checkout) and the Razorpay webhook.
 * It asks Razorpay directly for the payment, so it never trusts the browser,
 * and it is safe to run more than once.
 */
export async function finalizePayment(orderId: string, paymentId: string): Promise<Booking> {
  let payment = await fetchPayment(paymentId);
  if (payment.order_id !== orderId) throw new BookingError("Payment does not belong to this order.", 400);

  if (payment.status === "authorized") {
    // Only needed if auto-capture is switched off in the Razorpay dashboard.
    try {
      payment = await capturePayment(payment);
    } catch {
      payment = await fetchPayment(paymentId); // another request may have captured it already
    }
  }
  if (payment.status !== "captured") {
    throw new BookingError(`Payment not completed (status: ${payment.status}).`, 402);
  }

  const { data, error } = await db().rpc("confirm_booking_payment", {
    p_order_id: orderId,
    p_payment_id: paymentId,
    p_amount_paise: payment.amount,
  });
  if (error) throw new Error(error.message);

  const result = data as { booking: Booking; newly_confirmed: boolean };
  const settings = await getSettings();

  if (result.newly_confirmed) {
    await deliverConfirmation(result.booking, settings);
    await sendAdminNotification("New booking", result.booking, settings).catch((e) =>
      console.error("[email] admin notification failed", e),
    );
  } else if (result.booking.status === "payment_conflict") {
    await sendAdminNotification("ACTION NEEDED: paid booking conflict", result.booking, settings).catch((e) =>
      console.error("[email] admin notification failed", e),
    );
  }
  return result.booking;
}

/** Sends the confirmation email exactly once, even if called concurrently. */
async function deliverConfirmation(booking: Booking, settings: Settings): Promise<void> {
  const { data: claimed } = await db()
    .from("bookings")
    .update({ confirmation_email_sent_at: new Date().toISOString() })
    .eq("id", booking.id)
    .is("confirmation_email_sent_at", null)
    .select("id");
  if (!claimed?.length) return; // someone else already sent it

  try {
    await sendConfirmationEmail(booking, settings);
  } catch (err) {
    console.error("[email] confirmation failed", err);
    await db().from("bookings").update({ confirmation_email_sent_at: null }).eq("id", booking.id);
  }
}

/** Admin: resend the confirmation email for a confirmed booking. */
export async function resendConfirmation(bookingId: string): Promise<void> {
  const booking = await getBooking(bookingId);
  if (!booking || booking.status !== "confirmed") throw new BookingError("Only confirmed bookings can be resent.");
  const settings = await getSettings();
  await sendConfirmationEmail(booking, settings);
  await db().from("bookings").update({ confirmation_email_sent_at: new Date().toISOString() }).eq("id", bookingId);
}

/** Customer closed the payment window: free the slot immediately. */
export async function releaseHold(bookingId: string, orderId: string): Promise<void> {
  await db()
    .from("bookings")
    .update({ status: "expired" })
    .eq("id", bookingId)
    .eq("razorpay_order_id", orderId)
    .eq("status", "pending");
}

/** Cancel a booking. No refund is issued. */
export async function cancelBooking(
  bookingId: string,
  by: "customer" | "admin",
  options: { notify?: boolean } = {},
): Promise<Booking> {
  const allowed = by === "admin" ? ["confirmed", "pending", "payment_conflict"] : ["confirmed"];
  let query = db()
    .from("bookings")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancelled_by: by })
    .eq("id", bookingId)
    .in("status", allowed);
  if (by === "customer") query = query.gt("slot_start", new Date().toISOString());

  const { data, error } = await query.select("*");
  if (error) throw new Error(error.message);
  const booking = (data?.[0] as Booking | undefined) ?? null;
  if (!booking) {
    throw new BookingError(
      by === "customer"
        ? "This booking can't be cancelled. It may already be cancelled or the time has passed."
        : "This booking can't be cancelled in its current state.",
    );
  }

  if (options.notify !== false && booking.razorpay_payment_id) {
    const settings = await getSettings();
    await sendCancellationEmail(booking, settings).catch((e) => console.error("[email] cancellation failed", e));
    if (by === "customer") {
      await sendAdminNotification("Booking cancelled by customer", booking, settings).catch(() => {});
    }
  }
  return booking;
}
