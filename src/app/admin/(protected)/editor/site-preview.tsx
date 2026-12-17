"use client";

import { useEffect, useRef, useState } from "react";
import type { defaultCopy } from "@/lib/customization";

export function SitePreview({ copy, section }: { copy: typeof defaultCopy; section: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"desktop" | "mobile">("desktop");
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(320);
  const baseWidth = mode === "desktop" ? 1280 : 390;
  const baseHeight = mode === "desktop" ? 820 : 760;
  const scale = Math.min(1, width / baseWidth);
  function publish() {
    frame.current?.contentWindow?.postMessage({ type: "gala-preview", copy, section }, window.location.origin);
  }
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const ready = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow && event.data?.type === "gala-preview-ready") publish();
    };
    window.addEventListener("message", ready);
    publish();
    return () => window.removeEventListener("message", ready);
  }, [copy, section, mode]);
  useEffect(() => {
    if (!expanded) return;
    const close = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setExpanded(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [expanded]);
  return <aside className={expanded ? "editor-preview preview-expanded" : "editor-preview"} aria-label="Podgląd strony">
    <div className="preview-toolbar">
      <p className="admin-kicker">PODGLĄD NA ŻYWO</p>
      <div className="preview-actions">
        <button type="button" aria-pressed={mode === "desktop"} onClick={() => setMode("desktop")}>Komputer</button>
        <button type="button" aria-pressed={mode === "mobile"} onClick={() => setMode("mobile")}>Telefon</button>
        <button type="button" onClick={() => setExpanded(!expanded)}>{expanded ? "Zamknij" : "Powiększ"}</button>
      </div>
    </div>
    <div className="preview-frame-host" ref={host}>
      <div className="preview-frame-window" style={{ width: baseWidth * scale, height: baseHeight * scale }}>
        <iframe ref={frame} title="Podgląd strony na żywo" src="/podglad-strony" onLoad={publish}
          style={{ width: baseWidth, height: baseHeight, transform: `scale(${scale})` }} />
      </div>
    </div>
    <small>Podgląd pokazuje edytowane napisy. Dane wydarzenia pochodzą z zapisanych ustawień.</small>
  </aside>;
}
