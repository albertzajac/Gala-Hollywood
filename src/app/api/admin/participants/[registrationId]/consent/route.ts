import { requireAdminApi } from "@/lib/security/admin-api";

export const runtime = "nodejs";

type Context = { params: Promise<{ registrationId: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, context: Context) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { registrationId } = await context.params;
  if (!UUID.test(registrationId)) return Response.json({ error: "Nieprawidłowy identyfikator." }, { status: 400 });

  let metadata = {};
  if (new URL(request.url).searchParams.get("archive") === "1") {
    // The participant may have been removed since the export began.
    const { data: row, error } = await auth.session.supabase.from("registrations")
      .select("participant:participants!inner(first_name,last_name),document:minor_documents!inner(content_type,file_size_bytes,sha256_hex)")
      .eq("id", registrationId).eq("status", "confirmed").maybeSingle();
    if (error) return Response.json({ error: "Nie udało się sprawdzić zgody." }, { status: 503 });
    const person = Array.isArray(row?.participant) ? row.participant[0] : row?.participant;
    const doc = Array.isArray(row?.document) ? row.document[0] : row?.document;
    if (!person || !doc) return Response.json({ error: "Brak aktywnego zgłoszenia z plikiem." }, { status: 404 });
    metadata = { firstName: person.first_name, lastName: person.last_name, contentType: doc.content_type,
      size: doc.file_size_bytes, sha256: doc.sha256_hex };
  }
  const { data: path, error: pathError } = await auth.session.supabase.rpc("admin_document_path", { p_registration_id: registrationId });
  if (pathError || typeof path !== "string") return Response.json({ error: "Nie znaleziono zgody." }, { status: 404 });
  const { data, error } = await auth.session.supabase.storage.from("minor-consents").createSignedUrl(path, 60, { download: true });
  if (error || !data?.signedUrl) return Response.json({ error: "Nie udało się przygotować bezpiecznego pobrania." }, { status: 503 });
  return Response.json({ url: data.signedUrl, ...metadata }, { headers: { "Cache-Control": "no-store, private" } });
}
