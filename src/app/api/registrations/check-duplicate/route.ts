import { checkRateLimit, rateLimitedResponse, unavailableResponse } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store, private" };

export async function POST(request: Request) {
  try {
    if (!(await checkRateLimit(request, "registration-duplicate-check", 60, 60))) return rateLimitedResponse();
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 2_000) {
      return Response.json({ error: "Dane są zbyt duże." }, { status: 413, headers });
    }
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      body = parsed as Record<string, unknown>;
    } catch {
      return Response.json({ error: "Nieprawidłowe dane." }, { status: 400, headers });
    }
    const first = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const last = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!first || [...first].length > 80 || !last || [...last].length > 100 ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
      return Response.json({ error: "Sprawdź imię, nazwisko i adres e-mail." }, { status: 400, headers });
    }
    const { data, error } = await createSupabaseAdminClient().rpc("check_duplicate_registration", {
      p_first_name: first, p_last_name: last, p_email: email,
    });
    if (error || typeof data !== "boolean") return unavailableResponse();
    return Response.json({ duplicate: data }, { headers });
  } catch {
    return unavailableResponse();
  }
}
