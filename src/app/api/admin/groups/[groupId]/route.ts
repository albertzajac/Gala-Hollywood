import { requireAdminApi } from "@/lib/security/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: { params: Promise<{ groupId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { groupId } = await context.params;
  if (!UUID.test(groupId)) return Response.json({ error: "Nieprawidłowa grupa." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Nieprawidłowa nazwa grupy." }, { status: 400 }); }
  const displayName = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>).displayName : null;
  if (typeof displayName !== "string" || [...displayName.trim()].length < 2 || [...displayName.trim()].length > 80) {
    return Response.json({ error: "Nazwa grupy musi mieć od 2 do 80 znaków." }, { status: 400 });
  }
  const { error } = await auth.session.supabase.rpc("admin_rename_group", { p_group_id: groupId, p_display_name: displayName.trim() });
  if (error) {
    return Response.json({ error: error.message === "duplicate key value violates unique constraint \"groups_normalized_name_key\""
      ? "Inna grupa ma już taką nazwę." : "Nie udało się zmienić nazwy grupy." }, { status: 400 });
  }
  return Response.json({ saved: true });
}
