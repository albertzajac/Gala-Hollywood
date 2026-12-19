"use client";

import { useState, type ReactNode } from "react";
import { defaultCopy } from "@/lib/customization";

const chapters: Array<{ id: string; title: string; key?: string }> = [
  { id: "home", title: "Nagłówek i strona główna" },
  { id: "evening", title: "Opis wydarzenia" },
  { id: "details", title: "Szczegóły, plan i grupy" },
  { id: "registration", title: "Zapisy i formularz" },
  { id: "countdown", title: "Odliczanie" },
  { id: "game", title: "Gra Ucieczka przed paparazzi" },
  { id: "legal", title: "Regulamin i prywatność" },
  { id: "contact", title: "Stopka i organizatorzy" },
  { id: "home", title: "Pozostałe napisy", key: "other" },
];

function chapterFor(key: string) {
  if (key.startsWith("module")) return "";
  if (["pageText010", "pageText011", "pageText012", "pageText013", "pageText014", "pageText015",
    "pageText017", "pageText018", "pageText019", "pageText020", "pageText021", "pageText022", "pageText029", "pageText030",
    "formText070", "when", "where"].includes(key)) return "";
  if (key.startsWith("game")) return "game";
  if (key.startsWith("countdown")) return "countdown";
  if (key.startsWith("formText")) return "registration";
  if (key.startsWith("pageText")) {
    const n = Number(key.slice(8));
    if (n <= 15) return "home";
    if (n <= 22) return "evening";
    if (n <= 30) return "details";
    if (n <= 32) return "registration";
    if (n === 34) return "registration";
    if (n <= 36) return "legal";
    return "contact";
  }
  if (["ribbon", "brand", "brandSmall", "register", "info", "about", "navEvening", "navDetails", "navContact"].includes(key)) return "home";
  if (["introRibbon", "introTitle", "intro"].includes(key)) return "evening";
  if (["detailsTitle", "when", "where", "entry", "discountTitle", "programTitle", "program", "programPending", "groupsTitle", "groups", "dresscodeTitle", "dresscode", "djTitle", "djName", "mapTitle", "mapLink", "mapLabel"].includes(key)) return "details";
  if (["registrationTitle", "closedTitle", "registrationIntro"].includes(key)) return "registration";
  if (["rules", "privacy", "terms"].includes(key)) return "legal";
  if (["organizersTitle", "organizers", "contact"].includes(key)) return "contact";
  return "other";
}

export function SiteTextChapters({ copy, labels, onChange, onSection, organizerUpload }: {
  copy: typeof defaultCopy; labels: Record<string, string>;
  onChange: (key: string, value: string) => void; onSection: (section: string) => void;
  organizerUpload: ReactNode;
}) {
  const [open, setOpen] = useState("home");
  const [search, setSearch] = useState("");
  const entries = Object.entries(copy);
  return <section className="admin-edit-card settings-section">
    <h2>Treści strony</h2>
    <label className="chapter-search">Szukaj napisu<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Np. wynik, gra, zapisy" /></label>
    <div className="text-chapters">
      {chapters.map(chapter => {
        const id = chapter.key ?? chapter.id;
        const fields = entries.filter(([key, value]) => chapterFor(key) === id &&
          (!search.trim() || [key, labels[key] ?? "", value, (defaultCopy as Record<string, string>)[key] ?? ""].join(" ").toLocaleLowerCase("pl").includes(search.trim().toLocaleLowerCase("pl"))));
        if (!fields.length) return null;
        const expanded = search.trim() !== "" || open === id;
        return <div className="text-chapter" key={id}>
          <button type="button" className="chapter-toggle" aria-expanded={expanded} onClick={() => {
            setOpen(expanded ? "" : id); onSection(chapter.id);
          }}>{chapter.title} <span>{fields.length} {expanded ? "−" : "+"}</span></button>
          {expanded && <div className="settings-grid chapter-fields">
            {fields.map(([key, value]) => {
              const fallback = (defaultCopy as Record<string, string>)[key];
              const label = labels[key] ?? (key.startsWith("formText") ? `Formularz · ${fallback || key}`
                : key.startsWith("pageText") ? `Napis strony · ${fallback || key}` : key);
              return <label className="wide" key={key}>{label}
                <textarea rows={value.length > 100 ? 4 : 2} value={value}
                  onFocus={() => onSection(key === "djTitle" || key === "djName" ? "dj" : chapter.id)} onChange={e => onChange(key, e.target.value)} />
              </label>;
            })}
            {id === "contact" && organizerUpload}
          </div>}
        </div>;
      })}
    </div>
  </section>;
}
