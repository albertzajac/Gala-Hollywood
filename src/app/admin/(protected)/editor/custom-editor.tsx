"use client";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { defaultCopy, defaultTemplate, type CustomConfig } from "@/lib/customization";
import { SitePreview } from "./site-preview";
import { SiteTextChapters } from "./site-text-chapters";
import { Broadcast } from "./broadcast";

const initial = {
  minAge: 1, maxAge: 120, autoEmail: true, site: { ...defaultCopy },
  confirmation: { ...defaultTemplate },
  followup: { ...defaultTemplate, subject: "Informacje — {{event}}", heading: "Informacje organizacyjne" },
  discount: { ...defaultTemplate, subject: "Zniżka grupowa — {{event}}", heading: "Zniżka grupowa", body: "Cześć {{name}}! Twoja grupa otrzymała zniżkę {{discount}}. Kwota: {{amount}}." },
};
type Config = typeof initial;
const labels: Record<string, string> = {
  ribbon: "Napis nad tytułem", brand: "Nazwa w nagłówku", brandSmall: "Podpis marki",
  navEvening: "Menu wydarzenia", navDetails: "Menu szczegółów", navContact: "Menu kontaktu",
  register: "Przycisk zapisów", info: "Przycisk informacji", about: "Link o wydarzeniu",
  introRibbon: "Napis sekcji wydarzenia", introTitle: "Tytuł sekcji wydarzenia", intro: "Opis wydarzenia",
  detailsTitle: "Tytuł szczegółów", when: "Kiedy", where: "Gdzie", entry: "Bilet indywidualny", discountTitle: "Zniżka grupowa",
  programTitle: "Tytuł planu", program: "Plan imprezy", groupsTitle: "Tytuł zapisów grupowych",
  programPending: "Informacja o planie przed ogłoszeniem", dresscodeTitle: "Tytuł sekcji stroju", dresscode: "Opis stroju / dress code (puste pole ukrywa sekcję)",
  djTitle: "Tytuł sekcji DJ", djName: "Nazwa DJ-a (puste pole ukrywa sekcję)",
  mapTitle: "Tytuł mapy", mapLink: "Tekst przycisku dojazdu", mapLabel: "Opis mapy dla czytników ekranu",
  groups: "Wyjaśnienie grup", registrationTitle: "Tytuł zapisów", closedTitle: "Tytuł zamkniętych zapisów",
  registrationIntro: "Opis nad zapisami", organizersTitle: "Tytuł organizatorów",
  organizers: "Logotypy organizatorów — adresy HTTPS, po jednym w linii",
  contact: "Kontakt", rules: "Zasady", privacy: "Prywatność", terms: "Regulamin",
  countdownTitle: "Tytuł odliczania", countdownPending: "Brak terminu", countdownStarted: "Po rozpoczęciu wydarzenia",
  gameTitle: "Nazwa gry", gameIntro: "Opis gry", gameStart: "Przycisk startu gry", gameRestart: "Przycisk ponownej gry",
  gameScore: "Etykieta wyniku", gameHelp: "Instrukcja gry", gameOver: "Koniec gry", gameLeft: "Sterowanie w lewo",
  gameJump: "Sterowanie skokiem", gameRight: "Sterowanie w prawo",
  gameKicker: "Napis nad grą", gameResume: "Przycisk wznowienia",
  countdownKicker: "Napis nad odliczaniem", countdownDays: "Dni", countdownHours: "Godziny",
  countdownMinutes: "Minuty", countdownSeconds: "Sekundy",
  gameCoins: "Etykieta monet", gameLevel: "Etykieta poziomu", gameBest: "Etykieta rekordu",
  gamePause: "Przycisk pauzy", gameRewards: "Opis punktacji gry",
  gameFlight: "Nazwa efektu lotu", gameShield: "Nazwa tarczy", gameMagnet: "Nazwa magnesu",
  gameSlow: "Nazwa spowolnienia", gameDouble: "Nazwa podwójnych punktów", gamePowerHelp: "Opis kolorowych monet",
};
const modules = [["moduleCta", "Duży przycisk zapisów"], ["moduleCountdown", "Odliczanie do gali"], 
  ["moduleTerms", "Regulamin i jego akceptacja"], ["moduleRules", "Zasady zapisów na stronie"], ["modulePrivacyPublic", "Informacja o prywatności w stopce i sekcji dokumentów"],
  ["modulePrivacyForm", "Treść informacji o prywatności w formularzu"],
  ["modulePrivacyAcknowledgement", "Pole potwierdzenia zapoznania się z informacją o danych"],
  ["moduleMinorConsentOnSite", "Możliwość dostarczenia zgody opiekuna na miejscu"]] as const;
