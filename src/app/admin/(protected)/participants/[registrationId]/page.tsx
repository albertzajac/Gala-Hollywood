import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/security/admin-session";
import { ParticipantActions } from "./participant-actions";
import { GroupAssignment } from "./group-assignment";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ registrationId: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money = (cents: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);
type ParticipantRecord = { id: string; first_name: string; last_name: string; email: string; parish_name: string; age: number };
type GroupRecord = { id: string; display_name: string };
type DocumentRecord = { id: string; original_filename: string; content_type: string; file_size_bytes: number };
type RegistrationRecord = {
  id: string; status: string; registration_type: string; group_id: string | null; base_price_cents: number; discount_cents: number;
  amount_due_cents: number; amount_paid_cents: number; refunded_cents: number; payment_status: "unpaid" | "paid" | "refund_cancelled";
  created_at: string; terms_text_snapshot: string; privacy_text_snapshot: string; cancellation_note: string | null;
  minor_consent_on_site_at: string | null;
  participant: ParticipantRecord | ParticipantRecord[]; group: GroupRecord | GroupRecord[] | null; document: DocumentRecord | DocumentRecord[] | null;
};

export default async function ParticipantDetailsPage({ params }: Context) {
  const { registrationId } = await params;
  if (!UUID.test(registrationId)) notFound();
  const session = await getAdminSession();
  if (!session) return null;
  const { data, error } = await session.supabase.from("registrations").select(`
    id,status,registration_type,group_id,base_price_cents,discount_cents,amount_due_cents,amount_paid_cents,refunded_cents,
    payment_status,created_at,terms_text_snapshot,privacy_text_snapshot,cancellation_note,minor_consent_on_site_at,
    participant:participants!inner(id,first_name,last_name,email,parish_name,age),
    group:groups(id,display_name),
    document:minor_documents(id,original_filename,content_type,file_size_bytes)
  `).eq("id", registrationId).maybeSingle();
  if (error || !data) notFound();
  const row = data as unknown as RegistrationRecord;
  const participant = Array.isArray(row.participant) ? row.participant[0] : row.participant;
  const group = Array.isArray(row.group) ? row.group[0] : row.group;
  const document = Array.isArray(row.document) ? row.document[0] : row.document;

  return (
    <div className="admin-page">
      <div className="admin-breadcrumb"><Link href="/admin/participants">UCZESTNICY</Link><span>/</span><span>{participant.first_name} {participant.last_name}</span></div>
      <header className="admin-page-header participant-detail-header">
        <div><p className="admin-kicker">ZGŁOSZENIE / {row.registration_type === "group" ? "GRUPOWE" : "INDYWIDUALNE"}</p><h1>{participant.first_name}<br /><em>{participant.last_name}</em></h1><p className="admin-subtitle">Dodano {new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeStyle: "short" }).format(new Date(row.created_at))}</p></div>
        <div className="participant-total"><span>KWOTA NALEŻNA</span><strong>{money(row.amount_due_cents)}</strong><small>{row.discount_cents ? `w tym zniżka ${money(row.discount_cents)}` : "bez zniżki grupowej"}</small></div>
      </header>

      <div className="participant-detail-overview">
        <article><span>E-MAIL</span><strong>{participant.email}</strong></article>
        <article><span>PARAFIA</span><strong>{participant.parish_name}</strong></article>
        <article><span>WIEK</span><strong>{participant.age} lat</strong></article>
        <article><span>GRUPA</span><strong>{group?.display_name ?? "—"}</strong></article>
        <article><span>STATUS</span><strong>{row.status === "confirmed" ? "Aktywny" : "Usunięty"}</strong></article>
        <article><span>ZGODA</span><strong>{document ? `Przesłana · ${document.original_filename}` : participant.age < 18 ? row.minor_consent_on_site_at ? "Do dostarczenia na miejscu" : "Brak" : "Nie dotyczy"}</strong></article>
      </div>

      {row.cancellation_note && <div className="admin-notice">Notatka przy usunięciu: {row.cancellation_note}</div>}
      <div className="participant-management-grid">
        <ParticipantActions registrationId={registrationId} participant={participant} payment={{ payment_status: row.payment_status, amount_paid_cents: row.amount_paid_cents, refunded_cents: row.refunded_cents }} groupMember={Boolean(row.group_id)} hasDocument={Boolean(document)} />
        <GroupAssignment registrationId={registrationId} currentGroupName={group?.display_name ?? null} active={row.status === "confirmed"} />
      </div>

      <section className="admin-snapshot-grid">
        <details><summary>Regulamin zaakceptowany przy zapisie</summary><p>{row.terms_text_snapshot}</p></details>
        <details><summary>Informacja o prywatności przy zapisie</summary><p>{row.privacy_text_snapshot}</p></details>
      </section>
    </div>
  );
}
