"use client";

import { useActionState } from "react";
import { adminCancelBooking, adminResendEmail } from "../actions";
import type { BookingStatus } from "@/lib/types";

export function BookingActions({ id, status }: { id: string; status: BookingStatus }) {
  const [cancelState, cancelAction, cancelling] = useActionState(adminCancelBooking, null);
  const [resendState, resendAction, resending] = useActionState(adminResendEmail, null);
  const canCancel = status === "confirmed" || status === "pending" || status === "payment_conflict";

  return (
    <div className="flex min-w-44 flex-col gap-2">
      {status === "confirmed" && (
        <form action={resendAction}>
          <input type="hidden" name="id" value={id} />
          <button disabled={resending} className="text-sm underline disabled:text-stone-400">
            {resending ? "Sending…" : "Resend confirmation"}
          </button>
        </form>
      )}
      {canCancel && (
        <form
          action={cancelAction}
          onSubmit={(e) => {
            if (!confirm("Cancel this booking? No refund is issued automatically.")) e.preventDefault();
          }}
          className="space-y-1"
        >
          <input type="hidden" name="id" value={id} />
          <label className="flex items-center gap-1.5 text-xs text-stone-600">
            <input type="checkbox" name="notify" defaultChecked /> Email customer
          </label>
          <button disabled={cancelling} className="text-sm text-red-600 underline disabled:text-stone-400">
            {cancelling ? "Cancelling…" : "Cancel booking"}
          </button>
        </form>
      )}
      {(cancelState?.error || resendState?.error) && (
        <p className="text-xs text-red-600">{cancelState?.error ?? resendState?.error}</p>
      )}
      {(cancelState?.ok || resendState?.ok) && (
        <p className="text-xs text-green-700">{cancelState?.ok ?? resendState?.ok}</p>
      )}
    </div>
  );
}
