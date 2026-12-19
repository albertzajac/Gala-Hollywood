"use client";

import { useEffect, useRef, useState } from "react";
import type { defaultTemplate } from "@/lib/customization";
import styles from "./broadcast.module.css";

type Draft = typeof defaultTemplate;
type Preview = { count: number; subject: string; token: string; template: Draft };

export function Broadcast({ template, busy, setBusy }: {
  template: Draft; busy: boolean; setBusy: (busy: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (preview) dialog.current?.showModal();
  }, [preview]);

  function reset() {
    setAccepted(false);
    setPreview(null);
  }

  async function submit(action: "preview" | "send") {
    if (busy || locked.current) return;
    if (action === "send" && (!preview || !accepted || !dialog.current?.open)) return;
    locked.current = true;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/broadcast", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "preview" ? { action, template } :
          { action, template: preview?.template, confirmed: accepted, token: preview?.token }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się potwierdzić operacji.");
      if (action === "preview") {
        setAccepted(false);
        setPreview({ ...result, template });
      } else {
        setNotice(result.accepted === result.queued
          ? "Resend przyjął wszystkie wiadomości (" + result.queued + ")."
          : "Rozpoczęto wysyłkę. Resend przyjął dotąd " + (result.accepted ?? 0) + " z " + result.queued + ". Sprawdź status w Centrum wiadomości przed kolejną wysyłką.");
      }
    } catch (reason) {
      setNotice(reason instanceof Error && !(reason instanceof TypeError || reason instanceof SyntaxError)
        ? reason.message : "Brak odpowiedzi. Przed kolejną próbą sprawdź Centrum wiadomości.");
    } finally {
      if (action === "send") dialog.current?.close();
      locked.current = false;
      setBusy(false);
    }
  }

  return <section className="admin-edit-card settings-section">
    <h2>Wiadomość do wszystkich</h2>
    <p>Najpierw zapisz szablon „Kolejny mail”. Sprawdzisz liczbę odbiorców i treść przed wysyłką.</p>
    <button className="admin-outline-button" type="button" disabled={busy}
      onClick={() => void submit("preview")}>Sprawdź wysyłkę do wszystkich</button>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="broadcast-title"
      onCancel={event => { if (locked.current) event.preventDefault(); }} onClose={reset}>
      {preview && <>
        <p className="admin-kicker">POTWIERDZENIE WYSYŁKI</p>
        <h2 id="broadcast-title">Wysłać e-mail do wszystkich aktywnych uczestników?</h2>
        <p>Adresy odbiorców <strong>· {preview.count}</strong></p>
        <p>Każdy adres otrzyma jedną wiadomość. Po potwierdzeniu wysyłki nie można cofnąć.</p>
        <div className={styles.message} tabIndex={0}>
          <strong>{preview.subject}</strong>
          <p>{preview.template.heading}</p>
          <p>{preview.template.body}</p>
          <small>{preview.template.footer}</small>
        </div>
        <label className={styles.check}>
          <input type="checkbox" checked={accepted} disabled={busy} onChange={event => setAccepted(event.target.checked)} />
          Potwierdzam wysyłkę do wszystkich aktywnych uczestników.
        </label>
        <div className="admin-dialog-actions">
          <button type="button" className="admin-outline-button" disabled={busy}
            onClick={() => dialog.current?.close()}>Anuluj</button>
          <button type="button" className="admin-primary-button" disabled={busy || !accepted}
            onClick={() => void submit("send")}>{busy ? "Wysyłanie…" : "Wyślij do wszystkich"}</button>
        </div>
      </>}
    </dialog>
  </section>;
}
