import Link from "next/link";
import { RegistrationForm } from "./registration-form";
import { defaultCopy } from "@/lib/customization";
import { EventCountdown } from "./event-countdown";
import { PaparazziGame } from "./paparazzi-game";
export type PublicEventSettings = {
  min_age?: number;
  max_age?: number;
  event_name: string;
  subtitle: string | null;
  description: string | null;
  starts_at: string | null;
  venue_name: string | null;
  venue_address: string | null;
  individual_price_cents: number | null;
  group_enabled: boolean;
  group_size_limit: number;
  discount_threshold: number;
  discount_amount_cents: number;
  registrations_open: boolean;
  contact_email: string | null;
  announcement: string | null;
  registration_rules_text: string | null;
  terms_text: string | null;
  privacy_text: string | null;
  guardian_consent_text: string | null;
  required_statements: Array<{ id?: string; text?: string; required?: boolean }>;
  minor_document_required: boolean;
  max_document_size_bytes: number;
  allowed_document_mime_types: string[];
  hero_image_path: string | null;
};

const pln = (cents: number) =>
  new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 2 }).format(cents / 100);

function dateParts(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const zone = { timeZone: "Europe/Warsaw" };
  return {
    day: new Intl.DateTimeFormat("pl-PL", { ...zone, day: "numeric", month: "long", year: "numeric" }).format(date),
    time: new Intl.DateTimeFormat("pl-PL", { ...zone, hour: "2-digit", minute: "2-digit" }).format(date),
    weekday: new Intl.DateTimeFormat("pl-PL", { ...zone, weekday: "long" }).format(date),
  };
}

function EventIcon({ kind }: { kind: "calendar" | "pin" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "calendar" ? <>
        <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" />
        <path d="M7.5 3.5v4M16.5 3.5v4M3.5 10h17M8 14h2M14 14h2M8 17h2" />
      </> : <>
        <path d="M19.5 10c0 5-7.5 11-7.5 11s-7.5-6-7.5-11a7.5 7.5 0 1 1 15 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>}
    </svg>
  );
}

function CinemaMark({ reel = false }: { reel?: boolean }) {
  return <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    {reel ? <>
      <circle cx="32" cy="32" r="26" /><circle cx="32" cy="32" r="22" /><circle cx="32" cy="32" r="4" />
      {[0, 72, 144, 216, 288].map(angle => <circle key={angle} cx="32" cy="17" r="5.5" transform={`rotate(${angle} 32 32)`} />)}
    </> : <>
      <path d="M32 3 58 18v28L32 61 6 46V18Z" /><path d="M32 8 53 21v22L32 56 11 43V21Z" />
      <path d="m32 16 4.5 11 12 .8-9.2 7.7 3 11.6L32 40.7l-10.3 6.4 3-11.6-9.2-7.7 12-.8Z" fill="currentColor" stroke="none" />
    </>}
  </svg>;
}

