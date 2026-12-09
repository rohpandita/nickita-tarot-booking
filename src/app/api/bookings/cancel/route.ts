import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingError, cancelBooking } from "@/lib/bookings";
import { verifyCancelToken } from "@/lib/tokens";

const schema = z.object({ token: z.string().min(1).max(200) });

/** Customer cancellation via the signed link in their email. No refund. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  const bookingId = parsed.success ? verifyCancelToken(parsed.data.token) : null;
  if (!bookingId) return NextResponse.json({ error: "Invalid cancellation link." }, { status: 400 });

  try {
    await cancelBooking(bookingId, "customer");
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof BookingError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Could not cancel. Please try again." }, { status: 500 });
  }
}
