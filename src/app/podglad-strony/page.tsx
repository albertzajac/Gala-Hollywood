import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/security/admin-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { defaultCopy } from "@/lib/customization";
import type { PublicEventSettings } from "../site-content";
import { PreviewReceiver } from "./preview-receiver";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function PreviewPage() {
  if (!await getAdminSession()) redirect("/admin/login");
  const client = await createSupabaseServerClient();
  const [event, text] = client ? await Promise.all([
    client.rpc("public_event_settings"), client.rpc("public_site_customization"),
  ]) : [{ data: null }, { data: null }];
  const settings = event.data && typeof event.data === "object" ? event.data as PublicEventSettings : null;
  const copy = { ...defaultCopy, ...(text.data ?? {}) } as typeof defaultCopy;
  return <PreviewReceiver settings={settings} initialCopy={copy} />;
}
