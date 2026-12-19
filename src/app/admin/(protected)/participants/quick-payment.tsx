"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function QuickPayment({ id, due, name, refunded }: {
  id: string; due: number; name: string; refunded: number;
}) {
  const router = useRouter();
  const locked = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const amount = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(due / 100);

  async function markPaid() {
    if (locked.current || refunded > 0) return;
    if (!window.confirm("Oznaczyć jako opłacone?\n" + name + " · " + amount)) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/participants/" + encodeURIComponent(id) + "/payment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmFullPayment: true, expectedDueCents: due }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się zapisać płatności.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sprawdź płatność w szczegółach.");
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  return <div className="quick-payment">
    {refunded > 0 ? <small>Sprawdź zwrot w szczegółach.</small> :
      <button type="button" className="admin-outline-button" disabled={pending} onClick={() => void markPaid()}>
        {pending ? "Zapisywanie…" : "Oznacz jako opłacone"}
      </button>}
    {error && <small role="alert">{error}</small>}
  </div>;
}
