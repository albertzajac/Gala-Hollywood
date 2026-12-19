import { requireAdminApi } from "@/lib/security/admin-api";

export const runtime = "nodejs";

type Context = { params: Promise<{ registrationId: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: Context) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { registrationId } = await context.params;
  if (!UUID.test(registrationId)) return Response.json({ error: "Nieprawidłowy identyfikator." }, { status: 400 });

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 2_000) return Response.json({ error: "Dane są zbyt duże." }, { status: 413 });
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid body");
    body = value as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Nieprawidłowe dane." }, { status: 400 });
  }
  if (body.confirmFullPayment === true) {
    const { data: row, error: readError } = await auth.session.supabase.from("registrations")
      .select("status,payment_status,amount_due_cents,amount_paid_cents,refunded_cents")
      .eq("id", registrationId).maybeSingle();
    if (readError || !row) return Response.json({ error: "Nie znaleziono zgłoszenia." }, { status: 404 });
    if (row.status !== "confirmed" || row.payment_status !== "unpaid" || row.refunded_cents !== 0 ||
        row.amount_paid_cents > row.amount_due_cents || body.expectedDueCents !== row.amount_due_cents) {
      return Response.json({ error: "Rozliczenie się zmieniło. Odśwież listę i sprawdź płatność w szczegółach." }, { status: 409 });
    }
    body = { paymentStatus: "paid", amountPaidCents: row.amount_due_cents, refundedCents: 0 };
  }
  if (!Number.isSafeInteger(body.amountPaidCents) || !Number.isSafeInteger(body.refundedCents)) {
    return Response.json({ error: "Podaj prawidłowe kwoty w groszach." }, { status: 400 });
  }

  const { error } = await auth.session.supabase.rpc("admin_update_payment", {
    p_registration_id: registrationId,
    p_payment_status: body.paymentStatus,
    p_amount_paid_cents: body.amountPaidCents,
    p_refunded_cents: body.refundedCents,
  });
  if (error) return Response.json({ error: "Nie udało się zapisać statusu płatności." }, { status: error.message.includes("FORBIDDEN") ? 403 : 400 });
  return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}
