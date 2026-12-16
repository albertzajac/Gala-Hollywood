"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function GroupAssignment({ registrationId, currentGroupName, active }: { registrationId: string; currentGroupName: string | null; active: boolean }) {
  const router = useRouter();
  const [groupName, setGroupName] = useState(currentGroupName ?? "");
  const [preserve, setPreserve] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setError("");
    const target = groupName.trim() || null;
    if (preserve === null) { setError("Wybierz, jak potraktować wcześniej przyznane zniżki."); return; }
    if ((target ?? "").normalize("NFC").toLocaleLowerCase("pl-PL") === (currentGroupName ?? "").normalize("NFC").toLocaleLowerCase("pl-PL")) {
      setMessage("Uczestnik jest już przypisany do tej grupy."); return;
    }
    const targetDescription = target ? `grupy „${target}”` : "zapisów indywidualnych";
    if (!window.confirm(`Przenieść uczestnika do ${targetDescription}? Zmiana liczebności i zniżek zostanie przeliczona w bazie.`)) return;
    setPending(true);
    try {
      const response = await fetch(`/api/admin/participants/${registrationId}/group`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupName: target, preserveExistingDiscounts: preserve }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Nie udało się zmienić grupy.");
      setMessage("Przypisanie grupowe zostało zmienione."); setPreserve(null); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Nie udało się zmienić grupy."); }
    finally { setPending(false); }
  }

  return <form className="admin-edit-card group-assignment-card" onSubmit={submit}>
    <p className="admin-kicker">PRZYNALEŻNOŚĆ DO GRUPY</p><h2>Zmień grupę</h2>
    {!active ? <p className="admin-form-hint">Nie można zmieniać grupy anulowanego zgłoszenia.</p> : <>
      <label className="field-label">Nazwa grupy<input className="form-input" maxLength={80} value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Puste pole oznacza zapis indywidualny" /></label>
      <p className="admin-form-hint">Wpisz inną istniejącą nazwę, utwórz nową grupę albo pozostaw puste pole, aby zmienić zapis na indywidualny.</p>
      <fieldset className="group-discount-choice"><legend>Wcześniej przyznane zniżki</legend>
        <label><input type="radio" name="preserve-group-discount" checked={preserve === true} onChange={() => setPreserve(true)} /> Zachowaj zniżki już przyznane członkom grupy.</label>
        <label><input type="radio" name="preserve-group-discount" checked={preserve === false} onChange={() => setPreserve(false)} /> Cofnij je, jeśli po zmianie grupa spadnie poniżej progu.</label>
      </fieldset>
      {message && <p className="admin-notice" role="status">{message}</p>}
      {error && <p className="admin-notice error" role="alert">{error}</p>}
      <button className="admin-primary-button" type="submit" disabled={pending}>{pending ? "PRZELICZANIE…" : "ZAPISZ PRZYNALEŻNOŚĆ"}<span>↗</span></button>
    </>}
  </form>;
}
