import { requireAdminApi } from "@/lib/security/admin-api";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  // Return only registration IDs. Generate each 60-second link just before its download.
  const ids: string[] = [];
  let total: number | undefined;
  do {
    let query = auth.session.supabase.from("registrations")
      .select("id,document:minor_documents!inner(id)", total === undefined ? { count: "exact" } : {})
      .eq("status", "confirmed").order("id").limit(500);
    if (ids.length) query = query.gt("id", ids[ids.length - 1]);
    const { data, error, count } = await query;
    if (error || !data || (total === undefined && count === null)) {
      return Response.json({ error: "Nie udało się odczytać listy zgód." }, { status: 503, headers });
    }
    total ??= Number(count);
    if (!data.length) break;
    ids.push(...data.map(row => row.id));
  } while (ids.length < total);
  if (ids.length !== total || new Set(ids).size !== total) {
    return Response.json({ error: "Lista zgód uległa zmianie. Spróbuj ponownie." }, { status: 409, headers });
  }
  return Response.json({ ids }, { headers });
}
