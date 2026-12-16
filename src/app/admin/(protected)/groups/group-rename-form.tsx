"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function GroupRenameForm({ groupId, initialName }: { groupId: string; initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().normalize("NFC").toLocaleLowerCase("pl-PL") === initialName.normalize("NFC").toLocaleLowerCase("pl-PL")) { setEditing(false); return; }
    if (!window.confirm(`Zmienić nazwę grupy „${initialName}” na „${name.trim()}”?`)) return;
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/admin/groups/${groupId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName: name }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Nie udało się zmienić nazwy grupy.");
      setEditing(false); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Nie udało się zmienić nazwy grupy."); }
    finally { setPending(false); }
  }
  if (!editing) return <button className="admin-outline-button group-rename-button" type="button" onClick={() => setEditing(true)}>ZMIEŃ NAZWĘ</button>;
  return <form className="group-rename-form" onSubmit={save}>
    <input maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} aria-label="Nowa nazwa grupy" />
    <div><button className="admin-primary-button" type="submit" disabled={pending}>{pending ? "…" : "ZAPISZ"}</button><button className="admin-outline-button" type="button" disabled={pending} onClick={() => { setName(initialName); setError(""); setEditing(false); }}>ANULUJ</button></div>
    {error && <small className="status-missing">{error}</small>}
  </form>;
}
