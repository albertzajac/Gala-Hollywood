import { checkRateLimit, RateLimitUnavailableError, rateLimitedResponse, unavailableResponse } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name") ?? "";
  if ([...name.trim()].length < 2 || [...name.trim()].length > 80) {
    return Response.json({ error: "Wpisz nazwę grupy (od 2 do 80 znaków)." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    if (!(await checkRateLimit(request, "group-preview", 30, 60))) return rateLimitedResponse();
    const { data, error } = await createSupabaseAdminClient().rpc("preview_registration_group", { p_name: name });
    if (error || !Array.isArray(data) || !data[0]) return unavailableResponse();
    return Response.json(data[0], { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return unavailableResponse();
    return unavailableResponse();
  }
}
