"use client";

import { useEffect, useState } from "react";
import type { defaultCopy } from "@/lib/customization";

export function EventCountdown({ startsAt, copy }: {
  startsAt: string | null; copy: typeof defaultCopy;
}) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    const target = startsAt ? Date.parse(startsAt) : NaN;
    if (!Number.isFinite(target)) { setSeconds(null); return; }
    const update = () => setSeconds(Math.max(0, Math.ceil((target - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [startsAt]);
  const values = seconds === null ? [] : [
    [Math.floor(seconds / 86400), copy.countdownDays],
    [Math.floor(seconds / 3600) % 24, copy.countdownHours],
    [Math.floor(seconds / 60) % 60, copy.countdownMinutes],
    [seconds % 60, copy.countdownSeconds],
  ] as const;
  return <section className="gala-countdown" id="countdown" aria-labelledby="countdown-title">
    <p className="eyebrow">{copy.countdownKicker}</p>
    <h2 id="countdown-title">{copy.countdownTitle}</h2>
    {seconds === null ? <p>{copy.countdownPending}</p> : seconds === 0 ? <p>{copy.countdownStarted}</p> :
      <div className="countdown-units" role="timer" aria-label={copy.countdownTitle}>
        {values.map(([value, unit], index) => <div key={index}><strong>{String(value).padStart(2, "0")}</strong><span>{unit}</span></div>)}
      </div>}
    <p className="countdown-farewell">{copy.countdownFarewell}</p>
  </section>;
}
