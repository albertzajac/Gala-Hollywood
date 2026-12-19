"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RetryEmailButton({ outboxId, sendPending = false }: { outboxId: string; sendPending?: boolean }) {
  const router = useRouter();
  const [confirmUnknown, setConfirmUnknown] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function retry(confirmNotAccepted = false) {
    if (pending || (sendPending && !window.confirm("Wysłać teraz tę jedną oczekującą wiadomość?"))) return;
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/admin/messages/${outboxId}/retry`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmNotAccepted, sendPending }),
      });
      const body = await response.json();
      if (response.status === 409 && String(body.error).includes("wyniku poprzedniej próby")) {
        setConfirmUnknown(true); return;
      }
      if (!response.ok) throw new Error(body.error ?? "Nie udało się ponowić wiadomości.");
      if (sendPending && !body.accepted) setError("Brak potwierdzenia. Sprawdź aktualny status wiadomości.");
      setConfirmUnknown(false); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Nie udało się ponowić wiadomości."); }
    finally { setPending(false); }
  }

  return (
    <div className="retry-email-action">
      <button className="admin-outline-button" type="button" disabled={pending} onClick={() => retry()}>{pending ? "WYSYŁANIE…" : sendPending ? "WYŚLIJ TERAZ" : "PONÓW WYSYŁKĘ ↻"}</button>
      {error && <small className="status-missing">{error}</small>}
      {confirmUnknown && <div className="email-confirm-note" role="alert">
        <p>Wynik poprzedniej próby jest nieznany. Sprawdź tę wiadomość w panelu Resend. Jeśli Resend jej nie przyjął, ponowienie może być bezpieczne.</p>
        <button type="button" disabled={pending} onClick={() => retry(true)}>SPRAWDZIŁEM RESEND — PONÓW</button>
        <button type="button" disabled={pending} onClick={() => setConfirmUnknown(false)}>ANULUJ</button>
      </div>}
    </div>
  );
}
