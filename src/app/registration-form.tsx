"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { normalizeGroupName } from "@/lib/registration/group-name";
import { resolveFavoriteColor } from "@/lib/registration/favorite-color";

type EventSettings = {
  min_age?: number;
  max_age?: number;
  siteCopy?: Record<string, string>;
  event_name: string;
  individual_price_cents: number | null;
  group_enabled: boolean;
  group_size_limit: number;
  discount_threshold: number;
  discount_amount_cents: number;
  minor_document_required: boolean;
  max_document_size_bytes: number;
  allowed_document_mime_types: string[];
  terms_text: string | null;
  privacy_text: string | null;
  guardian_consent_text: string | null;
  required_statements: Array<{ id?: string; text?: string; required?: boolean }>;
};

type GroupPreview = {
  display_name: string;
  active_count: number;
  group_limit: number;
  open_places: number;
  discount_threshold: number;
  people_missing_for_discount: number;
  discount_amount_cents: number;
  discount_eligible: boolean;
  can_join: boolean;
};

type UploadedDocument = {
  path: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
};

type UploadTicket = {
  path: string;
  token: string;
  endpoint: string;
};

type RegistrationResult = {
  registrationId: string;
  amountDueCents: number;
  replayed: boolean;
};

type FormFields = {
  firstName: string;
  lastName: string;
  email: string;
  parishName: string;
  favoriteColor: string;
  age: string;
};

const EMPTY_FIELDS: FormFields = { firstName: "", lastName: "", email: "", parishName: "", favoriteColor: "", age: "" };
const PLURAL = new Intl.PluralRules("pl-PL");

function personWord(count: number) {
  const form = PLURAL.select(count);
  if (form === "one") return "osoba";
  return form === "few" ? "osoby" : "osób";
}

function formatPrice(cents: number | null) {
  if (cents === null) return "Cena zostanie podana wkrótce";
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);
}

function requestFingerprint(value: object) {
  return JSON.stringify(value);
}

function idempotencyKeyFor(fingerprint: string) {
  const storageKey = "hollywood-gala-pending-registration";
  try {
    const current = sessionStorage.getItem(storageKey);
    if (current) {
      const parsed = JSON.parse(current) as { fingerprint?: string; key?: string };
      if (parsed.fingerprint === fingerprint && parsed.key) return parsed.key;
    }
    const key = crypto.randomUUID();
    sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, key }));
    return key;
  } catch {
    return crypto.randomUUID();
  }
}

