import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { requireEnv } from "@/lib/env";

let instance: Razorpay | null = null;

export function razorpay(): Razorpay {
  if (!instance) {
    instance = new Razorpay({
      key_id: requireEnv("RAZORPAY_KEY_ID"),
      key_secret: requireEnv("RAZORPAY_KEY_SECRET"),
    });
  }
  return instance;
}

function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Signature Razorpay Checkout returns to the browser after payment. */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  const expected = createHmac("sha256", requireEnv("RAZORPAY_KEY_SECRET"))
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return safeEqualHex(expected, signature);
}

/** Signature Razorpay sends with webhooks (X-Razorpay-Signature header). */
export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const expected = createHmac("sha256", requireEnv("RAZORPAY_WEBHOOK_SECRET")).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

export type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
};

export async function fetchPayment(paymentId: string): Promise<RazorpayPayment> {
  return (await razorpay().payments.fetch(paymentId)) as unknown as RazorpayPayment;
}

export async function capturePayment(payment: RazorpayPayment): Promise<RazorpayPayment> {
  return (await razorpay().payments.capture(payment.id, payment.amount, payment.currency)) as unknown as RazorpayPayment;
}
