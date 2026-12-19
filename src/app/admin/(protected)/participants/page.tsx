import Link from "next/link";
import { getAdminSession } from "@/lib/security/admin-session";
import { QuickPayment } from "./quick-payment";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 30;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type RegistrationRow = {
  registration_id: string;
  first_name: string;
  last_name: string;
  email: string;
  parish_name: string;
  age: number;
  registration_type: string;
  group_id: string | null;
  group_name: string | null;
  amount_due_cents: number;
  amount_paid_cents: number;
  refunded_cents: number;
  payment_status: string;
  registration_status: string;
  registered_at: string;
  has_minor_document: boolean;
  total_count: number;
};

type ParticipantDetails = {
  id: string;
  minor_consent_on_site_at: string | null;
  participant: { favorite_color_name: string | null; favorite_color_hex: string | null } | null;
};

function value(params: Record<string, string | string[] | undefined>, key: string) {
  const found = params[key];
  return typeof found === "string" ? found : "";
}

function money(cents: number) {
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);
}

const payments: Record<string, string> = { unpaid: "Nieopłacone", paid: "Opłacone", refund_cancelled: "Zwrot / anulowanie" };

export default async function AdminParticipantsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getAdminSession();
  if (!session) return null;
  const params = await searchParams;
  const search = value(params, "q").slice(0, 100);
  const type = ["individual", "group"].includes(value(params, "type")) ? value(params, "type") : null;
  const payment = ["unpaid", "paid", "refund_cancelled"].includes(value(params, "payment")) ? value(params, "payment") : null;
  const missingConsent = value(params, "consent") === "missing";
  const sort = ["created_at", "name", "amount_due"].includes(value(params, "sort")) ? value(params, "sort") : "created_at";
  const direction = value(params, "direction") === "asc" ? "asc" : "desc";
  const currentPage = Math.max(1, Math.min(3334, Number.parseInt(value(params, "page"), 10) || 1));

  const { data, error } = await session.supabase.rpc("admin_list_registrations", {
    p_search: search || null,
    p_status: "confirmed",
    p_registration_type: type,
    p_payment_status: payment,
    p_missing_consent: missingConsent,
    p_group_id: null,
    p_sort: sort,
    p_direction: direction,
    p_limit: PAGE_SIZE,
    p_offset: (currentPage - 1) * PAGE_SIZE,
  });
  const rows = (data ?? []) as RegistrationRow[];
  const { data: details, error: detailsError } = rows.length ? await session.supabase.from("registrations")
    .select("id,minor_consent_on_site_at,participant:participants(favorite_color_name,favorite_color_hex)")
    .in("id", rows.map(row => row.registration_id))
    : { data: [], error: null };
  const participantDetails = new Map((details as unknown as ParticipantDetails[] ?? []).map(row => [row.id, row]));
  const pledgedIds = new Set([...participantDetails.values()].filter(row => row.minor_consent_on_site_at).map(row => row.id));
  const total = Number(rows[0]?.total_count ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const query = new URLSearchParams();
  if (search) query.set("q", search);
  if (type) query.set("type", type);
  if (payment) query.set("payment", payment);
  if (missingConsent) query.set("consent", "missing");
  if (sort !== "created_at") query.set("sort", sort);
  if (direction !== "desc") query.set("direction", direction);
  const exportHref = `/api/admin/export${query.size ? `?${query}` : ""}`;

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><p className="admin-kicker">PANEL ORGANIZATORA / 02</p><h1>Lista <em>uczestników.</em></h1><p className="admin-subtitle">Aktywne zgłoszenia · {total}</p></div>
        <a className="admin-outline-button" href={exportHref}>EKSPORT CSV ↓</a>
      </header>

      {params.mailWarning === "1" && <p className="admin-notice error" role="alert">Usunięto uczestnika. Nie udało się sprawdzić oczekujących e-maili. Sprawdź Centrum wiadomości.</p>}
      <form className="participant-filters" action="/admin/participants" method="get">
        <label>Szukaj<input name="q" defaultValue={search} placeholder="Imię, nazwisko, e-mail, grupa…" /></label>
        <label>Rodzaj<select name="type" defaultValue={type ?? ""}><option value="">Wszystkie</option><option value="individual">Indywidualny</option><option value="group">Grupowy</option></select></label>
        <label>Płatność<select name="payment" defaultValue={payment ?? ""}><option value="">Wszystkie</option><option value="unpaid">Nieopłacone</option><option value="paid">Opłacone</option><option value="refund_cancelled">Zwrot / anulowanie</option></select></label>
        <label className="filter-checkbox"><input type="checkbox" name="consent" value="missing" defaultChecked={missingConsent} />Brak dokumentu zgody małoletniego</label>
        <label>Sortuj<select name="sort" defaultValue={sort}><option value="created_at">Data zapisu</option><option value="name">Nazwisko</option><option value="amount_due">Kwota należna</option></select></label>
        <label>Kierunek<select name="direction" defaultValue={direction}><option value="desc">Malejąco</option><option value="asc">Rosnąco</option></select></label>
        <button className="admin-primary-button" type="submit">FILTRUJ <span>↗</span></button>
      </form>

      {detailsError && <p className="admin-notice error">Nie udało się odczytać kolorów lub deklaracji dostarczenia zgody.</p>}
      {error ? <div className="admin-notice error">Nie udało się pobrać listy uczestników.</div> : <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>UCZESTNIK</th><th>PARAFIA / WIEK</th><th>ULUBIONY KOLOR</th><th>RODZAJ / GRUPA</th><th>NALEŻNOŚĆ</th><th>PŁATNOŚĆ</th><th>ZGODA</th><th>DATA</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={row.registration_id} className={row.payment_status === "paid" ? "participant-paid" : undefined}>
            <td><Link className="participant-name" href={`/admin/participants/${row.registration_id}`}>{row.first_name} {row.last_name}</Link><small>{row.email}</small></td>
            <td>{row.parish_name}<small>{row.age} lat</small></td>
            <td>{participantDetails.get(row.registration_id)?.participant?.favorite_color_name
              ? <span className="participant-favorite-color">
                  {/^#[0-9a-f]{6}$/i.test(participantDetails.get(row.registration_id)?.participant?.favorite_color_hex ?? "") &&
                    <span className="favorite-color-swatch" aria-hidden="true" style={{ backgroundColor: participantDetails.get(row.registration_id)?.participant?.favorite_color_hex ?? undefined }} />}
                  {participantDetails.get(row.registration_id)?.participant?.favorite_color_name}
                </span> : "—"}</td>
            <td>{row.registration_type === "group" ? "Grupowy" : "Indywidualny"}<small>{row.group_name ?? "—"}</small></td>
            <td>{money(row.amount_due_cents)}<small>Wpłacono {money(row.amount_paid_cents)}</small></td>
            <td><span className={`status-pill ${row.payment_status}`}>{payments[row.payment_status] ?? row.payment_status}</span>
              {row.payment_status === "unpaid" && <QuickPayment id={row.registration_id} due={row.amount_due_cents}
                name={row.first_name + " " + row.last_name} refunded={row.refunded_cents} />}
            </td>
            <td>{row.age >= 18 ? "—" : row.has_minor_document ? <span className="status-ok">Przesłana</span> : pledgedIds.has(row.registration_id) ? <span>Do dostarczenia na miejscu</span> : <span className="status-missing">Brak</span>}</td>
            <td>{new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", year: "numeric" }).format(new Date(row.registered_at))}</td>
          </tr>)}</tbody>
        </table>
        {rows.length === 0 && <p className="admin-empty-state">Nie znaleziono zapisów spełniających te warunki.</p>}
      </div>}

      <div className="table-pagination"><span>Strona {currentPage} z {pageCount}</span><div>{currentPage > 1 && <Link href={`/admin/participants?${new URLSearchParams({ ...Object.fromEntries(query.entries()), page: String(currentPage - 1) })}`}>← POPRZEDNIA</Link>}{currentPage < pageCount && <Link href={`/admin/participants?${new URLSearchParams({ ...Object.fromEntries(query.entries()), page: String(currentPage + 1) })}`}>NASTĘPNA →</Link>}</div></div>
    </div>
  );
}