const mailLabels: Record<string, string> = { subject: "Temat", heading: "Nagłówek", body: "Treść",
  image: "Adres HTTPS grafiki", accent: "Kolor (np. #8c6437)", footer: "Podpis" };
export function CustomEditor() {
  const [config, setConfig] = useState<Config>(initial);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [deliveryNotice, setDeliveryNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"site" | "mail" | "age" | "modules">("site");
  const [previewSection, setPreviewSection] = useState("home");
  async function uploadImage(file: File | undefined, target: "confirmation" | "followup" | "discount" | "organizers") {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 20 * 1024 * 1024) {
      setNotice("Wybierz JPG, PNG lub WebP do 20 MB."); return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/admin/assets/upload-ticket", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, sizeBytes: file.size }) });
      const ticket = await r.json(); if (!r.ok) throw Error(ticket.error);
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) throw Error("Brak konfiguracji grafik.");
      const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error } = await client.storage.from("event-assets").uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type, upsert: false });
      if (error) throw Error("Nie udało się przesłać grafiki.");
      const image = client.storage.from("event-assets").getPublicUrl(ticket.path).data.publicUrl;
      setConfig(c => target === "organizers" ? { ...c, site: { ...c.site, organizers: [c.site.organizers, image].filter(Boolean).join("\n") } }
        : { ...c, [target]: { ...c[target], image } });
      setNotice("Grafika dodana. Zapisz ustawienia.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Błąd grafiki."); } finally { setBusy(false); }
  }
  useEffect(() => { fetch("/api/admin/customization").then(async r => {
    if (!r.ok) throw Error(); return await r.json() as CustomConfig;
  }).then(c => setConfig({ ...initial, ...c,
    site: Object.fromEntries(Object.entries(initial.site).map(([key, fallback]) => [key, (c.site as Record<string, string> | undefined)?.[key] ?? fallback])) as typeof initial.site,
    confirmation: { ...initial.confirmation, ...c.confirmation }, followup: { ...initial.followup, ...c.followup }, discount: { ...initial.discount, ...c.discount } }))
    .catch(() => setNotice("Nie można pobrać ustawień.")).finally(() => setReady(true)); }, []);
  async function save() {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/customization", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(config) });
      const b = await r.json(); if (!r.ok) throw Error(b.error);
      setNotice("Zapisano ustawienia.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Błąd zapisu."); } finally { setBusy(false); }
  }
  async function send() {
    if (busy) return;
    if (!window.confirm("Wysłać zapisany szablon do " + email + "?")) return;
    setBusy(true);
    setDeliveryNotice("Trwa wysyłka…");
    try {
      const r = await fetch("/api/admin/send-message", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const b = await r.json(); if (!r.ok) throw Error(b.error);
      setDeliveryNotice(b.accepted ? "Resend przyjął wiadomość do wysyłki."
        : "Wiadomość jest w kolejce. Sprawdź jej status przed ponowną wysyłką.");
      setEmail("");
    } catch (e) { setDeliveryNotice(e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError)
      ? e.message : "Brak odpowiedzi. Sprawdź status przed ponowną wysyłką."); } finally { setBusy(false); }
  }
  return <div className="admin-page"><header className="admin-page-header"><div><p className="admin-kicker">PANEL ORGANIZATORA</p><h1>Treści i <em>e-maile.</em></h1></div></header>
    <div className="editor-tabs" role="tablist" aria-label="Ustawienia treści">
      {([["site", "Wygląd i treści strony"], ["modules", "Moduły strony"], ["mail", "E-maile"], ["age", "Wiek uczestników"]] as const).map(([key, title]) =>
        <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{title}</button>)}
    </div>
    <div className="settings-form">
      <div hidden={tab !== "modules"}><section className="admin-edit-card settings-section"><h2>Moduły strony</h2>
        <p>Włącz lub wyłącz elementy strony i zapisz ustawienia. Informacja o prywatności i jej potwierdzenie w formularzu mają osobne przełączniki.</p>
        <fieldset style={{border:"1px solid currentColor",borderRadius:12,padding:"12px 16px",margin:"16px 0",minWidth:0}}>
          <legend>Gry na stronie</legend>
          <label className="settings-check"><input type="checkbox" checked={config.site.moduleGame !== "false"}
            onChange={e => setConfig({...config,site:{...config.site,moduleGame:String(e.target.checked)}})} /> Pokaż sekcję gier</label>
          <div style={{paddingLeft:20,opacity:config.site.moduleGame==="false"?.6:1}}>
            {([["moduleGameClassic","Ucieczka przed paparazzi"],["moduleGameDubler","Dubler"],["moduleGameNegative","Negatyw 3D"]] as const).map(([key,title]) =>
              <label className="settings-check" key={key}><input type="checkbox" disabled={config.site.moduleGame==="false"} checked={config.site[key]!=="false"}
                onChange={e => setConfig({...config,site:{...config.site,[key]:String(e.target.checked)}})} /> {title}</label>)}
          </div>
          <small>{config.site.moduleGame==="false"?"Sekcja jest ukryta. Wybór gier zostanie zachowany.":config.site.moduleGameClassic==="false" && config.site.moduleGameDubler==="false" && config.site.moduleGameNegative==="false"?"Nie wybrano żadnej gry. Sekcja będzie ukryta.":"Goście zobaczą najpierw pierwszą zaznaczoną grę."}</small>
        </fieldset>
        {modules.map(([key, title]) => <label className="settings-check" key={key}><input type="checkbox" checked={config.site[key] !== "false"}
          onChange={e => setConfig({ ...config, site: { ...config.site, [key]: String(e.target.checked) } })} /> {title}</label>)}
      </section></div>
      <div hidden={tab !== "age"}><section className="admin-edit-card settings-section"><h2>Wiek uczestników</h2><div className="settings-grid">
        <label>Minimalny wiek<input type="number" min={1} max={120} value={config.minAge} onChange={e => setConfig({ ...config, minAge: Number(e.target.value) })} /></label>
        <label>Maksymalny wiek<input type="number" min={1} max={120} value={config.maxAge} onChange={e => setConfig({ ...config, maxAge: Number(e.target.value) })} /></label>
      </div></section></div>
      <div hidden={tab !== "site"} className="editor-site-layout"><div>
      <SiteTextChapters copy={config.site} labels={labels} onSection={setPreviewSection}
        onChange={(key, value) => setConfig(c => ({ ...c, site: { ...c.site, [key]: value } }))}
        organizerUpload={<label className="wide">Dodaj logo organizatora<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e => { void uploadImage(e.target.files?.[0], "organizers"); e.target.value = ""; }} /></label>} />
      </div><SitePreview copy={config.site} section={previewSection} /></div>
      <div hidden={tab !== "mail"}>
      <section className="admin-edit-card settings-section"><h2>Wysyłanie maili</h2>
        <label className="settings-check"><input type="checkbox" checked={config.autoEmail} onChange={e => setConfig({ ...config, autoEmail: e.target.checked })} /> Wyślij pierwszy mail automatycznie po zapisie</label>
        <p>Zmienne treści: {"{{name}}, {{event}}, {{amount}}, {{discount}}"}</p>
        {(["confirmation", "followup", "discount"] as const).map(kind => <div key={kind}><h3>{kind === "confirmation" ? "Potwierdzenie" : kind === "discount" ? "Zniżka grupowa" : "Kolejny mail"}</h3>
          <label>Prześlij grafikę maila<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e => { void uploadImage(e.target.files?.[0], kind); e.target.value = ""; }} /></label>
          <div className="settings-grid">{Object.entries(config[kind]).map(([key, value]) => <label className="wide" key={key}>{mailLabels[key] ?? key}
            <textarea rows={key === "body" ? 5 : 2} value={value} onChange={e => setConfig({ ...config, [kind]: { ...config[kind], [key]: e.target.value } })} /></label>)}</div>
          <div style={{ border: "1px solid " + (config[kind].accent || "#8c6437"), padding: 18, margin: "16px 0" }}>
            {/^https:\/\//i.test(config[kind].image) && <img src={config[kind].image} alt="" style={{ maxWidth: "100%", maxHeight: 160 }} />}
            <h3>{config[kind].heading}</h3><p style={{ whiteSpace: "pre-wrap" }}>{config[kind].body}</p><small>{config[kind].footer}</small>
          </div></div>)}
      </section>
      </div>
      {notice && <p role="status" className="admin-notice">{notice}</p>}
      <button className="admin-primary-button" disabled={!ready || busy} onClick={save}>ZAPISZ USTAWIENIA</button>
      <div hidden={tab !== "mail"}><section className="admin-edit-card settings-section"><h2>Wiadomość na jeden adres</h2>
        <p>Najpierw zapisz szablon „Kolejny mail”. Po potwierdzeniu rozpoczniemy wysyłkę.</p>
        <label>Adres odbiorcy<input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <button type="button" className="admin-outline-button" disabled={busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)} onClick={send}>WYŚLIJ</button>
        {deliveryNotice && <p className="admin-notice" role="status">{deliveryNotice} <a href="/admin/messages">Centrum wiadomości</a></p>}
      </section>
      {ready && tab === "mail" && <Broadcast template={config.followup} busy={busy} setBusy={setBusy} />}
      </div>
    </div></div>;
}
