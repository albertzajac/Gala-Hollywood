"use client";

import { createClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";

type Statement = { id: string; text: string; required: boolean };
export type EventSettingsFormValue = {
  event_name: string; subtitle: string | null; description: string | null; starts_at: string | null;
  venue_name: string | null; venue_address: string | null; contact_email: string | null; announcement: string | null;
  registration_rules_text: string | null; terms_text: string | null; privacy_text: string | null; guardian_consent_text: string | null;
  required_statements: Statement[]; individual_price_cents: number | null; group_enabled: boolean; group_size_limit: number;
  discount_threshold: number; discount_amount_cents: number; registrations_open: boolean; minor_document_required: boolean;
  max_document_size_bytes: number; allowed_document_mime_types: string[]; hero_image_path: string | null; additional_image_paths: string[];
};

type FormSettings = Omit<EventSettingsFormValue, "starts_at" | "individual_price_cents" | "discount_amount_cents" | "max_document_size_bytes"> & {
  starts_at: string; individual_price_pln: string; discount_amount_pln: string; max_document_size_mb: string; statement_lines: string;
};

const MIME_TYPES = [
  ["application/pdf", "PDF"], ["image/jpeg", "JPG"], ["image/png", "PNG"],
] as const;

function dateTimeLocal(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function asPln(cents: number | null) { return cents === null ? "" : (cents / 100).toFixed(2); }
function cents(value: string) {
  if (!value.trim()) return null;
  const amount = Number(value.replace(",", "."));
  return Number.isFinite(amount) ? Math.round(amount * 100) : Number.NaN;
}

function imageUrl(path: string | null) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !path) return "/gala-default.svg";
  return `${base.replace(/\/$/u, "")}/storage/v1/object/public/event-assets/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function SettingsForm({ initial }: { initial: EventSettingsFormValue }) {
  const router = useRouter();
  const [form, setForm] = useState<FormSettings>(() => ({
    ...initial,
    starts_at: dateTimeLocal(initial.starts_at),
    individual_price_pln: asPln(initial.individual_price_cents),
    discount_amount_pln: asPln(initial.discount_amount_cents),
    max_document_size_mb: (initial.max_document_size_bytes / 1048576).toFixed(0),
    statement_lines: (initial.required_statements ?? []).map((statement) => statement.text).join("\n"),
  }));
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const previewUrl = useMemo(() => imageUrl(form.hero_image_path), [form.hero_image_path]);

  function set<K extends keyof FormSettings>(key: K, value: FormSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setMessage("");
    setError("");
  }

  async function uploadArtwork(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) || file.size > 20 * 1024 * 1024) {
      setError("Wybierz obraz JPG, PNG lub WebP o wielkości do 20 MB.");
      return;
    }
    setUploading(true); setError(""); setMessage("");
    try {
      const ticketResponse = await fetch("/api/admin/assets/upload-ticket", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, sizeBytes: file.size }),
      });
      const ticket = await ticketResponse.json();
      if (!ticketResponse.ok) throw new Error(ticket.error ?? "Nie udało się przygotować przesyłania grafiki.");
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!supabaseUrl || !publicKey) throw new Error("Nie udało się połączyć z biblioteką grafik.");
      const client = createClient(supabaseUrl, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error: uploadError } = await client.storage.from("event-assets").uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("Przesyłanie grafiki nie powiodło się. Spróbuj ponownie.");
      set("hero_image_path", ticket.path);
      setMessage("Grafika została przesłana. Zapisz ustawienia, aby pokazać ją na stronie.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Nie udało się przesłać grafiki.");
    } finally { setUploading(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage(""); setError("");
    const individualPriceCents = cents(form.individual_price_pln);
    const discountAmountCents = cents(form.discount_amount_pln);
    const maxDocumentSizeBytes = Math.round(Number(form.max_document_size_mb) * 1048576);
    if ((individualPriceCents !== null && !Number.isSafeInteger(individualPriceCents)) || !Number.isSafeInteger(discountAmountCents) || !Number.isSafeInteger(maxDocumentSizeBytes)) {
      setError("Sprawdź kwotę i maksymalny rozmiar pliku."); setPending(false); return;
    }
    if (!form.allowed_document_mime_types.length) {
      setError("Zaznacz co najmniej jeden format dokumentu."); setPending(false); return;
    }

    const currentImportant = [initial.registrations_open, initial.group_size_limit, initial.discount_threshold, initial.discount_amount_cents, initial.group_enabled];
    const nextImportant = [form.registrations_open, form.group_size_limit, form.discount_threshold, discountAmountCents, form.group_enabled];
    const changesAffectRegistrations = currentImportant.some((value, index) => value !== nextImportant[index]);
    if (changesAffectRegistrations && !window.confirm("Ta zmiana wpływa na zapisy lub zasady zniżek. Zmiana progu i kwoty dotyczy nowych okresów zniżkowych; istniejące uprawnienia będą przeliczone transakcyjnie. Kontynuować?")) {
      setPending(false); return;
    }

    const lines = form.statement_lines.split("\n").map((line) => line.trim()).filter(Boolean);
    const statements = lines.map((text, index) => ({ id: initial.required_statements?.[index]?.id ?? `statement-${index + 1}`, text, required: true }));
    const payload: EventSettingsFormValue = {
      event_name: form.event_name,
      subtitle: form.subtitle,
      description: form.description,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
      venue_name: form.venue_name,
      venue_address: form.venue_address,
      contact_email: form.contact_email,
      announcement: form.announcement,
      registration_rules_text: form.registration_rules_text,
      terms_text: form.terms_text,
      privacy_text: form.privacy_text,
      guardian_consent_text: form.guardian_consent_text,
      required_statements: statements,
      individual_price_cents: individualPriceCents,
      group_enabled: form.group_enabled,
      group_size_limit: Number(form.group_size_limit),
      discount_threshold: Number(form.discount_threshold),
      discount_amount_cents: discountAmountCents as number,
      registrations_open: form.registrations_open,
      minor_document_required: form.minor_document_required,
      max_document_size_bytes: maxDocumentSizeBytes,
      allowed_document_mime_types: form.allowed_document_mime_types,
      hero_image_path: form.hero_image_path,
      additional_image_paths: form.additional_image_paths,
    };

    try {
      const response = await fetch("/api/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Nie udało się zapisać ustawień.");
      setMessage("Ustawienia zostały zapisane.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Nie udało się zapisać ustawień.");
    } finally { setPending(false); }
  }

  return (
    <form className="settings-form" onSubmit={save}>
      <section className="admin-edit-card settings-section">
        <p className="admin-kicker">INFORMACJE O WYDARZENIU</p><h2>Wieczór i miejsce</h2>
        <div className="settings-grid">
          <label>Nazwa wydarzenia<input required maxLength={120} value={form.event_name} onChange={(event) => set("event_name", event.target.value)} /></label>
          <label>Podtytuł<input maxLength={240} value={form.subtitle ?? ""} onChange={(event) => set("subtitle", event.target.value || null)} /></label>
          <label>Data i godzina<input type="datetime-local" value={form.starts_at} onChange={(event) => set("starts_at", event.target.value)} /></label>
          <label>Nazwa miejsca<input maxLength={180} value={form.venue_name ?? ""} onChange={(event) => set("venue_name", event.target.value || null)} /></label>
          <label>Adres miejsca<input maxLength={300} value={form.venue_address ?? ""} onChange={(event) => set("venue_address", event.target.value || null)} /></label>
          <label>Adres kontaktowy<input type="email" maxLength={254} value={form.contact_email ?? ""} onChange={(event) => set("contact_email", event.target.value || null)} /></label>
          <label className="wide">Opis wydarzenia<textarea rows={5} maxLength={5000} value={form.description ?? ""} onChange={(event) => set("description", event.target.value || null)} /></label>
          <label className="wide">Komunikat na stronie<textarea rows={3} maxLength={2000} value={form.announcement ?? ""} onChange={(event) => set("announcement", event.target.value || null)} /></label>
          <div className="wide"><span className="settings-label">Grafika główna</span><div className="settings-artwork-row">
            <label className="admin-outline-button artwork-picker">{uploading ? "PRZESYŁANIE…" : "WYBIERZ GRAFIKĘ"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadArtwork} disabled={uploading} /></label>
            <div className="settings-artwork-preview" style={{ backgroundImage: `url("${previewUrl}")` }} aria-label="Podgląd grafiki głównej" role="img" />
            <span>{form.hero_image_path ? "Własna grafika" : "Domyślna grafika Gala Hollywood"}</span>
            {form.hero_image_path && <button type="button" className="admin-outline-button" onClick={() => set("hero_image_path", null)}>PRZYWRÓĆ DOMYŚLNĄ</button>}
          </div><p className="admin-form-hint">JPG, PNG lub WebP · maksymalnie 20 MB. Grafika jest publiczna; nie przesyłaj dokumentów uczestników.</p></div>
          <label className="wide">Dodatkowe grafiki — ścieżka w każdej linii<textarea rows={3} value={(form.additional_image_paths ?? []).join("\n")} onChange={(event) => set("additional_image_paths", event.target.value.split("\n").map((path) => path.trim()).filter(Boolean))} /></label>
        </div>
      </section>

      <section className="admin-edit-card settings-section">
        <p className="admin-kicker">ZAPISY I CENNIK</p><h2>Zasady rezerwacji</h2>
        <div className="settings-grid settings-grid-three">
          <label>Cena indywidualna (PLN)<input type="number" min="0" step="0.01" value={form.individual_price_pln} onChange={(event) => set("individual_price_pln", event.target.value)} /></label>
          <label>Próg zniżki (osoby)<input type="number" min="2" max={form.group_size_limit} value={form.discount_threshold} onChange={(event) => set("discount_threshold", Number(event.target.value))} /></label>
          <label>Kwota zniżki (PLN)<input type="number" min="0" step="0.01" value={form.discount_amount_pln} onChange={(event) => set("discount_amount_pln", event.target.value)} /></label>
          <label>Limit osób w grupie<input type="number" min="2" max="1000" value={form.group_size_limit} onChange={(event) => set("group_size_limit", Number(event.target.value))} /></label>
          <label className="wide">Zasady zapisów<textarea rows={4} maxLength={5000} value={form.registration_rules_text ?? ""} onChange={(event) => set("registration_rules_text", event.target.value || null)} /></label>
          <label className="settings-check"><input type="checkbox" checked={form.group_enabled} onChange={(event) => set("group_enabled", event.target.checked)} /> Włącz zapisy grupowe</label>
          <label className="settings-check"><input type="checkbox" checked={form.registrations_open} onChange={(event) => set("registrations_open", event.target.checked)} /> Otwórz rejestrację</label>
        </div>
        <p className="admin-form-hint">Kwota bazowa istniejących zgłoszeń pozostaje bez zmian. Zmiana progu lub zniżki dotyczy nowych zdarzeń grupowych; aktualnie aktywne okresy zachowują zapisane warunki.</p>
      </section>

      <section className="admin-edit-card settings-section">
        <p className="admin-kicker">ZGODY I DOKUMENTY</p><h2>Treści formularza</h2>
        <div className="settings-grid">
          <label className="wide">Regulamin<textarea rows={6} maxLength={15000} value={form.terms_text ?? ""} onChange={(event) => set("terms_text", event.target.value || null)} /></label>
          <label className="wide">Informacja o prywatności<textarea rows={6} maxLength={15000} value={form.privacy_text ?? ""} onChange={(event) => set("privacy_text", event.target.value || null)} /></label>
          <label className="wide">Tekst zgody opiekuna<textarea rows={4} maxLength={5000} value={form.guardian_consent_text ?? ""} onChange={(event) => set("guardian_consent_text", event.target.value || null)} /></label>
          <label className="wide">Dodatkowe wymagane oświadczenia — jedno w każdej linii<textarea rows={4} value={form.statement_lines} onChange={(event) => set("statement_lines", event.target.value)} /></label>
          <label>Maksymalny rozmiar dokumentu (MB)<input type="number" min="1" max="50" value={form.max_document_size_mb} onChange={(event) => set("max_document_size_mb", event.target.value)} /></label>
          <fieldset className="settings-mime"><legend>Dozwolone formaty dokumentu</legend>{MIME_TYPES.map(([mime, label]) => <label key={mime}><input type="checkbox" checked={form.allowed_document_mime_types.includes(mime)} onChange={(event) => set("allowed_document_mime_types", event.target.checked ? [...form.allowed_document_mime_types, mime] : form.allowed_document_mime_types.filter((item) => item !== mime))} /> {label}</label>)}</fieldset>
          <label className="settings-check wide"><input type="checkbox" checked={form.minor_document_required} onChange={(event) => set("minor_document_required", event.target.checked)} /> Wymagaj zgody dla osoby niepełnoletniej</label>
        </div>
      </section>

      {message && <p className="admin-notice" role="status">{message}</p>}
      {error && <p className="admin-notice error" role="alert">{error}</p>}
      <div className="settings-save-bar"><p>Każdy zapis zostanie dodany do historii działań administratora.</p><button className="admin-primary-button" type="submit" disabled={pending || uploading}>{pending ? "ZAPISYWANIE…" : "ZAPISZ USTAWIENIA"}<span>↗</span></button></div>
    </form>
  );
}
