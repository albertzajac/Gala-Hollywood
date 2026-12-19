"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Participant = { first_name: string; last_name: string; email: string; parish_name: string; age: number };
type Payment = { payment_status: "unpaid" | "paid" | "refund_cancelled"; amount_paid_cents: number; refunded_cents: number };

function plnToNumber(cents: number) { return (cents / 100).toFixed(2); }
function numberToCents(value: string) { return Math.round(Number(value.replace(",", ".")) * 100); }

export function ParticipantActions({ registrationId, participant, payment, groupMember, hasDocument }: {
  registrationId: string;
  participant: Participant;
  payment: Payment;
  groupMember: boolean;
  hasDocument: boolean;
}) {
  const router = useRouter();
  const [person, setPerson] = useState(participant);
  const [paid, setPaid] = useState(plnToNumber(payment.amount_paid_cents));
  const [refunded, setRefunded] = useState(plnToNumber(payment.refunded_cents));
  const [paymentStatus, setPaymentStatus] = useState(payment.payment_status);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [preserveDiscounts, setPreserveDiscounts] = useState<boolean | null>(null);

  async function savePerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage(""); setError("");
    try {
      const response = await fetch(`/api/admin/participants/${registrationId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(person) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Nie udało się zapisać danych.");
      setMessage("Dane uczestnika zostały zapisane."); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Nie udało się zapisać danych."); }
    finally { setPending(false); }
  }

  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage(""); setError("");
    const amountPaidCents = numberToCents(paid);
    const refundedCents = numberToCents(refunded);
    if (![amountPaidCents, refundedCents].every(Number.isSafeInteger) || amountPaidCents < 0 || refundedCents < 0) {
      setError("Wpisz prawidłowe kwoty."); setPending(false); return;
    }
    try {
      const response = await fetch(`/api/admin/participants/${registrationId}/payment`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentStatus, amountPaidCents, refundedCents }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Nie udało się zapisać płatności.");
      setMessage("Status płatności został zapisany."); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Nie udało się zapisać płatności."); }
    finally { setPending(false); }
  }

  async function downloadConsent() {
    setPending(true); setError("");
    const popup = window.open("about:blank", "_blank", "noopener,noreferrer");
    try {
      const response = await fetch(`/api/admin/participants/${registrationId}/consent`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Nie udało się pobrać zgody.");
      if (popup) popup.location.href = body.url;
      else window.location.assign(body.url);
    } catch (reason) { popup?.close(); setError(reason instanceof Error ? reason.message : "Nie udało się pobrać zgody."); }
    finally { setPending(false); }
  }

  async function cancelRegistration() {
    if (groupMember && preserveDiscounts === null) { setError("Wybierz sposób przeliczenia wcześniejszych zniżek."); return; }
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/admin/participants/${registrationId}`, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true, preserveExistingDiscounts: preserveDiscounts ?? true, note: "Usunięcie przez panel administratora" }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Nie udało się usunąć uczestnika.");
      router.replace(body.mailWarning ? "/admin/participants?mailWarning=1" : "/admin/participants"); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Nie udało się usunąć uczestnika."); setPending(false); }
  }

  return (
    <div className="participant-actions-grid">
      <form className="admin-edit-card" onSubmit={savePerson}>
        <p className="admin-kicker">DANE UCZESTNIKA</p><h2>Edycja danych</h2>
        <div className="admin-form-grid">
          <label>Imię<input maxLength={80} required value={person.first_name} onChange={(event) => setPerson({ ...person, first_name: event.target.value })} /></label>
          <label>Nazwisko<input maxLength={100} required value={person.last_name} onChange={(event) => setPerson({ ...person, last_name: event.target.value })} /></label>
          <label className="wide">E-mail<input type="email" maxLength={254} required value={person.email} onChange={(event) => setPerson({ ...person, email: event.target.value })} /></label>
          <label className="wide">Parafia<input maxLength={160} required value={person.parish_name} onChange={(event) => setPerson({ ...person, parish_name: event.target.value })} /></label>
          <label>Wiek<input type="number" min={1} max={120} required value={person.age} onChange={(event) => setPerson({ ...person, age: Number(event.target.value) })} /></label>
        </div>
        <button className="admin-primary-button" disabled={pending} type="submit">ZAPISZ DANE <span>↗</span></button>
      </form>

      <form className="admin-edit-card" onSubmit={savePayment}>
        <p className="admin-kicker">ROZLICZENIE</p><h2>Status płatności</h2>
        <div className="admin-form-grid">
          <label>Status<select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value as Payment["payment_status"])}><option value="unpaid">Nieopłacone</option><option value="paid">Opłacone</option><option value="refund_cancelled">Zwrot / anulowanie</option></select></label>
          <label>Wpłacono (PLN)<input type="number" min="0" step="0.01" value={paid} onChange={(event) => setPaid(event.target.value)} /></label>
          <label>Zwrot (PLN)<input type="number" min="0" step="0.01" value={refunded} onChange={(event) => setRefunded(event.target.value)} /></label>
        </div>
        <p className="admin-form-hint">Wpłata i zwrot pozostają oddzielne od kwoty należnej.</p>
        <button className="admin-primary-button" disabled={pending} type="submit">ZAPISZ PŁATNOŚĆ <span>↗</span></button>
      </form>

      <section className="admin-edit-card admin-danger-card">
        <p className="admin-kicker">OPERACJA ADMINISTRATORA</p><h2>Usuń zgłoszenie</h2>
        <p>Uczestnik zniknie z listy, eksportu CSV i kolejnych wysyłek do wszystkich. Miejsce się zwolni. Historia zgłoszenia pozostanie w bazie.</p>
        {hasDocument && <button className="admin-outline-button" type="button" disabled={pending} onClick={downloadConsent}>POBIERZ ZGODĘ ↗</button>}
        <button className="admin-danger-button" type="button" disabled={pending} onClick={() => { setShowDelete(true); setError(""); }}>USUŃ UCZESTNIKA</button>
      </section>

      {message && <p className="admin-notice">{message}</p>}
      {error && !showDelete && <p className="admin-notice error" role="alert">{error}</p>}
      {showDelete && <div className="admin-modal-backdrop"><section className="admin-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
        <p className="admin-kicker">POTWIERDŹ OPERACJĘ</p><h2 id="delete-title">Usunąć uczestnika?</h2>
        <p>Miejsce zostanie zwolnione. Ustal, jak potraktować zniżki pozostałych członków grupy, jeśli grupa spadnie poniżej progu.</p>
        {groupMember && <fieldset><legend>Zniżki już przyznane obecnym członkom</legend>
          <label><input type="radio" name="preserve" checked={preserveDiscounts === true} onChange={() => setPreserveDiscounts(true)} /> Zachowaj wcześniej przyznane zniżki.</label>
          <label><input type="radio" name="preserve" checked={preserveDiscounts === false} onChange={() => setPreserveDiscounts(false)} /> Cofnij zniżki, jeśli grupa spadnie poniżej progu.</label>
        </fieldset>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-dialog-actions"><button className="admin-outline-button" type="button" disabled={pending} onClick={() => setShowDelete(false)}>WRÓĆ</button><button className="admin-danger-button" type="button" disabled={pending || (groupMember && preserveDiscounts === null)} onClick={cancelRegistration}>{pending ? "USUWANIE…" : "POTWIERDŹ USUNIĘCIE"}</button></div>
      </section></div>}
    </div>
  );
}
