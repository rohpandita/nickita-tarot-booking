import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingError, finalizePayment } from "@/lib/bookings";
import { verifyCheckoutSignature } from "@/lib/razorpay";

const schema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

/**
 * The browser sends Razorpay's checkout response here. We check the signature
 * AND fetch the payment from Razorpay before confirming anything.
 * The webhook does the same thing, in case the customer closes the tab.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  if (!verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    return NextResponse.json({ error: "Payment signature is invalid." }, { status: 400 });
  }

  try {
    const booking = await finalizePayment(razorpay_order_id, razorpay_payment_id);
    return NextResponse.json({ bookingId: booking.id, status: booking.status });
  } catch (err) {
    if (err instanceof BookingError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Could not verify payment yet." }, { status: 500 });
  }
}
