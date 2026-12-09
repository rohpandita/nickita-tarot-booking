import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingError, createBookingWithOrder } from "@/lib/bookings";
import { isRazorpayConfigured } from "@/lib/env";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  email: z.email("Please enter a valid email").max(200),
  phone: z.string().trim().max(20).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  slotStart: z.iso.datetime(),
  acceptPolicy: z.literal(true, { error: "Please accept the cancellation policy" }),
});

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Online payments are not set up yet. Please check back soon." },
      { status: 503 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid details" }, { status: 400 });
  }

  try {
    const { booking, order, settings } = await createBookingWithOrder(parsed.data);
    return NextResponse.json({
      bookingId: booking.id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      businessName: settings.business_name,
      description: settings.service_name,
      holdMinutes: settings.hold_minutes,
      customer: { name: booking.customer_name, email: booking.customer_email, phone: booking.customer_phone },
    });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "Could not start the booking. Please try again." }, { status: 500 });
  }
}
