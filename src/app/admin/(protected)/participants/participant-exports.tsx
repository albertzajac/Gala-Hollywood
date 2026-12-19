"use client";

import { useEffect, useRef, useState } from "react";
import { downloadConsents, ExportError, saveDownload } from "@/lib/exports/consents";
import styles from "./participant-exports.module.css";

type Format = "xlsx" | "csv" | "zip";

function DownloadIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
  </svg>;
}

export function ParticipantExports({ query }: { query: string }) {
  const operation = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState<Format | null>(null);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  useEffect(() => () => operation.current?.abort(), []);

  async function download(format: Format) {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(format);
    setProblem(false);
    setFailed([]);
    setProgress({ done: 0, total: 0 });
    setNotice(format === "zip" ? "Sprawdzam listę zgód…" : "Przygotowuję listę uczestników…");
    try {
      if (format === "zip") {
        const { count, failed } = await downloadConsents(controller.signal, (done, total) => {
          setProgress({ done, total });
          setNotice("Przygotowuję zgody · " + done + " z " + total);
        });
        setFailed(failed);
        setProblem(Boolean(failed.length));
        setNotice(!count ? "Brak przesłanych zgód w aktywnych zgłoszeniach."
          : failed.length ? "ZIP jest niepełny. Zapisano " + count + " z " + (count + failed.length) + " zgód."
          : count === 1 ? "ZIP gotowy. Zapisano jedną zgodę." : "ZIP gotowy. Zapisano wszystkie zgody (" + count + ").");
      } else {
        const params = new URLSearchParams(query);
        params.set("format", format);
        const response = await fetch("/api/admin/export?" + params, { cache: "no-store", signal: controller.signal });
        if (!response.ok) {
          const message = (await response.json().catch(() => null))?.error;
          throw new ExportError(message || "Nie udało się przygotować listy.");
        }
        const file = await response.blob();
        if (!file.size || !file.type.startsWith(format === "xlsx" ? "application/vnd.openxmlformats-" : "text/csv")) throw Error();
        saveDownload(file, "gala-hollywood-uczestnicy." + format);
        setNotice("");
      }
    } catch (error) {
      const cancelled = controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError");
      setProblem(!cancelled);
      setNotice(cancelled ? "Anulowano pobieranie." : error instanceof ExportError ? error.message
        : "Nie udało się przygotować pliku. Sprawdź połączenie i spróbuj ponownie.");
    } finally {
      operation.current = null;
      setBusy(null);
    }
  }

  return <section className={styles.exports} aria-label="Pobieranie danych">
    <div className={styles.actions}>
      <button type="button" disabled={!!busy} onClick={() => download("xlsx")} title="Sformatowany arkusz z filtrami">
        <DownloadIcon />Excel
      </button>
      <button type="button" disabled={!!busy} onClick={() => download("csv")}><DownloadIcon />CSV</button>
      <button type="button" className={styles.consents} disabled={!!busy} onClick={() => download("zip")}>
        <DownloadIcon />Pobierz wszystkie zgody <span>ZIP</span>
      </button>
    </div>
    <p className={styles.hint}>Excel i CSV uwzględniają filtry. ZIP obejmuje wszystkie aktywne zgłoszenia z plikiem.</p>
    <div role="status" aria-live="polite" className={problem ? styles.error : styles.status}>
      {notice}
    </div>
    {busy === "zip" && <div className={styles.progress}>
      <progress aria-label="Pakowanie zgód" value={progress.total ? progress.done : undefined} max={progress.total || 1} />
      <button type="button" onClick={() => operation.current?.abort()}>Anuluj</button>
    </div>}
    {failed.length > 0 && <details className={styles.failed} open>
      <summary>Pominięte zgody ({failed.length})</summary>
      <ul>{failed.map((name, i) => <li key={i}>{name}</li>)}</ul>
      <p>Spróbuj pobrać te pliki z kart uczestników.</p>
    </details>}
  </section>;
}
