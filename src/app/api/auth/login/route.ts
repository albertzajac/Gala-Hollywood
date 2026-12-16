import { checkRateLimit, RateLimitUnavailableError, rateLimitedResponse, unavailableResponse } from "@/lib/security/rate-limit";
import { isSameOriginRequest } from "@/lib/security/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Nieprawidłowe żądanie." }, { status: 403 });

  let body: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4_000) return Response.json({ error: "Nieprawidłowe żądanie." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Nieprawidłowe żądanie." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Nieprawidłowe żądanie." }, { status: 400 });
  const payload = body as Record<string, unknown>;
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || password.length < 1 || password.length > 200) {
    return Response.json({ error: "Nieprawidłowy e-mail lub hasło." }, { status: 400 });
  }

  try {
    if (!(await checkRateLimit(request, "admin-login", 8, 900, email))) return rateLimitedResponse();
    const supabase = await createSupabaseServerClient();
    if (!supabase) return unavailableResponse();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) return Response.json({ error: "Nie udało się zalogować. Sprawdź dane i spróbuj ponownie." }, { status: 401 });

    const { data: adminRecord, error: adminError } = await supabase
      .from("admin_users")
      .select("enabled")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (adminError || !adminRecord?.enabled) {
      await supabase.auth.signOut();
      return Response.json({ error: "Nie udało się zalogować. Sprawdź dane i spróbuj ponownie." }, { status: 401 });
    }

    return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return unavailableResponse();
    return unavailableResponse();
  }
}
