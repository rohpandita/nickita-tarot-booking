import { NextResponse } from "next/server";
import { z } from "zod";
import { releaseHold } from "@/lib/bookings";

const schema = z.object({ bookingId: z.uuid(), orderId: z.string().min(1).max(100) });

/** Browser calls this when the customer closes the payment window. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await releaseHold(parsed.data.bookingId, parsed.data.orderId);
  return NextResponse.json({ ok: true });
}
