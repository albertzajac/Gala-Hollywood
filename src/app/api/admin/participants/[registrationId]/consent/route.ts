import { requireAdminApi } from "@/lib/security/admin-api";

export const runtime = "nodejs";

type Context = { params: Promise<{ registrationId: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, context: Context) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { registrationId } = await context.params;
  if (!UUID.test(registrationId)) return Response.json({ error: "Nieprawidłowy identyfikator." }, { status: 400 });

  const { data: path, error: pathError } = await auth.session.supabase.rpc("admin_document_path", { p_registration_id: registrationId });
  if (pathError || typeof path !== "string") return Response.json({ error: "Nie znaleziono zgody." }, { status: 404 });
  const { data, error } = await auth.session.supabase.storage.from("minor-consents").createSignedUrl(path, 60, { download: true });
  if (error || !data?.signedUrl) return Response.json({ error: "Nie udało się przygotować bezpiecznego pobrania." }, { status: 503 });
  return Response.json({ url: data.signedUrl }, { headers: { "Cache-Control": "no-store, private" } });
}
