import { requireAdminApi } from "@/lib/security/admin-api";
import { participantCsv, participantWorkbook, type ExportRow, type Registration } from "@/lib/exports/participants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };
function failure(message = "Nie udało się przygotować listy. Spróbuj ponownie.", status = 503) {
  return Response.json({ error: message }, { status, headers });
}

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const db = auth.session.supabase;
  const params = new URL(request.url).searchParams;
  const kind = params.get("type");
  const payment = params.get("payment");
  const sort = params.get("sort");
  const excel = params.get("format") === "xlsx";
  const filters = {
    p_search: params.get("q")?.slice(0, 100) || null,
    p_status: "confirmed",
    p_registration_type: kind && ["individual", "group"].includes(kind) ? kind : null,
    p_payment_status: payment && ["unpaid", "paid", "refund_cancelled"].includes(payment) ? payment : null,
    p_missing_consent: params.get("consent") === "missing",
    p_group_id: null,
    p_sort: sort && ["created_at", "name", "amount_due"].includes(sort) ? sort : "created_at",
    p_direction: params.get("direction") === "asc" ? "asc" : "desc",
  };
  const rows: ExportRow[] = [];
  const seen = new Set<string>();
  const changed = () => failure("Lista zmieniła się podczas pobierania. Odśwież ją i ponów eksport.", 409);
  try {
    let count: number | undefined;
    while (count === undefined || rows.length < count) {
      const { data, error } = await db.rpc("admin_list_registrations", {
        ...filters, p_limit: 100, p_offset: rows.length,
      });
      if (error || !Array.isArray(data)) return failure();
      const page = data as Registration[];
      if (!page.length) {
        if (rows.length) return changed();
        break;
      }
      count ??= Number(page[0].total_count);
      if (Number(page[0].total_count) !== count || rows.length + page.length > count) return changed();
      const { data: details, error: detailError } = await db.from("registrations")
        .select("id,discount_cents,minor_consent_on_site_at,participant:participants!inner(favorite_color_name)")
        .eq("status", "confirmed").in("id", page.map(r => r.registration_id));
      if (detailError || !details) return failure();
      const byId = new Map(details.map(d => [d.id, d]));
      for (const row of page) {
        const d = byId.get(row.registration_id);
        if (!d || seen.has(row.registration_id)) return changed();
        seen.add(row.registration_id);
        const person = Array.isArray(d.participant) ? d.participant[0] : d.participant;
        rows.push({ ...row, discount_cents: d.discount_cents,
          minor_consent_on_site_at: d.minor_consent_on_site_at, favorite_color_name: person?.favorite_color_name ?? null });
      }
    }

    const body = excel ? await participantWorkbook(rows) : participantCsv(rows);
    const format = excel ? "xlsx" : "csv";
    const { error: logError } = await db.rpc("admin_log_export", {
      p_filter_summary: { format, status: "confirmed", type: filters.p_registration_type,
        payment: filters.p_payment_status, missing_consent: filters.p_missing_consent },
      p_row_count: rows.length,
    });
    if (logError) return failure("Nie udało się odnotować eksportu. Spróbuj ponownie.");
    return new Response(body, {
      headers: {
        ...headers,
        "Content-Type": excel ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="gala-hollywood-uczestnicy.' + format + '"',
      },
    });
  } catch {
    return failure();
  }
}
