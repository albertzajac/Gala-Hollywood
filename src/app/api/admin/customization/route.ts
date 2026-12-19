import { requireAdminApi } from "@/lib/security/admin-api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { defaultCopy, defaultTemplate, resolveSiteCopy } from "@/lib/customization";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { data, error } = await createSupabaseAdminClient().from("site_customization").select("config").eq("id", true).single();
  return error ? Response.json({ error: "Nie można odczytać ustawień." }, { status: 500 }) : Response.json(
    { ...data.config, site: resolveSiteCopy(data.config?.site) }, { headers: { "Cache-Control": "no-store" } });
}
export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  if (!body || !Number.isInteger(body.minAge) || !Number.isInteger(body.maxAge) ||
      body.minAge < 1 || body.maxAge > 120 || body.minAge > body.maxAge || typeof body.autoEmail !== "boolean")
    return Response.json({ error: "Sprawdź zakres wieku." }, { status: 400 });
  const strings = (input: unknown, defaults: Record<string, string>) => {
    const obj = input && typeof input === "object" ? input as Record<string, unknown> : {};
    return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, typeof obj[key] === "string" ? (obj[key] as string).slice(0, 10000) : fallback]));
  };
  const config = { minAge: body.minAge, maxAge: body.maxAge, autoEmail: body.autoEmail,
    site: strings(body.site, defaultCopy), confirmation: strings(body.confirmation, defaultTemplate),
    followup: strings(body.followup, defaultTemplate), discount: strings(body.discount, defaultTemplate) };
  for (const template of [config.confirmation, config.followup, config.discount]) {
    if (template.image && !/^https:\/\//i.test(template.image) || !/^#[0-9a-f]{6}$/i.test(template.accent))
      return Response.json({ error: "Grafika wymaga adresu HTTPS, a kolor zapisu #RRGGBB." }, { status: 400 });
  }
  const { error } = await createSupabaseAdminClient().from("site_customization").update({ config }).eq("id", true);
  return error ? Response.json({ error: "Nie zapisano ustawień." }, { status: 500 }) : Response.json({ saved: true });
}
