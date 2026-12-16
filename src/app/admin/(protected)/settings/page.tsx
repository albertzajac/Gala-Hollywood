import { getAdminSession } from "@/lib/security/admin-session";
import { SettingsForm, type EventSettingsFormValue } from "./settings-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await getAdminSession();
  if (!session) return null;
  const { data, error } = await session.supabase.from("event_settings").select("*").eq("id", true).single();
  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><p className="admin-kicker">PANEL ORGANIZATORA / 05</p><h1>Ustawienia <em>wydarzenia.</em></h1><p className="admin-subtitle">Treści strony, ceny, zasady zapisów i wymagane dokumenty.</p></div>
      </header>
      {error || !data
        ? <div className="admin-notice error">Nie udało się pobrać ustawień wydarzenia.</div>
        : <SettingsForm initial={data as unknown as EventSettingsFormValue} />}
    </div>
  );
}
