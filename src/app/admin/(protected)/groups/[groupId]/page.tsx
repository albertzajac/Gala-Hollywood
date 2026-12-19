import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/security/admin-session";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ groupId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
type GroupRow = { group_id: string; group_name: string; active_count: number; group_limit: number; open_places: number; status: string; discount_eligible: boolean; people_missing_for_discount: number; discount_amount_cents: number };
type RegistrationRow = { registration_id: string; first_name: string; last_name: string; email: string; parish_name: string; age: number; amount_due_cents: number; payment_status: string; registered_at: string; has_minor_document: boolean; total_count: number };
type DiscountEvent = { event_id: string; occurrence: number; threshold_at_event: number; discount_at_event_cents: number; started_at: string; ended_at: string | null; grants_count: number; sent_messages_count: number; failed_messages_count: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money = (cents: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);

export default async function GroupDetailsPage({ params, searchParams }: Context) {
  const [{ groupId }, query, session] = await Promise.all([params, searchParams, getAdminSession()]);
  if (!UUID.test(groupId)) notFound();
  if (!session) return null;
  const currentPage = Math.max(1, Math.min(10, Number.parseInt(typeof query.page === "string" ? query.page : "1", 10) || 1));
  const [{ data: groups, error: groupError }, { data: members, error: membersError }, { data: history, error: historyError }] = await Promise.all([
    session.supabase.rpc("admin_group_overview", { p_search: null }),
    session.supabase.rpc("admin_list_registrations", {
      p_search: null, p_status: "confirmed", p_registration_type: "group", p_payment_status: null, p_missing_consent: false,
      p_group_id: groupId, p_sort: "name", p_direction: "asc", p_limit: 100, p_offset: (currentPage - 1) * 100,
    }),
    session.supabase.rpc("admin_group_discount_history", { p_group_id: groupId }),
  ]);
  const group = ((groups ?? []) as GroupRow[]).find((row) => row.group_id === groupId);
  if (!group || groupError) notFound();
  const memberRows = (members ?? []) as RegistrationRow[];
  const { data: pledged, error: pledgeError } = memberRows.length ? await session.supabase.from("registrations")
    .select("id").in("id", memberRows.map(row => row.registration_id)).not("minor_consent_on_site_at", "is", null)
    : { data: [], error: null };
  const pledgedIds = new Set((pledged ?? []).map(row => row.id as string));
  const total = Number(memberRows[0]?.total_count ?? group.active_count);
  const pageCount = Math.max(1, Math.ceil(total / 100));
  const events = (history ?? []) as DiscountEvent[];
  return (
    <div className="admin-page">
      <div className="admin-breadcrumb"><Link href="/admin/groups">GRUPY</Link><span>/</span><span>{group.group_name}</span></div>
      <header className="admin-page-header"><div><p className="admin-kicker">SZCZEGÓŁY GRUPY</p><h1>{group.group_name}<em>.</em></h1><p className="admin-subtitle">{group.active_count} z {group.group_limit} miejsc · {group.open_places} wolnych.</p></div>
        <span className={`status-pill ${group.status === "full" ? "cancelled" : "confirmed"}`}>{group.status === "full" ? "Pełna" : "Otwarta"}</span></header>

      <section className="admin-stat-grid group-detail-stats">
        <article className="admin-stat-card featured"><span>AKTYWNI UCZESTNICY</span><strong>{group.active_count}/{group.group_limit}</strong><small>{group.open_places} wolnych miejsc</small></article>
        <article className="admin-stat-card"><span>STATUS ZNIŻKI</span><strong>{group.discount_eligible ? money(group.discount_amount_cents) : "—"}</strong><small>{group.discount_eligible ? "Uprawnienie jest aktywne" : `${group.people_missing_for_discount} osób do progu`}</small></article>
        <article className="admin-stat-card"><span>ZDARZENIA ZNIŻKOWE</span><strong>{events.length}</strong><small>Pełna historia pozostaje zachowana</small></article>
      </section>

      <section className="group-detail-section"><div className="admin-section-heading"><div><p className="admin-kicker">CZŁONKOWIE GRUPY</p><h2>Aktywne zgłoszenia</h2></div><Link className="admin-outline-button" href={`/admin/participants?type=group&q=${encodeURIComponent(group.group_name)}`}>WSZYSCY UCZESTNICY ↗</Link></div>
        {pledgeError && <p className="admin-notice error">Nie udało się odczytać deklaracji dostarczenia zgody.</p>}
        {membersError ? <div className="admin-notice error">Nie udało się pobrać członków grupy.</div> : <div className="admin-table-wrap">
          <table className="admin-table group-members-table"><thead><tr><th>UCZESTNIK</th><th>PARAFIA / WIEK</th><th>NALEŻNOŚĆ</th><th>PŁATNOŚĆ</th><th>ZGODA</th><th>ZAPISANO</th></tr></thead><tbody>
            {memberRows.map((member) => <tr key={member.registration_id}><td><Link className="participant-name" href={`/admin/participants/${member.registration_id}`}>{member.first_name} {member.last_name}</Link><small>{member.email}</small></td><td>{member.parish_name}<small>{member.age} lat</small></td><td>{money(member.amount_due_cents)}</td><td>{member.payment_status === "paid" ? "Opłacone" : member.payment_status === "refund_cancelled" ? "Zwrot" : "Nieopłacone"}</td><td>{member.age >= 18 ? "—" : member.has_minor_document ? "Przesłana" : pledgedIds.has(member.registration_id) ? "Do dostarczenia na miejscu" : <span className="status-missing">Brak</span>}</td><td>{new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" }).format(new Date(member.registered_at))}</td></tr>)}
          </tbody></table>
          {memberRows.length === 0 && <p className="admin-empty-state">W tej grupie nie ma aktywnych uczestników.</p>}
        </div>}
        {pageCount > 1 && <div className="table-pagination"><span>Strona {currentPage} z {pageCount}</span><div>{currentPage > 1 && <Link href={`/admin/groups/${groupId}?page=${currentPage - 1}`}>← POPRZEDNIA</Link>}{currentPage < pageCount && <Link href={`/admin/groups/${groupId}?page=${currentPage + 1}`}>NASTĘPNA →</Link>}</div></div>}
      </section>

      <section className="group-detail-section"><div className="admin-section-heading"><div><p className="admin-kicker">HISTORIA UPRAWNIEŃ</p><h2>Zdarzenia zniżkowe</h2></div></div>
        {historyError ? <div className="admin-notice error">Nie udało się pobrać historii zniżek.</div> : <div className="admin-table-wrap"><table className="admin-table group-history-table"><thead><tr><th>ZDARZENIE</th><th>PRÓG</th><th>ZNIŻKA</th><th>UCZESTNICY</th><th>WIADOMOŚCI</th><th>STATUS</th></tr></thead><tbody>
          {events.map((event) => <tr key={event.event_id}><td>{new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.started_at))}<small>Odsłona {event.occurrence}</small></td><td>{event.threshold_at_event} osób</td><td>{money(event.discount_at_event_cents)}</td><td>{event.grants_count}</td><td>{event.sent_messages_count} wysłanych<small>{event.failed_messages_count} nieudanych</small></td><td>{event.ended_at ? "Zakończone" : "Aktywne"}{event.ended_at && <small>{new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" }).format(new Date(event.ended_at))}</small>}</td></tr>)}
        </tbody></table>{events.length === 0 && <p className="admin-empty-state">Grupa nie osiągnęła jeszcze progu zniżki.</p>}</div>}
      </section>
      <div className="admin-quick-links group-detail-links"><Link href="/admin/groups">← Lista grup</Link><Link href="/admin/settings">Zmień próg lub limit grupy <span>→</span></Link></div>
    </div>
  );
}
