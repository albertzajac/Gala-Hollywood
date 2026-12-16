import Link from "next/link";
import { getAdminSession } from "@/lib/security/admin-session";
import { GroupRenameForm } from "./group-rename-form";

export const dynamic = "force-dynamic";
type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type GroupRow = { group_id: string; group_name: string; active_count: number; group_limit: number; open_places: number; status: string; discount_eligible: boolean; people_missing_for_discount: number; discount_amount_cents: number };
const money = (cents: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);

export default async function AdminGroupsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getAdminSession();
  if (!session) return null;
  const params = await searchParams;
  const rawSearch = params.q;
  const search = (typeof rawSearch === "string" ? rawSearch : "").trim().slice(0, 100);
  const { data, error } = await session.supabase.rpc("admin_group_overview", { p_search: search || null });
  const groups = (data ?? []) as GroupRow[];
  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><p className="admin-kicker">PANEL ORGANIZATORA / 03</p><h1>Grupy <em>uczestników.</em></h1><p className="admin-subtitle">{groups.length} grup{groups.length === 1 ? "a" : "y"}. Dostępność miejsc liczy się na podstawie aktywnych zapisów.</p></div>
      </header>
      <form className="participant-filters groups-filter" action="/admin/groups" method="get">
        <label>Szukaj grupy<input name="q" maxLength={100} defaultValue={search} placeholder="Nazwa grupy…" /></label>
        <button className="admin-primary-button" type="submit">SZUKAJ <span>↗</span></button>
      </form>
      {error ? <div className="admin-notice error">Nie udało się pobrać grup.</div> : <div className="admin-table-wrap">
        <table className="admin-table groups-table"><thead><tr><th>GRUPA</th><th>LICZEBNOŚĆ</th><th>WOLNE MIEJSCA</th><th>STATUS</th><th>ZNIŻKA</th><th>OPERACJE</th></tr></thead>
          <tbody>{groups.map((group) => <tr key={group.group_id}>
            <td><Link className="participant-name" href={`/admin/groups/${group.group_id}`}>{group.group_name}</Link><small>Historia · członkowie · ustawienia grupy</small></td>
            <td>{group.active_count}/{group.group_limit}</td><td>{group.open_places}</td>
            <td><span className={`status-pill ${group.status === "full" ? "cancelled" : "confirmed"}`}>{group.status === "full" ? "Pełna" : "Otwarta"}</span></td>
            <td>{group.discount_eligible ? <span className="status-ok">Aktywna · {money(group.discount_amount_cents)}</span> : <span>{group.people_missing_for_discount} do progu</span>}</td>
            <td><GroupRenameForm groupId={group.group_id} initialName={group.group_name} /></td>
          </tr>)}</tbody>
        </table>
        {!error && groups.length === 0 && <p className="admin-empty-state">Nie ma grup spełniających to wyszukiwanie.</p>}
      </div>}
      <p className="admin-form-hint groups-note">Zmiana nazwy zachowuje identyfikator grupy i historię uczestników. Przenoszenie osób jest dostępne w szczegółach uczestnika.</p>
    </div>
  );
}
