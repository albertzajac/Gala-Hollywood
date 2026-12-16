import { isSameOriginRequest } from "@/lib/security/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Nieprawidłowe żądanie." }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}
