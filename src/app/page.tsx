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
  const limitsResult = client ? await client.rpc("public_registration_age_limits") : null;
  const limits = limitsResult?.data as { minAge?: number; maxAge?: number } | null;
  const validLimits = !limitsResult?.error && Number.isInteger(limits?.minAge) && Number.isInteger(limits?.maxAge)
    && limits!.minAge! >= 1 && limits!.maxAge! <= 120 && limits!.minAge! <= limits!.maxAge!;
  const configuredSettings = settings && validLimits
    ? { ...settings, min_age: limits!.minAge!, max_age: limits!.maxAge! }
    : settings ? { ...settings, registrations_open: false, announcement: "Zapisy są chwilowo niedostępne." } : null;
  return <SiteContent settings={configuredSettings} copy={copy} />;
}
