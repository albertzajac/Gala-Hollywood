import { requireAdminApi } from "@/lib/security/admin-api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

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
    if (new TextEncoder().encode(raw).byteLength > 8_000) return Response.json({ error: "Dane są zbyt duże." }, { status: 413 });
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid body");
    body = value as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Nieprawidłowe dane." }, { status: 400 });
  }

  const { error } = await auth.session.supabase.rpc("admin_update_participant_details", {
    p_registration_id: registrationId,
    p_first_name: body.firstName,
    p_last_name: body.lastName,
    p_email: body.email,
    p_parish_name: body.parishName,
    p_age: body.age,
  });
  if (error) {
    const status = error.message.includes("FORBIDDEN") ? 403 : error.message.includes("NOT_FOUND") ? 404 : 400;
    if (error.message.includes("DUPLICATE_PARTICIPANT_EMAIL")) return Response.json({ error: "Ten adres e-mail jest już przypisany do innego uczestnika." }, { status: 409 });
    if (error.message.includes("DUPLICATE_PARTICIPANT_NAME")) return Response.json({ error: "To imię i nazwisko jest już na liście uczestników." }, { status: 409 });
    return Response.json({ error: error.message.includes("MINOR_DOCUMENT_REQUIRED")
      ? "Dodanie osoby niepełnoletniej wymaga wcześniej przesłanej zgody."
      : "Nie udało się zapisać danych. Sprawdź wartości i spróbuj ponownie." }, { status });
  }
  return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request, context: Context) {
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
  if (body.confirmed !== true || typeof body.preserveExistingDiscounts !== "boolean") {
    return Response.json({ error: "Potwierdź usunięcie i określ, jak potraktować wcześniejsze zniżki." }, { status: 400 });
  }

  const { data, error } = await auth.session.supabase.rpc("admin_cancel_registration", {
    p_registration_id: registrationId,
    p_note: typeof body.note === "string" ? body.note.slice(0, 500) : null,
    p_preserve_existing_discounts: body.preserveExistingDiscounts,
  });
  if (error) return Response.json({ error: "Nie udało się usunąć uczestnika." }, { status: error.message.includes("FORBIDDEN") ? 403 : 400 });
  // A delivery already handed to the provider cannot be recalled.
  let mailWarning = false;
  try {
    const cleanup = await createSupabaseAdminClient().from("email_outbox")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("registration_id", registrationId).in("status", ["pending", "failed"]);
    mailWarning = Boolean(cleanup.error);
  } catch {
    mailWarning = true;
  }
  return Response.json({ success: true, result: data, mailWarning }, { headers: { "Cache-Control": "no-store" } });
}
