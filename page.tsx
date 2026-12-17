import { createSupabaseServerClient } from "@/lib/supabase/server";
import { defaultCopy } from "@/lib/customization";
import { SiteContent, type PublicEventSettings } from "./site-content";

export const dynamic = "force-dynamic";
async function getEventSettings(): Promise<PublicEventSettings | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("public_event_settings");
  if (error || !data || typeof data !== "object") return null;
  return data as PublicEventSettings;
}

export default async function HomePage() {
  const settings = await getEventSettings();
  const client = await createSupabaseServerClient();
  const copyResult = client ? await client.rpc("public_site_customization") : null;
  const copy = { ...defaultCopy, ...(copyResult?.data ?? {}) } as typeof defaultCopy;
  return <SiteContent settings={settings} copy={copy} />;
}