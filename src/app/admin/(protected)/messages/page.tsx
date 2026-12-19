import { getAdminSession } from "@/lib/security/admin-session";
import { RetryEmailButton } from "./retry-email-button";

export const dynamic = "force-dynamic";
type PageParams = Promise<Record<string, string | string[] | undefined>>;
type OutboxRow = {
  id: string;
  recipient: string;
  mail_type: string;
  status: string;
  attempts: number;
  resend_id: string | null;
  last_error: string | null;
  result_unknown: boolean;
  queued_at: string;
  last_attempt_at: string | null;
  sent_at: string | null;
};

const mailTypes: Record<string, string> = { registration_confirmation: "Potwierdzenie rejestracji", group_discount: "Zniżka grupowa", organizer_message: "Wiadomość organizacyjna" };
const mailStatuses: Record<string, string> = { pending: "Oczekuje", sending: "Wysyłanie", sent: "Przyjęta przez Resend", failed: "Nieudana", cancelled: "Anulowana" };

export default async function AdminMessagesPage({ searchParams }: { searchParams: PageParams }) {
  const session = await getAdminSession();
  if (!session) return null;
  const params = await searchParams;
  const statusValue = params.status;
  const filter = typeof statusValue === "string" && ["pending", "sending", "sent", "failed", "cancelled"].includes(statusValue) ? statusValue : "";
  let query = session.supabase.from("email_outbox")
    .select("id,recipient,mail_type,status,attempts,resend_id,last_error,result_unknown,queued_at,last_attempt_at,sent_at")
    .order("queued_at", { ascending: false }).limit(200);
  if (filter) query = query.eq("status", filter);
  const { data, error } = await query;
  const rows = (data ?? []) as OutboxRow[];
  const resendConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  const senderConfigured = Boolean(process.env.RESEND_FROM_EMAIL?.trim());

  return (
    <div className="admin-page">
      <header className="admin-page-header"><div><p className="admin-kicker">PANEL ORGANIZATORA / 04</p><h1>Centrum <em>wiadomości.</em></h1><p className="admin-subtitle">Historia wysyłek i ich statusów. „Przyjęta przez Resend” nie oznacza potwierdzenia dostarczenia do skrzynki.</p></div></header>
      <div className={`admin-notice${resendConfigured && senderConfigured ? "" : " error"}`}>
        <strong>Konfiguracja wysyłki</strong>
        <p>Klucz Resend: {resendConfigured ? "ustawiony" : "brak"} · Adres nadawcy: {senderConfigured ? "ustawiony" : "brak"}.</p>
        <p>Sprawdzenie potwierdza obecność ustawień w aplikacji. Błędy przyjęcia przez Resend widać w kolumnie „Ostatni błąd”. Oczekujące wiadomości są ponawiane przez harmonogram Netlify.</p>
      </div>
      <form className="message-filters" action="/admin/messages" method="get"><label>Filtr statusu<select name="status" defaultValue={filter}><option value="">Wszystkie</option><option value="pending">Oczekuje</option><option value="sending">Wysyłanie</option><option value="sent">Przyjęta przez Resend</option><option value="failed">Nieudana</option><option value="cancelled">Anulowana</option></select></label><button className="admin-primary-button" type="submit">FILTRUJ <span>↗</span></button></form>
      {error ? <div className="admin-notice error">Nie udało się pobrać historii wiadomości.</div> : <div className="admin-table-wrap"><table className="admin-table message-table">
        <thead><tr><th>ODBIORCA</th><th>RODZAJ</th><th>STATUS</th><th>PRÓBY</th><th>DATA</th><th>RESEND ID</th><th>OSTATNI BŁĄD</th><th>AKCJA</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td>{row.recipient}</td>
          <td>{mailTypes[row.mail_type] ?? row.mail_type}</td>
          <td><span className={`status-pill ${row.status}`}>{row.result_unknown ? "Wynik nieznany" : mailStatuses[row.status] ?? row.status}</span></td>
          <td>{row.attempts}</td>
          <td>{new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" }).format(new Date(row.sent_at ?? row.last_attempt_at ?? row.queued_at))}</td>
          <td>{row.resend_id ?? "—"}</td>
          <td className="message-error-cell">{row.last_error ?? "—"}</td>
          <td>{row.status === "failed" ? <RetryEmailButton outboxId={row.id} />
            : row.status === "pending" && !row.attempts && !row.result_unknown && !row.resend_id
              ? <RetryEmailButton outboxId={row.id} sendPending /> : "—"}</td>
        </tr>)}</tbody>
      </table>{rows.length === 0 && <p className="admin-empty-state">Nie ma wiadomości dla tego filtra.</p>}</div>}
      {rows.length === 200 && <p className="admin-form-hint">Wyświetlono maksymalnie 200 ostatnich wiadomości. Użyj filtra statusu, aby zawęzić listę.</p>}
    </div>
  );
}
