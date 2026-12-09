import { NextResponse } from "next/server";
import { BookingError, finalizePayment } from "@/lib/bookings";
import { verifyWebhookSignature } from "@/lib/razorpay";

type WebhookEvent = {
  event: string;
  payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
};

const HANDLED = new Set(["payment.captured", "payment.authorized", "order.paid"]);

/**
 * Razorpay -> your server. Set this URL in Razorpay Dashboard -> Webhooks:
 *   https://YOUR-DOMAIN/api/webhooks/razorpay
 * Events: payment.captured, order.paid (payment.authorized optional)
 */
export async function POST(request: Request) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const event = JSON.parse(rawBody) as WebhookEvent;
  if (!HANDLED.has(event.event)) return NextResponse.json({ ok: true, ignored: event.event });

  const payment = event.payload?.payment?.entity;
  if (!payment?.id || !payment.order_id) return NextResponse.json({ ok: true, ignored: "no payment" });

  try {
    await finalizePayment(payment.order_id, payment.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof BookingError) {
      // Not retryable (e.g. payment not captured yet, or not our order): acknowledge.
      return NextResponse.json({ ok: true, note: err.message });
    }
    if (err instanceof Error && err.message.includes("BOOKING_NOT_FOUND")) {
      return NextResponse.json({ ok: true, note: "unknown order" });
    }
    console.error("[webhook]", err);
    // 500 makes Razorpay retry later.
    return NextResponse.json({ error: "Temporary failure" }, { status: 500 });
  }
}
