"use client";
import { defaultCopy } from "@/lib/customization";

export function SitePreview({ copy }: { copy: typeof defaultCopy }) {
  return <aside className="editor-preview" aria-label="Podgląd strony">
    <p className="admin-kicker">PODGLĄD NA ŻYWO</p>
    <div className="preview-screen">
      <div className="preview-header"><strong>{copy.brand}</strong>{copy.moduleCta !== "false" && <span>{copy.register} ↗</span>}</div>
      <div className="preview-hero"><small>{copy.ribbon}</small><h2>{copy.brand}</h2><p>{copy.introTitle}</p>{copy.moduleCta !== "false" && <b style={{ padding: "10px 14px", fontSize: 13 }}>{copy.register} ↗</b>}</div>
      <div className="preview-section"><small>{copy.introRibbon}</small><h3>{copy.introTitle}</h3><p>{copy.intro}</p></div>
      {copy.program && <div className="preview-section"><h3>{copy.programTitle}</h3><p>{copy.program}</p></div>}
      {copy.groups && <div className="preview-section"><h3>{copy.groupsTitle}</h3><p>{copy.groups}</p></div>}
      <div className="preview-section"><h3>{copy.registrationTitle}</h3><p>{copy.registrationIntro}</p></div>
      {copy.moduleCountdown !== "false" && <div className="preview-section"><h3>{copy.countdownTitle}</h3><p>00 · 00 · 00 · 00</p></div>}
      {copy.moduleGame !== "false" && <div className="preview-section"><h3>{copy.gameTitle}</h3><p>{copy.gameIntro}</p></div>}
      {copy.organizers && <div className="preview-section"><h3>{copy.organizersTitle}</h3>{copy.organizers.split("\n").filter(x => /^https:\/\//i.test(x.trim())).map(x => <img key={x} src={x.trim()} alt="" />)}</div>}
    </div>
    <small>Podgląd treści i układu. Dane wydarzenia mogą różnić się od podglądu.</small>
  </aside>;
}