function publicImageUrl(path: string | null) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !path) return undefined;
  const safePath = path.split("/").filter(Boolean).map((part) => encodeURIComponent(part)).join("/");
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/event-assets/${safePath}`;
}

export function SiteContent({ settings, copy }: { settings: PublicEventSettings | null; copy: typeof defaultCopy }) {
  const storedName = settings?.event_name?.trim() || "Gala Hollywood";
  const displayName = storedName === "Hollywood Gala" ? "Gala Hollywood" : storedName;
  const [headingFirst, ...headingRest] = displayName.split(/\s+/);
  const eventDate = dateParts(settings?.starts_at ?? null);
  const price = settings?.individual_price_cents;
  const heroImage = publicImageUrl(settings?.hero_image_path ?? null);
  const venueAddress = settings?.venue_address?.trim();
  const mapQuery = venueAddress ? encodeURIComponent(venueAddress) : null;
  const programLines = copy.program.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const privacyTextRequired = copy.modulePrivacyPublic !== "false" || copy.modulePrivacyForm !== "false" || copy.modulePrivacyAcknowledgement !== "false";
  const canRegister = Boolean(settings?.registrations_open && price !== null && settings?.starts_at
    && settings?.venue_name?.trim() && settings?.venue_address?.trim()
    && (copy.moduleTerms === "false" || settings?.terms_text?.trim()) && (!privacyTextRequired || settings?.privacy_text?.trim()));

  return (
    <main>
      <header className="site-header">
        <Link className="wordmark" href="#home" aria-label={copy.pageText000}>
          <span className="cinema-mark"><CinemaMark /></span>
          <span className="wordmark-text"><span className="wordmark-small">{copy.brandSmall}</span><span>{copy.brand}</span></span>
        </Link>
        <nav aria-label={copy.pageText001}>
          <a href="#evening">{copy.navEvening}</a>
          <a href="#details">{copy.navDetails}</a>
          <a href="#contact">{copy.navContact}</a>
        </nav>
        {copy.moduleCta !== "false" && <a className="header-cta" href={settings?.registrations_open ? "#registration" : "#details"}>
          {settings?.registrations_open ? copy.register : copy.info}
          <span aria-hidden="true">{copy.pageText002}</span>
        </a>}
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span /> {copy.ribbon}</p>
          <h1>{headingFirst}{headingRest.length > 0 && <><br /><em>{headingRest.join(" ")}</em></>}</h1>
          <p className="hero-intro">{settings?.subtitle ?? "Wieczór w stylu filmowej premiery."}</p>
          <div className="hero-actions">
            {copy.moduleCta !== "false" && (settings?.registrations_open ? (
              <a className="button button-gold gala-register-cta" href="#registration">{copy.register} <span>{copy.pageText003}</span></a>
            ) : (
              <a className="button button-gold gala-register-cta" href="#details">{copy.info} <span>{copy.pageText004}</span></a>
            ))}
            <a className="text-link" href="#evening">{copy.about} <span>{copy.pageText005}</span></a>
          </div>
          <div className="hero-meta" aria-label={copy.pageText006}>
            <a className="hero-meta-item" href={copy.moduleCountdown !== "false" ? "#countdown" : undefined}>
              <span className="event-meta-icon"><EventIcon kind="calendar" /></span>
              <div><span className="event-meta-label">{copy.pageText007}</span>
                <strong>{eventDate?.day ?? "Wkrótce"}</strong>
                {eventDate && <small>{eventDate.weekday} · godz. {eventDate.time}</small>}
              </div>
            </a>
            <a className="hero-meta-item" href={venueAddress ? "#venue-map" : undefined}>
              <span className="event-meta-icon"><EventIcon kind="pin" /></span>
              <div><span className="event-meta-label">{copy.pageText008}</span>
                <strong>{settings?.venue_name || "Szczegóły wkrótce"}</strong>
                {settings?.venue_address && <small>{settings.venue_address}</small>}
              </div>
            </a>
          </div>
        </div>
        <div className="hero-art hero-art-picture">
          <img src={heroImage || "/gala-default.svg"} alt={copy.pageText009} />
        </div>
      </section>

      <section className="intro-section" id="evening">
        <div className="section-index">{copy.pageText016}{" "}<span>{copy.introRibbon}</span></div>
        <div className="intro-copy">
          <h2>{copy.introTitle}</h2>
          <p>{settings?.description ?? copy.intro}</p>
        </div>
        <div className="intro-note" aria-hidden="true"><CinemaMark reel /></div>
      </section>

      <section className="details-section" id="details">
        <div className="details-heading">
          <div className="section-index">{copy.pageText023}{" "}<span>{copy.pageText024}</span></div>
          <h2>{copy.detailsTitle}</h2>
        </div>
        <div className="detail-list">
          <article><span className="detail-number">{copy.pageText025}</span><div><h3>{copy.entry}</h3><p>{price == null ? "Cena biletu zostanie podana wkrótce." : pln(price)}</p></div><b>{copy.pageText026}</b></article>
          {settings?.group_enabled && <article><span className="detail-number">{copy.pageText027}</span><div><h3>{copy.discountTitle}</h3><p>Od {settings.discount_threshold} osób w grupie: {pln(settings.discount_amount_cents)} zniżki na osobę.</p></div><b>{copy.pageText028}</b></article>}
        </div>
      </section>

      {(copy.program || copy.programPending || settings?.group_enabled) && <section className="evening-guide">
        {(copy.program || copy.programPending) && <article className="evening-guide-card program-card" id="program">
          <h2>{copy.programTitle}</h2>
          {programLines.length > 1 ? <ol className="program-timeline">{programLines.map((line, index) => <li key={index}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{line}</li>)}</ol> : <p>{programLines[0] || copy.programPending}</p>}
        </article>}
        {settings?.group_enabled && <article className="evening-guide-card" id="groups"><h2>{copy.groupsTitle}</h2><p>{copy.groups || defaultCopy.groups}</p></article>}
      </section>}
      {copy.dresscode && <section className="dresscode-section" id="dresscode">
        <div className="dresscode-icon" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M18 5 9 10 5 39h13l6-12 6 12h13l-4-29-9-5-6 7Z"/><path d="m18 5 6 22 6-22M14 8l5 8-3 4 8 7 8-7-3-4 5-8M24 12l-3 5 3 6 3-6Z"/></svg></div>
        <div><h2>{copy.dresscodeTitle}</h2><p>{copy.dresscode}</p></div>
      </section>}
      {mapQuery && <section className="venue-map" id="venue-map">
        <div className="venue-map-info"><span className="venue-map-pin"><EventIcon kind="pin" /></span>
          <h2>{copy.mapTitle}</h2>
          {settings?.venue_name && <strong>{settings.venue_name}</strong>}
          <p>{venueAddress}</p>
          <a className="map-directions" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noopener noreferrer">{copy.mapLink} <span aria-hidden="true">↗</span></a>
        </div>
        <div className="venue-map-frame"><iframe title={copy.mapLabel} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" src={`https://maps.google.com/maps?q=${mapQuery}&output=embed`} /></div>
      </section>}
      {copy.moduleRules !== "false" && settings?.registration_rules_text?.trim() &&
        <section className="registration-rules" id="rules" aria-labelledby="registration-rules-title">
          <div><h2 id="registration-rules-title">{copy.pageText034}</h2>
            <p>{settings.registration_rules_text}</p></div>
        </section>}
      <section className="registration-strip" id="registration">
        <div><p className="eyebrow">{copy.pageText031}</p><h2>{settings?.registrations_open ? copy.registrationTitle : copy.closedTitle}</h2></div>
        {canRegister ? (
          <p className="setup-note">{copy.registrationIntro}</p>
        ) : settings?.registrations_open ? (
          <p className="setup-note">{copy.pageText032}</p>
        ) : (
          <p className="setup-note">{settings?.announcement ?? "Zapisy jeszcze nie zostały otwarte. Wróć wkrótce po nowe informacje."}</p>
        )}
      </section>

      {canRegister && settings && <section className="registration-form-section"><RegistrationForm settings={{ ...settings, siteCopy: copy }} /></section>}

      {copy.moduleCountdown !== "false" && <EventCountdown startsAt={settings?.starts_at ?? null} copy={copy} />}
      {copy.moduleGame !== "false" && <PaparazziGame copy={copy} />}

      {(copy.modulePrivacyPublic !== "false" || copy.moduleTerms !== "false") &&
        <section className="legal-section" id="legal" aria-label={copy.pageText033}>
          {copy.modulePrivacyPublic !== "false" && <details id="privacy"><summary>{copy.pageText035}</summary><p>{settings?.privacy_text ?? "Informacja o prywatności zostanie opublikowana przed otwarciem rejestracji."}</p></details>}
          {copy.moduleTerms !== "false" && <details id="terms"><summary>{copy.pageText036}</summary><p>{settings?.terms_text ?? "Regulamin zostanie opublikowany przed otwarciem rejestracji."}</p></details>}
        </section>}

      <footer id="contact">
        {copy.organizers && <div className="organizer-logos"><span>{copy.organizersTitle}</span>{copy.organizers.split("\n").filter(url => /^https:\/\//i.test(url.trim())).map(url => <img key={url} src={url.trim()} alt={copy.pageText037} />)}</div>}
        <div className="footer-mark">{copy.pageText038}{" "}<i>{copy.pageText039}</i></div>
        <div className="footer-contact">
          <span>{copy.contact}</span>
          {settings?.contact_email ? <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a> : <p>{copy.pageText040}</p>}
        </div>
        <div className="footer-legal">
          {copy.modulePrivacyPublic !== "false" && <a href="#privacy">{copy.pageText041}</a>}
          {copy.moduleTerms !== "false" && <a href="#terms">{copy.pageText042}</a>}
        </div>
        <p className="footer-bottom">{copy.pageText043}{" "}{new Date().getFullYear()} {copy.pageText044}</p>
      </footer>
    </main>
  );
}