export function RegistrationForm({ settings }: { settings: EventSettings }) {
  const [step, setStep] = useState<"type" | "group" | "details" | "review">("type");
  const [registrationType, setRegistrationType] = useState<"individual" | "group" | null>(null);
  const [groupName, setGroupName] = useState("");
  const [preview, setPreview] = useState<GroupPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [fields, setFields] = useState<FormFields>(EMPTY_FIELDS);
  const [document, setDocument] = useState<UploadedDocument | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [consentOnSite, setConsentOnSite] = useState(false);
  const [onSiteConfirmed, setOnSiteConfirmed] = useState(false);
  const [statementChecks, setStatementChecks] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const duplicateCheckRef = useRef<AbortController | null>(null);
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const uploadRef = useRef<XMLHttpRequest | null>(null);
  const uploadSequence = useRef(0);

  const age = fields.age === "" ? null : Number(fields.age);
  const minAge = settings.min_age ?? 1;
  const maxAge = settings.max_age ?? 120;
  const ageValid = age !== null && Number.isInteger(age) && age >= minAge && age <= maxAge;
  const ageError = fields.age !== "" && !ageValid
    ? `Zapisy są dostępne dla osób w wieku ${minAge}–${maxAge} lat.` : "";
  const termsEnabled = settings.siteCopy?.moduleTerms !== "false";
  const privacyFormEnabled = settings.siteCopy?.modulePrivacyForm !== "false";
  const privacyAcknowledgementEnabled = settings.siteCopy?.modulePrivacyAcknowledgement !== "false";
  const onSiteEnabled = settings.siteCopy?.moduleMinorConsentOnSite !== "false";
  const needsDocument = Boolean(age !== null && age < 18 && settings.minor_document_required);
  const previewMatches = Boolean(preview && normalizeGroupName(preview.display_name) === normalizeGroupName(groupName));
  const requiredStatements = useMemo(
    () => settings.required_statements.filter((statement) => statement.required !== false && statement.text),
    [settings.required_statements],
  );

  useEffect(() => {
    if (registrationType !== "group" || step !== "group" || groupName.trim().length < 2) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        setPreviewError("");
        const response = await fetch(`/api/groups/preview?name=${encodeURIComponent(groupName)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Nie udało się sprawdzić grupy.");
        setPreview(payload as GroupPreview);
      } catch (error) {
        if (controller.signal.aborted) return;
        setPreview(null);
        setPreviewError(error instanceof Error ? error.message : "Nie udało się sprawdzić grupy.");
      }
    }, 450);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [groupName, registrationType, step]);

  useEffect(() => () => { uploadRef.current?.abort(); duplicateCheckRef.current?.abort(); }, []);

  function updateField(event: ChangeEvent<HTMLInputElement>) {
    duplicateCheckRef.current?.abort();
    duplicateCheckRef.current = null;
    setCheckingDuplicate(false);
    setFields((current) => ({ ...current, [event.target.name]: event.target.value }));
    if (event.target.name === "age" && (event.target.value === "" || Number(event.target.value) >= 18)) {
      uploadSequence.current += 1;
      setConsentOnSite(false);
      setOnSiteConfirmed(false);
      uploadRef.current?.abort();
      setDocument(null);
      setUploadProgress(null);
      setUploadError("");
    }
    setFormError("");
  }

  async function continueFromDetails() {
    const missing = [fields.firstName, fields.lastName, fields.email, fields.parishName, fields.age]
      .some(value => value.trim() === "");
    if (missing) {
      setFormError("Uzupełnij wszystkie wymagane pola.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(fields.email.trim())) {
      setFormError("Podaj prawidłowy adres e-mail.");
      return;
    }
    const currentAge = Number(fields.age);
    if (!ageValid) {
      setFormError(`Zapisy są dostępne dla osób w wieku ${minAge}–${maxAge} lat.`);
      return;
    }
    if (currentAge < 18 && settings.minor_document_required && !document && !(onSiteEnabled && consentOnSite)) {
      setFormError("Prześlij wymaganą zgodę dla osoby niepełnoletniej.");
      return;
    }
    duplicateCheckRef.current?.abort();
    const controller = new AbortController();
    duplicateCheckRef.current = controller;
    setCheckingDuplicate(true);
    setFormError("");
    try {
      const response = await fetch("/api/registrations/check-duplicate", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ firstName: fields.firstName, lastName: fields.lastName, email: fields.email }),
        signal: controller.signal,
      });
      const payload = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || typeof payload.duplicate !== "boolean") {
        throw new Error(payload.error ?? "Nie udało się sprawdzić danych. Spróbuj ponownie.");
      }
      if (payload.duplicate) {
        setFormError("Zgłoszenie na to imię i nazwisko lub adres e-mail już istnieje. Sprawdź dane.");
        return;
      }
      setStep("review");
    } catch (error) {
      if (!controller.signal.aborted) {
        setFormError(error instanceof Error ? error.message : "Nie udało się sprawdzić danych. Spróbuj ponownie.");
      }
    } finally {
      if (duplicateCheckRef.current === controller) {
        duplicateCheckRef.current = null;
        setCheckingDuplicate(false);
      }
    }
  }

  async function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const sequence = ++uploadSequence.current;
    const file = event.target.files?.[0];
    setDocument(null);
    setUploadError("");
    setUploadProgress(null);
    if (!file) return;
    uploadRef.current?.abort();

    if (!settings.allowed_document_mime_types.includes(file.type)) {
      setUploadError("Wybierz plik PDF, JPG lub PNG.");
      event.target.value = "";
      return;
    }
    if (file.size < 1 || file.size > settings.max_document_size_bytes) {
      setUploadError(`Plik może mieć maksymalnie ${(settings.max_document_size_bytes / 1048576).toLocaleString("pl-PL")} MB.`);
      event.target.value = "";
      return;
    }

    setUploadProgress(0);
    try {
      const ticketResponse = await fetch("/api/documents/upload-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ age: Number(fields.age), filename: file.name, contentType: file.type, sizeBytes: file.size }),
      });
      const ticketData = await ticketResponse.json();
      if (sequence !== uploadSequence.current) return;
      if (!ticketResponse.ok) throw new Error(ticketData.error ?? "Nie udało się przygotować przesyłania pliku.");
      const ticket = ticketData as UploadTicket;
      await new Promise<void>((resolve, reject) => {
        const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
        if (!baseUrl || !publishableKey) { reject(new Error("Przesyłanie plików jest chwilowo niedostępne.")); return; }
        const encodedPath = ticket.path.split("/").map((part) => encodeURIComponent(part)).join("/");
        const url = `${baseUrl.replace(/\/$/u, "")}/storage/v1/object/upload/sign/minor-consents/${encodedPath}?token=${encodeURIComponent(ticket.token)}`;
        const upload = new XMLHttpRequest();
        uploadRef.current = upload;
        upload.open("PUT", url);
        upload.setRequestHeader("apikey", publishableKey);
        upload.setRequestHeader("Authorization", `Bearer ${publishableKey}`);
        upload.setRequestHeader("Content-Type", file.type);
        upload.setRequestHeader("x-upsert", "false");
        upload.upload.onprogress = (progress) => {
          if (progress.lengthComputable) setUploadProgress(Math.min(99, Math.round((progress.loaded / progress.total) * 100)));
        };
        upload.onerror = () => reject(new Error("Połączenie zostało przerwane podczas przesyłania pliku."));
        upload.onabort = () => reject(new Error("Przesyłanie dokumentu zostało przerwane."));
        upload.onload = () => upload.status >= 200 && upload.status < 300
          ? resolve()
          : reject(new Error("Nie udało się przesłać dokumentu. Wybierz plik ponownie."));
        upload.send(file);
      });

      if (sequence !== uploadSequence.current) return;
      setDocument({ path: ticket.path, filename: file.name.trim().replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180), contentType: file.type, sizeBytes: file.size });
      setUploadProgress(100);
    } catch (error) {
      if (sequence !== uploadSequence.current) return;
      setUploadProgress(null);
      setUploadError(error instanceof Error ? error.message : "Nie udało się przesłać dokumentu.");
    }
  }

  async function submitRegistration() {
    setFormError("");
    if (!registrationType) {
      setFormError("Wybierz rodzaj rejestracji.");
      setStep("type");
      return;
    }
    if ((termsEnabled && !termsAccepted) || (privacyAcknowledgementEnabled && !privacyAcknowledged) || requiredStatements.some((statement, index) => !statementChecks[statement.id ?? `statement-${index}`])) {
      setFormError("Zaznacz wszystkie wymagane oświadczenia.");
      return;
    }
    if (registrationType === "group" && (!previewMatches || !preview?.can_join || !groupName.trim())) {
      setFormError("Sprawdź dostępność miejsc w grupie.");
      return;
    }
    if (needsDocument && !document && !(onSiteEnabled && consentOnSite && onSiteConfirmed)) {
      setFormError("Dołącz wymaganą zgodę dla osoby niepełnoletniej.");
      return;
    }

    const data = {
      registrationType,
      firstName: fields.firstName,
      lastName: fields.lastName,
      email: fields.email,
      parishName: fields.parishName,
      favoriteColor: fields.favoriteColor,
      age,
      groupName: registrationType === "group" ? groupName.trim().normalize("NFC") : null,
      termsAccepted: termsEnabled && termsAccepted,
      privacyNoticeAcknowledged: privacyAcknowledgementEnabled && privacyAcknowledged,
      communicationsConsent: false,
      consentOnSite: needsDocument && onSiteEnabled && consentOnSite && onSiteConfirmed,
      document,
    };
    const fingerprint = requestFingerprint(data);
    const idempotencyKey = idempotencyKeyFor(fingerprint);
    setSubmitting(true);
    try {
      const response = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, idempotencyKey }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Nie udało się zapisać zgłoszenia.");
      sessionStorage.removeItem("hollywood-gala-pending-registration");
      setResult(payload as RegistrationResult);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Nie udało się zapisać zgłoszenia. Spróbuj ponownie.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <section className="registration-panel registration-success" aria-live="polite">
        <p className="eyebrow">{settings.siteCopy?.formText000 ?? "ZAPIS ZOSTAŁ POTWIERDZONY"}</p>
        <h3>{settings.siteCopy?.formText001 ?? "Do zobaczenia"}<br /><em>{settings.siteCopy?.formText002 ?? "na czerwonym dywanie."}</em></h3>
        <p>{settings.siteCopy?.formText003 ?? "Zgłoszenie zostało zapisane. Do zobaczenia na gali!"}</p>
        <dl><div><dt>{settings.siteCopy?.formText005 ?? "KWOTA NALEŻNA"}</dt><dd>{formatPrice(result.amountDueCents)}</dd></div></dl>
      </section>
    );
  }

  const predictedDiscount = registrationType === "group" && preview
    && (preview.discount_eligible || preview.active_count + 1 >= preview.discount_threshold);
  const estimatedPrice = settings.individual_price_cents === null
    ? null
    : Math.max(0, settings.individual_price_cents - (predictedDiscount ? preview?.discount_amount_cents ?? settings.discount_amount_cents : 0));

  return (
    <section className="registration-panel">
      <div className="registration-panel-top">
        <div><p className="eyebrow">{settings.siteCopy?.formText006 ?? "REZERWACJA MIEJSCA"}</p><h3>{settings.siteCopy?.formText007 ?? "Zapisz się"}<br /><em>{settings.siteCopy?.formText008 ?? "na ten wieczór."}</em></h3></div>
        <div className="form-steps" aria-label={settings.siteCopy?.formText009 ?? "Etapy formularza"}>
          {["type", ...(registrationType === "group" ? ["group"] : []), "details", "review"].map((item, index) => {
            const currentItems = ["type", ...(registrationType === "group" ? ["group"] : []), "details", "review"];
            const currentIndex = currentItems.indexOf(step);
            return <span key={item} className={index <= currentIndex ? "active" : ""}>{String(index + 1).padStart(2, "0")}</span>;
          })}
        </div>
      </div>

      {step === "type" && (
        <div className="form-step-content">
          <p className="form-question">{settings.siteCopy?.formText010 ?? "Wybierz rodzaj rejestracji"}</p>
          <div className="choice-list">
            <button type="button" className={`choice-button ${registrationType === "individual" ? "selected" : ""}`} onClick={() => setRegistrationType("individual")}>
              <span><b>{settings.siteCopy?.formText011 ?? "01"}</b><strong>{settings.siteCopy?.formText012 ?? "Zapis indywidualny"}<small>{formatPrice(settings.individual_price_cents)} / osoba</small></strong></span><i>{settings.siteCopy?.formText013 ?? "↗"}</i>
            </button>
            {settings.group_enabled && <div className="choice-group-row"><button type="button" className={`choice-button ${registrationType === "group" ? "selected" : ""}`} onClick={() => setRegistrationType("group")}>
              <span><b>{settings.siteCopy?.formText014 ?? "02"}</b><strong>{settings.siteCopy?.formText015 ?? "Zapis grupowy"}<small>{settings.individual_price_cents == null ? "" : formatPrice(Math.max(0, settings.individual_price_cents - settings.discount_amount_cents)) + " / osoba po uzyskaniu zniżki. "}{settings.siteCopy?.formText016 ?? "Zniżka"}{" "}{formatPrice(settings.discount_amount_cents)}{" "}{settings.siteCopy?.formText017 ?? "dla każdej osoby po zebraniu"}{" "}{settings.discount_threshold}{" "}{settings.siteCopy?.formText018 ?? "uczestników."}</small></strong></span><i>{settings.siteCopy?.formText019 ?? "↗"}</i>
            </button><a className="group-help-link" href="#groups" aria-label={settings.siteCopy?.groupsTitle ?? "Jak działają zapisy grupowe"} title={settings.siteCopy?.groupsTitle ?? "Jak działają zapisy grupowe"}>?</a></div>}
          </div>
          <div className="form-actions"><span></span><button type="button" className="form-next" disabled={!registrationType} onClick={() => setStep(registrationType === "group" ? "group" : "details")}>{settings.siteCopy?.formText020 ?? "DALEJ"}{" "}<span>{settings.siteCopy?.formText021 ?? "→"}</span></button></div>
        </div>
      )}

      {step === "group" && (
        <div className="form-step-content">
          <label className="field-label" htmlFor="group-name">{settings.siteCopy?.formText022 ?? "Nazwa grupy"}</label>
            <input id="group-name" className="form-input" value={groupName} onChange={(event) => { setGroupName(event.target.value); setPreview(null); }} maxLength={80} placeholder={settings.siteCopy?.formText023 ?? "Wpisz nazwę grupy"} autoComplete="off" />
          <p className="field-hint">{settings.siteCopy?.formText024 ?? "Wpisz istniejącą nazwę, aby dołączyć, albo podaj nową, aby rozpocząć grupę. Wielkość liter nie ma znaczenia."}</p>
          {preview && <div className={`group-preview ${preview.can_join ? "" : "full"}`} aria-live="polite">
            <div className="group-preview-title"><strong>{preview.display_name.toLocaleUpperCase("pl-PL")}</strong><span>{preview.active_count}{settings.siteCopy?.formText025 ?? "/"}{preview.group_limit}{" "}{settings.siteCopy?.formText026 ?? "UCZESTNIKÓW"}</span></div>
            <div className="group-progress"><span style={{ width: `${Math.min(100, (preview.active_count / preview.group_limit) * 100)}%` }} /></div>
            <p>{preview.active_count === 0 ? "Ta grupa jeszcze nie ma uczestników." : `${preview.active_count} ${personWord(preview.active_count)} zapisanych.`}</p>
            {preview.people_missing_for_discount > 0
              ? <p>{settings.siteCopy?.formText027 ?? "Brakuje"}{" "}{preview.people_missing_for_discount} {personWord(preview.people_missing_for_discount)}{" "}{settings.siteCopy?.formText028 ?? "do uzyskania zniżki"}{" "}{formatPrice(preview.discount_amount_cents)}{settings.siteCopy?.formText029 ?? "."}</p>
              : <p className="group-discount-ready">{settings.siteCopy?.formText030 ?? "Grupa uzyskała prawo do zniżki"}{" "}{formatPrice(preview.discount_amount_cents)}{" "}{settings.siteCopy?.formText031 ?? "na osobę."}</p>}
            {preview.can_join
              ? <p className="group-open-places">{settings.siteCopy?.formText032 ?? "Wolne miejsca:"}{" "}{preview.open_places}{settings.siteCopy?.formText033 ?? "."}</p>
              : <p className="group-full-message">{settings.siteCopy?.formText034 ?? "Ta grupa osiągnęła maksymalną liczbę uczestników. Wpisz inną nazwę grupy, aby kontynuować."}</p>}
          </div>}
          {previewError && <p className="form-error" role="alert">{previewError}</p>}
          <div className="form-actions"><button type="button" className="form-back" onClick={() => setStep("type")}>{settings.siteCopy?.formText035 ?? "← WSTECZ"}</button><button type="button" className="form-next" disabled={!previewMatches || !preview?.can_join} onClick={() => setStep("details")}>{settings.siteCopy?.formText036 ?? "DALEJ"}{" "}<span>{settings.siteCopy?.formText037 ?? "→"}</span></button></div>
        </div>
      )}

      {step === "details" && (
        <div className="form-step-content">
          <p className="form-question">{settings.siteCopy?.formText038 ?? "Dane uczestnika"}</p>
          <div className="form-fields-grid">
            <label className="field-label">{settings.siteCopy?.formText039 ?? "Imię"}<input className="form-input" name="firstName" value={fields.firstName} onChange={updateField} maxLength={80} autoComplete="given-name" required /></label>
            <label className="field-label">{settings.siteCopy?.formText040 ?? "Nazwisko"}<input className="form-input" name="lastName" value={fields.lastName} onChange={updateField} maxLength={100} autoComplete="family-name" required /></label>
            <label className="field-label field-wide">{settings.siteCopy?.formText041 ?? "Adres e-mail"}<input className="form-input" type="email" name="email" value={fields.email} onChange={updateField} maxLength={254} autoComplete="email" required /></label>
            <label className="field-label field-wide">{settings.siteCopy?.formText042 ?? "Nazwa parafii"}<input className="form-input" name="parishName" value={fields.parishName} onChange={updateField} maxLength={160} required /></label>
            <label className="field-label field-wide">{settings.siteCopy?.formText073 ?? "Twój ulubiony kolor"}
              <span className="favorite-color-input">
                <input className="form-input" name="favoriteColor" value={fields.favoriteColor} onChange={updateField} maxLength={60} placeholder="np. bordowy, butelkowa zieleń" />
                <span className={`favorite-color-swatch ${resolveFavoriteColor(fields.favoriteColor).recognized ? "" : "empty"}`}
                  style={resolveFavoriteColor(fields.favoriteColor).recognized ? { backgroundColor: resolveFavoriteColor(fields.favoriteColor).hex } : undefined}
                  role="img" aria-label="Próbka koloru" />
              </span>
            </label>
            <label className="field-label">{settings.siteCopy?.formText043 ?? "Wiek"}<input className="form-input" type="number" name="age" value={fields.age} onChange={updateField} min={minAge} max={maxAge} step={1} inputMode="numeric" aria-invalid={Boolean(ageError)} aria-describedby="age-range" required />
              <span id="age-range" className={ageError ? "form-error" : "field-hint"} aria-live="polite">{ageError || `Dozwolony wiek: ${minAge}–${maxAge} lat.`}</span></label>
          </div>

          {needsDocument && <div className="minor-upload">
            <p className="form-question">{settings.siteCopy?.formText044 ?? "Zgoda dla osoby niepełnoletniej"}</p>
            <p className="field-hint">{settings.guardian_consent_text || "Dołącz zgodę wymaganą przez organizatora."}</p>
            {onSiteEnabled && <label className="consent-check">
              <input type="checkbox" checked={consentOnSite} onChange={(event) => {
                if (event.target.checked) {
                  uploadSequence.current += 1;
                  uploadRef.current?.abort();
                  setDocument(null); setUploadProgress(null); setUploadError("");
                }
                setConsentOnSite(event.target.checked); setOnSiteConfirmed(false); setFormError("");
              }} />
              <span>{settings.siteCopy?.formText071 ?? "Dostarczę zgodę opiekuna na miejscu."}</span>
            </label>}
            {!consentOnSite && <>
            <label className="upload-button">{uploadProgress === null ? "WYBIERZ DOKUMENT" : uploadProgress < 100 ? "PRZESYŁANIE…" : "DOKUMENT PRZESŁANY ✓"}
              <input type="file" accept={settings.allowed_document_mime_types.join(",")} onChange={onFileSelected} disabled={uploadProgress !== null && uploadProgress < 100} />
            </label>
            {uploadProgress !== null && <div className="upload-progress" aria-live="polite"><span style={{ width: `${uploadProgress}%` }} /><small>{uploadProgress}{settings.siteCopy?.formText045 ?? "%"}</small></div>}
            {document && <p className="upload-success">{document.filename}{" "}{settings.siteCopy?.formText046 ?? "— dokument przesłany i oczekuje na weryfikację."}</p>}
            {uploadError && <p className="form-error" role="alert">{uploadError}</p>}
            <p className="field-hint">{settings.siteCopy?.formText047 ?? "PDF, JPG lub PNG · maks."}{" "}{(settings.max_document_size_bytes / 1048576).toLocaleString("pl-PL")}{" "}{settings.siteCopy?.formText048 ?? "MB · plik będzie dostępny wyłącznie administratorowi."}</p>
            </>}
          </div>}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="form-actions"><button type="button" className="form-back" disabled={checkingDuplicate} onClick={() => setStep(registrationType === "group" ? "group" : "type")}>{settings.siteCopy?.formText049 ?? "← WSTECZ"}</button><button type="button" className="form-next" disabled={!ageValid || checkingDuplicate} onClick={continueFromDetails}>{checkingDuplicate ? "SPRAWDZANIE…" : settings.siteCopy?.formText050 ?? "PODSUMOWANIE"}{" "}<span>{settings.siteCopy?.formText051 ?? "→"}</span></button></div>
        </div>
      )}

      {step === "review" && (
        <div className="form-step-content">
          <p className="form-question">{settings.siteCopy?.formText052 ?? "Sprawdź zgłoszenie"}</p>
          <dl className="registration-summary">
            <div><dt>{settings.siteCopy?.formText053 ?? "IMIĘ I NAZWISKO"}</dt><dd>{fields.firstName} {fields.lastName}</dd></div>
            <div><dt>{settings.siteCopy?.formText054 ?? "E-MAIL"}</dt><dd>{fields.email}</dd></div>
            <div><dt>{settings.siteCopy?.formText055 ?? "PARAFIA"}</dt><dd>{fields.parishName}</dd></div>
            <div><dt>{settings.siteCopy?.formText056 ?? "WIEK"}</dt><dd>{age}{" "}{settings.siteCopy?.formText057 ?? "lat"}</dd></div>
            {fields.favoriteColor.trim() && <div><dt>ULUBIONY KOLOR</dt><dd>{fields.favoriteColor}</dd></div>}
            <div><dt>{settings.siteCopy?.formText058 ?? "RODZAJ ZAPISU"}</dt><dd>{registrationType === "group" ? "Grupowy" : "Indywidualny"}</dd></div>
            {registrationType === "group" && <div><dt>{settings.siteCopy?.formText059 ?? "GRUPA"}</dt><dd>{preview?.display_name ?? groupName}</dd></div>}
            <div><dt>{settings.siteCopy?.formText060 ?? "KWOTA NALEŻNA"}</dt><dd>{formatPrice(estimatedPrice)}{predictedDiscount ? <small>{" "}{settings.siteCopy?.formText061 ?? "z uwzględnioną zniżką grupową"}</small> : null}</dd></div>
            {needsDocument && <div><dt>{settings.siteCopy?.formText062 ?? "ZGODA"}</dt><dd>{consentOnSite ? "Do dostarczenia na miejscu" : document ? `Przesłana: ${document.filename}` : "Brak wymaganego dokumentu"}</dd></div>}
          </dl>

          <div className="consent-list">
            {termsEnabled && <details><summary>{settings.siteCopy?.formText063 ?? "Przeczytaj regulamin"}</summary><p>{settings.terms_text || "Regulamin zostanie opublikowany przed otwarciem zapisów."}</p></details>}
            {privacyFormEnabled && <div className="privacy-notice-inline"><strong>{settings.siteCopy?.formText064 ?? "Informacja o prywatności"}</strong><p style={{ whiteSpace: "pre-wrap" }}>{settings.privacy_text}</p></div>}
            {termsEnabled && <label className="consent-check"><input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} /><span>{settings.siteCopy?.formText065 ?? "Akceptuję regulamin wydarzenia."}</span></label>}
            {privacyAcknowledgementEnabled && <label className="consent-check"><input type="checkbox" checked={privacyAcknowledged} onChange={(event) => setPrivacyAcknowledged(event.target.checked)} /><span>{settings.siteCopy?.formText066 ?? "Potwierdzam zapoznanie się z informacją o przetwarzaniu danych."}</span></label>}
            {requiredStatements.map((statement, index) => {
              const key = statement.id ?? `statement-${index}`;
              return <label className="consent-check" key={key}><input type="checkbox" checked={statementChecks[key] === true} onChange={(event) => setStatementChecks((current) => ({ ...current, [key]: event.target.checked }))} /><span>{statement.text}</span></label>;
            })}
            {needsDocument && onSiteEnabled && consentOnSite && <label className="consent-check">
              <input type="checkbox" checked={onSiteConfirmed} onChange={(event) => setOnSiteConfirmed(event.target.checked)} />
              <span>{settings.siteCopy?.formText072 ?? "Wezmę zgodę na bal."}</span>
            </label>}
          </div>

          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="form-actions"><button type="button" className="form-back" disabled={submitting} onClick={() => setStep("details")}>{settings.siteCopy?.formText068 ?? "← WRÓĆ DO DANYCH"}</button><button type="button" className="form-submit" disabled={submitting || (needsDocument && consentOnSite && !onSiteConfirmed)} onClick={submitRegistration}>{submitting ? "ZAPISYWANIE…" : "ZAPISZ SIĘ"}<span>{submitting ? "…" : "↗"}</span></button></div>
          <p className="privacy-footnote">{settings.siteCopy?.formText069 ?? "Dane uczestnika i dokument zgody są widoczne wyłącznie dla uprawnionego administratora wydarzenia."}</p>
        </div>
      )}
    </section>
  );
}
