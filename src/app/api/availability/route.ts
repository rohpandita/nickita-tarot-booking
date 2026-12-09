import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSlots } from "@/lib/availability";
import { isValidDateString } from "@/lib/slots";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? "";
  if (!isValidDateString(date)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }
  try {
    const slots = await getAvailableSlots(date);
    return NextResponse.json({ slots }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Could not load times. Please try again." }, { status: 500 });
  }
}
