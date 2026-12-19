import { requireAdminApi } from "@/lib/security/admin-api";
import { dispatchFresh } from "@/lib/mail/worker";

export const runtime = "nodejs";
type Context = { params: Promise<{ outboxId: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request, context: Context) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { outboxId } = await context.params;
  if (!UUID.test(outboxId)) return Response.json({ error: "Nieprawidłowy identyfikator." }, { status: 400 });
  let body: Record<string, unknown> = {};
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 2_000) return Response.json({ error: "Dane są zbyt duże." }, { status: 413 });
    if (raw) {
      const value: unknown = JSON.parse(raw);
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid body");
      body = value as Record<string, unknown>;
    }
  } catch {
    return Response.json({ error: "Nieprawidłowe dane." }, { status: 400 });
  }
  if (body.sendPending === true) {
    // No reset: a pending row must still be due, untouched and unclaimed.
    const accepted = await dispatchFresh({ retryId: outboxId });
    return Response.json({ accepted: accepted === 1 }, { headers: { "Cache-Control": "no-store" } });
  }
  const { error } = await auth.session.supabase.rpc("admin_retry_email", {
    p_outbox_id: outboxId,
    p_confirm_not_accepted: body.confirmNotAccepted === true,
  });
  if (error?.message.includes("EMAIL_RESULT_REQUIRES_RECONCILIATION")) {
    return Response.json({ error: "Nie znamy wyniku poprzedniej próby, a bezpieczny okres idempotencji Resend minął. Sprawdź zdarzenie w Resend. Jeśli wiadomość nie została przyjęta, potwierdź to i ponów wysyłkę." }, { status: 409 });
  }
  if (error) return Response.json({ error: "Ta wiadomość nie może być teraz ponowiona." }, { status: error.message.includes("FORBIDDEN") ? 403 : 400 });
  await dispatchFresh({ retryId: outboxId });
  return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}
