import { requireAdminApi } from "@/lib/security/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExportRow = {
  registration_id: string;
  first_name: string;
  last_name: string;
  email: string;
  parish_name: string;
  age: number;
  registration_type: string;
  group_name: string | null;
  amount_due_cents: number;
  amount_paid_cents: number;
  refunded_cents: number;
  payment_status: string;
  registration_status: string;
  registered_at: string;
  has_minor_document: boolean;
};

const csv = (value: unknown) => {
  let text = String(value ?? "");
  if (/^[\u0000-\u0020]*[=+\-@]/u.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const kind = params.get("type");
  const payment = params.get("payment");
  const missingConsent = params.get("consent") === "missing";
  const allowedStatus = status && ["confirmed", "cancelled"].includes(status) ? status : null;
  const allowedKind = kind && ["individual", "group"].includes(kind) ? kind : null;
  const allowedPayment = payment && ["unpaid", "paid", "refund_cancelled"].includes(payment) ? payment : null;
  const rows: ExportRow[] = [];
  const maximum = 50_000;

  for (let offset = 0; offset < maximum; offset += 100) {
    const { data, error } = await auth.session.supabase.rpc("admin_list_registrations", {
      p_search: params.get("q")?.slice(0, 100) ?? null,
      p_status: allowedStatus,
      p_registration_type: allowedKind,
      p_payment_status: allowedPayment,
      p_missing_consent: missingConsent,
      p_group_id: null,
      p_sort: "created_at",
      p_direction: "desc",
      p_limit: 100,
      p_offset: offset,
    });
    if (error) return Response.json({ error: "Nie udało się przygotować eksportu." }, { status: 503 });
    const chunk = (data ?? []) as ExportRow[];
    rows.push(...chunk);
    if (chunk.length < 100) break;
  }

  await auth.session.supabase.rpc("admin_log_export", {
    p_filter_summary: { status: allowedStatus, type: allowedKind, payment: allowedPayment, missing_consent: missingConsent },
    p_row_count: rows.length,
  });

  const header = ["Imię", "Nazwisko", "E-mail", "Parafia", "Wiek", "Rodzaj zapisu", "Grupa", "Kwota należna (grosze)", "Wpłacono (grosze)", "Zwrot (grosze)", "Płatność", "Status zapisu", "Data zapisu", "Zgoda dla niepełnoletniego"];
  const lines = [header.map(csv).join(","), ...rows.map((row) => [
    row.first_name, row.last_name, row.email, row.parish_name, row.age,
    row.registration_type, row.group_name ?? "", row.amount_due_cents,
    row.amount_paid_cents, row.refunded_cents, row.payment_status,
    row.registration_status, row.registered_at, row.has_minor_document ? "Tak" : "Nie",
  ].map(csv).join(","))];
  const body = `\uFEFF${lines.join("\r\n")}`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="hollywood-gala-uczestnicy.csv"',
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
      ...(rows.length >= maximum ? { "X-Export-Truncated": "true" } : {}),
    },
  });
}
