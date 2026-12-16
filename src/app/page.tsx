import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RegistrationForm } from "./registration-form";

export const dynamic = "force-dynamic";

type PublicEventSettings = {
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
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function publicImageUrl(path: string | null) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !path) return undefined;
  const safePath = path.split("/").filter(Boolean).map((part) => encodeURIComponent(part)).join("/");
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/event-assets/${safePath}`;
}

async function getEventSettings(): Promise<PublicEventSettings | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("public_event_settings");
  if (error || !data || typeof data !== "object") return null;
  return data as PublicEventSettings;
}

export default async function HomePage() {
  const settings = await getEventSettings();
  const [headingFirst, ...headingRest] = (settings?.event_name ?? "Hollywood Gala").split(/\s+/);
  const date = formattedDate(settings?.starts_at ?? null);
  const price = settings?.individual_price_cents;
  const heroImage = publicImageUrl(settings?.hero_image_path ?? null);
  const canRegister = Boolean(settings?.registrations_open && price !== null && settings?.starts_at
    && settings?.venue_name?.trim() && settings?.venue_address?.trim()
    && settings?.terms_text?.trim() && settings?.privacy_text?.trim());

  return (
    <main>
      <header className="site-header">
        <Link className="wordmark" href="#home" aria-label="Hollywood Gala — strona główna">
          <span className="wordmark-small">wieczór wielkiego kina</span>
          <span>HOLLYWOOD <i>GALA</i></span>
        </Link>
        <nav aria-label="Nawigacja główna">
          <a href="#evening">WIECZÓR</a>
          <a href="#details">SZCZEGÓŁY</a>
          <a href="#contact">KONTAKT</a>
        </nav>
        <a className="header-cta" href={settings?.registrations_open ? "#registration" : "#details"}>
          {settings?.registrations_open ? "ZAPISY" : "INFORMACJE"}
          <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span /> WIECZÓR, KTÓRY ZOSTAJE W PAMIĘCI</p>
          <h1>{headingFirst}<br /><em>{headingRest.join(" ") || "Gala"}</em></h1>
          <p className="hero-intro">{settings?.subtitle ?? "Blask wielkiego ekranu. Magia jednej nocy."}</p>
          <div className="hero-actions">
            {settings?.registrations_open ? (
              <a className="button button-gold" href="#registration">Zarezerwuj miejsce <span>↗</span></a>
            ) : (
              <a className="button button-gold" href="#details">Poznaj szczegóły <span>↗</span></a>
            )}
            <a className="text-link" href="#evening">O wydarzeniu <span>↓</span></a>
          </div>
          <div className="hero-meta" aria-label="Termin i miejsce wydarzenia">
            <div><span>DATA</span><strong>{date ?? "Wkrótce"}</strong></div>
            <div><span>MIEJSCE</span><strong>{settings?.venue_name ?? "Szczegóły wkrótce"}</strong></div>
          </div>
        </div>
        <div className="hero-art" role="img" aria-label="Kadr w stylistyce klasycznej premiery filmowej" style={heroImage ? { backgroundImage: `linear-gradient(180deg, #17111133, #17111199), url("${heroImage}")`, backgroundPosition: "center", backgroundSize: "cover" } : undefined}>
          <div className="art-halo" />
          <div className="art-curtain art-curtain-left" />
          <div className="art-curtain art-curtain-right" />
          <div className="art-frame"><span>AN EVENING<br />IN THE<br /><b>SPOTLIGHT</b></span></div>
          <div className="art-steps"><i /><i /><i /><i /><i /></div>
          <p className="art-caption">EST. FOR ONE NIGHT</p>
        </div>
        <div className="hero-index"><span>01</span><i /> HOLLYWOOD / POLSKA</div>
      </section>

      <section className="intro-section" id="evening">
        <div className="section-index">01 <span>O WIECZORZE</span></div>
        <div className="intro-copy">
          <p className="eyebrow">ŚWIATŁA GAŚNĄ. HISTORIA ZACZYNA SIĘ.</p>
          <h2>{settings?.subtitle ?? "Jedna noc. Wielki ekran. Wspomnienia, które zostaną z nami."}</h2>
          <p>{settings?.description ?? "Przygotowujemy wieczór inspirowany złotą erą kina — z czerwonym dywanem, muzyką i elegancją dawnych premier. Pełny opis wydarzenia pojawi się tutaj."}</p>
        </div>
        <div className="intro-note"><span>HOLLYWOOD<br />GALA</span><i>✳</i><small>WIECZÓR<br />WIELKIEGO KINA</small></div>
      </section>

      <section className="details-section" id="details">
        <div className="details-heading">
          <div className="section-index">02 <span>W TWOIM KALENDARZU</span></div>
          <h2>Wszystko,<br /><em>co warto wiedzieć.</em></h2>
        </div>
        <div className="detail-list">
          <article><span className="detail-number">01</span><div><h3>Kiedy</h3><p>{date ?? "Data i godzina zostaną ogłoszone."}</p></div><b>✳</b></article>
          <article><span className="detail-number">02</span><div><h3>Gdzie</h3><p>{[settings?.venue_name, settings?.venue_address].filter(Boolean).join(" · ") || "Miejsce wydarzenia zostanie ogłoszone."}</p></div><b>✳</b></article>
          <article><span className="detail-number">03</span><div><h3>Wejście</h3><p>{price == null ? "Cena biletu zostanie podana wkrótce." : `Bilet indywidualny ${pln(price)}${settings?.group_enabled ? ` · grupa ${settings.discount_threshold} osób: ${pln(settings.discount_amount_cents)} zniżki na osobę` : ""}`}</p></div><b>✳</b></article>
        </div>
      </section>

      <section className="registration-strip" id="registration">
        <div><p className="eyebrow">TWOJE MIEJSCE CZEKA</p><h2>{settings?.registrations_open ? "Dołącz do nas." : "Kurtyna wkrótce w górę."}</h2></div>
        {canRegister ? (
          <p className="setup-note">Zarejestruj się indywidualnie lub dołącz do grupy. Liczba miejsc jest sprawdzana przy każdym zapisie.</p>
        ) : settings?.registrations_open ? (
          <p className="setup-note">Trwa przygotowanie informacji wydarzenia. Formularz pojawi się, gdy konfiguracja będzie kompletna.</p>
        ) : (
          <p className="setup-note">{settings?.announcement ?? "Zapisy jeszcze nie zostały otwarte. Wróć wkrótce po nowe informacje."}</p>
        )}
      </section>

      {canRegister && settings && <section className="registration-form-section"><RegistrationForm settings={settings} /></section>}

      <section className="legal-section" aria-label="Regulamin i prywatność">
        <details id="rules"><summary>Zasady rejestracji</summary><p>{settings?.registration_rules_text ?? "Zasady zapisów zostaną opublikowane przed otwarciem rejestracji."}</p></details>
        <details id="privacy"><summary>Informacja o prywatności</summary><p>{settings?.privacy_text ?? "Informacja o prywatności zostanie opublikowana przed otwarciem rejestracji."}</p></details>
        <details id="terms"><summary>Regulamin</summary><p>{settings?.terms_text ?? "Regulamin zostanie opublikowany przed otwarciem rejestracji."}</p></details>
      </section>

      <footer id="contact">
        <div className="footer-mark">HOLLYWOOD <i>GALA</i></div>
        <div className="footer-contact">
          <span>KONTAKT</span>
          {settings?.contact_email ? <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a> : <p>Dane kontaktowe wkrótce</p>}
        </div>
        <div className="footer-legal">
          <a href="#privacy">Prywatność</a>
          <a href="#terms">Regulamin</a>
        </div>
        <p className="footer-bottom">© {new Date().getFullYear()} {settings?.event_name ?? "Hollywood Gala"}. WSZELKIE PRAWA ZASTRZEŻONE.</p>
      </footer>
    </main>
  );
}
