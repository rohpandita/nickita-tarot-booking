import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { requireEnv, siteUrl } from "@/lib/env";

/**
 * Cancellation links look like /cancel/<bookingId>.<signature>.
 * The signature is an HMAC of the booking id with a server secret, so it
 * cannot be guessed or forged, and nothing extra has to be stored.
 */
function sign(bookingId: string): string {
  return createHmac("sha256", requireEnv("CANCEL_TOKEN_SECRET")).update(`cancel:${bookingId}`).digest("base64url");
}

export function cancelToken(bookingId: string): string {
  return `${bookingId}.${sign(bookingId)}`;
}

export function cancelUrl(bookingId: string): string {
  return `${siteUrl()}/cancel/${cancelToken(bookingId)}`;
}

/** Returns the booking id if the token is genuine, otherwise null. */
export function verifyCancelToken(token: string): string | null {
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const bookingId = token.slice(0, dot);
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) return null;
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(bookingId));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return bookingId;
}
