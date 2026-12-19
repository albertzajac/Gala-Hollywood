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

function formattedDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("pl-PL", {
    timeZone: "Europe/Warsaw",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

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

function publicImageUrl(path: string | null) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !path) return undefined;
  const safePath = path.split("/").filter(Boolean).map((part) => encodeURIComponent(part)).join("/");
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/event-assets/${safePath}`;
}

export function SiteContent({ settings, copy }: { settings: PublicEventSettings | null; copy: typeof defaultCopy }) {
  const [headingFirst, ...headingRest] = (settings?.event_name ?? "Hollywood Gala").split(/\s+/);
  const date = formattedDate(settings?.starts_at ?? null);
  const eventDate = dateParts(settings?.starts_at ?? null);
  const price = settings?.individual_price_cents;
  const heroImage = publicImageUrl(settings?.hero_image_path ?? null);
  const privacyTextRequired = copy.modulePrivacyPublic !== "false" || copy.modulePrivacyForm !== "false" || copy.modulePrivacyAcknowledgement !== "false";
  const canRegister = Boolean(settings?.registrations_open && price !== null && settings?.starts_at
    && settings?.venue_name?.trim() && settings?.venue_address?.trim()
    && (copy.moduleTerms === "false" || settings?.terms_text?.trim()) && (!privacyTextRequired || settings?.privacy_text?.trim()));

  return (
    <main>
      <header className="site-header">
        <Link className="wordmark" href="#home" aria-label={copy.pageText000}>
          <span className="wordmark-small">{copy.brandSmall}</span>
          <span>{copy.brand}</span>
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
          <h1>{headingFirst}<br /><em>{headingRest.join(" ") || "Gala"}</em></h1>
          <p className="hero-intro">{settings?.subtitle ?? "Blask wielkiego ekranu. Magia jednej nocy."}</p>
          <div className="hero-actions">
            {copy.moduleCta !== "false" && (settings?.registrations_open ? (
              <a className="button button-gold gala-register-cta" href="#registration">{copy.register} <span>{copy.pageText003}</span></a>
            ) : (
              <a className="button button-gold gala-register-cta" href="#details">{copy.info} <span>{copy.pageText004}</span></a>
            ))}
            <a className="text-link" href="#evening">{copy.about} <span>{copy.pageText005}</span></a>
          </div>
          <div className="hero-meta" aria-label={copy.pageText006}>
            <div className="hero-meta-item">
              <span className="event-meta-icon"><EventIcon kind="calendar" /></span>
              <div><span className="event-meta-label">{copy.pageText007}</span>
                <strong>{eventDate?.day ?? "Wkrótce"}</strong>
                {eventDate && <small>{eventDate.weekday} · godz. {eventDate.time}</small>}
              </div>
            </div>
            <div className="hero-meta-item">
              <span className="event-meta-icon"><EventIcon kind="pin" /></span>
              <div><span className="event-meta-label">{copy.pageText008}</span>
                <strong>{settings?.venue_name || "Szczegóły wkrótce"}</strong>
                {settings?.venue_address && <small>{settings.venue_address}</small>}
              </div>
            </div>
          </div>
        </div>
        <div className="hero-art hero-art-picture" role="img" aria-label={copy.pageText009} style={heroImage ? { backgroundImage: `linear-gradient(180deg, #17111122, #17111177), url("${heroImage}")` } : undefined}>
          <p className="art-caption">{copy.pageText013}</p>
        </div>
        <div className="hero-index"><span>{copy.pageText014}</span><i />{" "}{copy.pageText015}</div>
      </section>

      <section className="intro-section" id="evening">
        <div className="section-index">{copy.pageText016}{" "}<span>{copy.pageText017}</span></div>
        <div className="intro-copy">
          <p className="eyebrow">{copy.introRibbon}</p>
          <h2>{settings?.subtitle ?? copy.introTitle}</h2>
          <p>{settings?.description ?? copy.intro}</p>
        </div>
        <div className="intro-note"><span>{copy.pageText018}<br />{copy.pageText019}</span><i>{copy.pageText020}</i><small>{copy.pageText021}<br />{copy.pageText022}</small></div>
      </section>

      <section className="details-section" id="details">
        <div className="details-heading">
          <div className="section-index">{copy.pageText023}{" "}<span>{copy.pageText024}</span></div>
          <h2>{copy.detailsTitle}</h2>
        </div>
        <div className="detail-list">
          <article><span className="detail-number">{copy.pageText025}</span><div><h3>{copy.when}</h3><p>{date ?? "Data i godzina zostaną ogłoszone."}</p></div><b>{copy.pageText026}</b></article>
          <article><span className="detail-number">{copy.pageText027}</span><div><h3>{copy.where}</h3><p>{[settings?.venue_name, settings?.venue_address].filter(Boolean).join(" · ") || "Miejsce wydarzenia zostanie ogłoszone."}</p></div><b>{copy.pageText028}</b></article>
          <article><span className="detail-number">{copy.pageText029}</span><div><h3>{copy.entry}</h3><p>{price == null ? "Cena biletu zostanie podana wkrótce." : `Bilet indywidualny ${pln(price)}${settings?.group_enabled ? ` · grupa ${settings.discount_threshold} osób: ${pln(settings.discount_amount_cents)} zniżki na osobę` : ""}`}</p></div><b>{copy.pageText030}</b></article>
        </div>
      </section>

      {copy.program && <section className="intro-section" id="program"><div className="intro-copy"><h2>{copy.programTitle}</h2><p style={{ whiteSpace: "pre-wrap" }}>{copy.program}</p></div></section>}
      {settings?.group_enabled && copy.groups && <section className="intro-section" id="groups"><div className="intro-copy"><h2>{copy.groupsTitle}</h2><p style={{ whiteSpace: "pre-wrap" }}>{copy.groups}</p></div></section>}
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
        <p className="footer-bottom">{copy.pageText043}{" "}{new Date().getFullYear()} {settings?.event_name ?? "Hollywood Gala"}{copy.pageText044}</p>
      </footer>
    </main>
  );
}
