import Link from "next/link";
import { getAdminSession } from "@/lib/security/admin-session";

export const dynamic = "force-dynamic";

type DashboardStats = {
  total_participants: number;
  individual_registrations: number;
  group_registrations: number;
  full_groups: number;
  incomplete_groups: number;
  minors: number;
  missing_minor_consents: number;
  expected_revenue_cents: number;
  discount_eligible_participants: number;
  unpaid_participants: number;
  failed_emails: number;
};

const money = (cents: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) return null;
  const { data, error } = await session.supabase.rpc("admin_dashboard_stats");
  const stats = (data ?? null) as DashboardStats | null;

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><p className="admin-kicker">PANEL ORGANIZATORA / 01</p><h1>Wieczór <em>w liczbach.</em></h1><p className="admin-subtitle">Podsumowanie zapisów i spraw wymagających uwagi.</p></div>
        <Link className="admin-outline-button" href="/">ZOBACZ STRONĘ WYDARZENIA ↗</Link>
      </header>
      {error || !stats ? <div className="admin-notice error">Nie udało się pobrać danych. Sprawdź połączenie z bazą.</div> : <>
        <section className="admin-stat-grid" aria-label="Statystyki wydarzenia">
          <article className="admin-stat-card featured"><span>WSZYSCY UCZESTNICY</span><strong>{stats.total_participants}</strong><small>{stats.individual_registrations} indywidualnie · {stats.group_registrations} grupowo</small></article>
          <article className="admin-stat-card"><span>PEŁNE GRUPY</span><strong>{stats.full_groups}</strong><small>{stats.incomplete_groups} grup w trakcie zapisów</small></article>
          <article className="admin-stat-card"><span>OSOBY NIEPEŁNOLETNIE</span><strong>{stats.minors}</strong><small>{stats.missing_minor_consents} brakujących zgód</small></article>
          <article className="admin-stat-card"><span>UPRAWNIENI DO ZNIŻKI</span><strong>{stats.discount_eligible_participants}</strong><small>Kwoty należne są już uwzględnione</small></article>
          <article className="admin-stat-card"><span>PRZEWIDYWANE WPŁYWY</span><strong>{money(stats.expected_revenue_cents)}</strong><small>{stats.unpaid_participants} zapisów nieopłaconych</small></article>
          <article className="admin-stat-card"><span>NIEUDANE E-MAILE</span><strong>{stats.failed_emails}</strong><small>Wymagają sprawdzenia w centrum wiadomości</small></article>
        </section>
        <section className="admin-quick-links">
          <div><p className="admin-kicker">SZYBKI DOSTĘP</p><h2>Najbliższe zadania</h2></div>
          <Link href="/admin/participants?filter=missing-consent">Sprawdź brakujące zgody <span>→</span></Link>
          <Link href="/admin/groups">Przejdź do grup <span>→</span></Link>
          <Link href="/admin/messages?status=failed">Sprawdź nieudane wiadomości <span>→</span></Link>
        </section>
      </>}
    </div>
  );
}
