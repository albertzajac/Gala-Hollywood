import { requireAdminApi } from "@/lib/security/admin-api";
import { dispatchFresh } from "@/lib/mail/worker";
import { after } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: { params: Promise<{ registrationId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { registrationId } = await context.params;
  if (!UUID.test(registrationId)) return Response.json({ error: "Nieprawidłowe zgłoszenie." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Nieprawidłowe dane zmiany grupy." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Nieprawidłowe dane zmiany grupy." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if ((input.groupName !== null && typeof input.groupName !== "string") || typeof input.preserveExistingDiscounts !== "boolean") {
    return Response.json({ error: "Wskaż grupę oraz sposób potraktowania przyznanych zniżek." }, { status: 400 });
  }
  const groupName = typeof input.groupName === "string" && input.groupName.trim() ? input.groupName.trim().normalize("NFC") : null;
  const { error } = await auth.session.supabase.rpc("admin_move_registration", {
    p_registration_id: registrationId,
    p_group_name: groupName,
    p_preserve_existing_discounts: input.preserveExistingDiscounts,
  });
  if (error) {
    const messages: Record<string, string> = {
      GROUP_FULL: "Ta grupa jest pełna. Wybierz inną nazwę.",
      GROUP_REGISTRATION_DISABLED: "Zapisy grupowe są wyłączone w ustawieniach wydarzenia.",
      REGISTRATION_NOT_ACTIVE: "Można zmieniać grupę tylko aktywnego zgłoszenia.",
      REGISTRATION_CHANGED_RETRY: "Zgłoszenie zostało w międzyczasie zmienione. Odśwież stronę.",
      INVALID_GROUP_NAME: "Nazwa grupy musi mieć od 2 do 80 znaków.",
    };
    return Response.json({ error: messages[error.message] ?? "Nie udało się zmienić grupy uczestnika." }, { status: 400 });
  }
  after(async () => { await dispatchFresh({ discounts: true }); });
  return Response.json({ saved: true });
}
