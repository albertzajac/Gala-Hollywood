"use client";

import { useEffect, useState } from "react";
import { SiteContent, type PublicEventSettings } from "../site-content";
import { defaultCopy } from "@/lib/customization";

export function PreviewReceiver({ settings, initialCopy }: {
  settings: PublicEventSettings | null; initialCopy: typeof defaultCopy;
}) {
  const [copy, setCopy] = useState(initialCopy);
  const [section, setSection] = useState("home");
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if (event.data?.type === "gala-preview" && event.data.copy && typeof event.data.copy === "object") {
        setCopy({ ...defaultCopy, ...event.data.copy });
        if (typeof event.data.section === "string") setSection(event.data.section);
      }
    }
    window.addEventListener("message", receive);
    if (window.parent !== window) window.parent.postMessage({ type: "gala-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    document.getElementById(section)?.scrollIntoView({ behavior: "instant" });
  }, [section, copy.moduleGame, copy.moduleCountdown, copy.moduleTerms]);
  return <div inert><SiteContent settings={settings} copy={copy} /></div>;
}
