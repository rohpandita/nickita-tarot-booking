"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CancelButton({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (!confirm("Cancel this booking? Your payment will not be refunded.")) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/bookings/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Could not cancel.");
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-4">
      <button
        onClick={cancel}
        disabled={busy}
        className="w-full rounded-xl bg-red-500/90 px-4 py-3 font-medium text-white transition hover:bg-red-500 disabled:bg-red-900 disabled:text-red-300"
      >
        {busy ? "Cancelling…" : "Yes, cancel my booking"}
      </button>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </div>
  );
}
