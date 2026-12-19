import { requireAdminApi } from "@/lib/security/admin-api";
import { dispatchFresh } from "@/lib/mail/worker";
import { after } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  REGISTRATION_SETUP_INCOMPLETE: "Przed otwarciem zapisów uzupełnij cenę, termin, miejsce oraz treść regulaminu i informacji o prywatności.",
  GROUP_LIMIT_BELOW_ACTIVE_COUNT: "Limit grupy nie może być niższy niż liczba osób już zapisanych do którejkolwiek grupy.",
  INVALID_REQUIRED_STATEMENTS: "Każde wymagane oświadczenie musi mieć treść i nie może przekraczać 1000 znaków.",
  INVALID_DOCUMENT_TYPES: "Wybierz co najmniej jeden obsługiwany format dokumentu.",
  INVALID_EVENT_IMAGE_PATH: "Wybierz grafikę przesłaną do biblioteki wydarzenia.",
};

export async function PATCH(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 65_536) return Response.json({ error: "Ustawienia są zbyt duże." }, { status: 413 });
  let settings: unknown;
  try { settings = await request.json(); } catch { return Response.json({ error: "Nieprawidłowe dane ustawień." }, { status: 400 }); }
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return Response.json({ error: "Nieprawidłowe dane ustawień." }, { status: 400 });
  }
  const { error } = await auth.session.supabase.rpc("admin_update_event_settings", { p_settings: settings });
  if (error) {
    const message = messages[error.message] ?? (error.message.includes("duplicate key")
      ? "Ta nazwa grupy lub identyfikator oświadczenia już istnieje."
      : "Nie udało się zapisać ustawień. Sprawdź wartości i spróbuj ponownie.");
    return Response.json({ error: message }, { status: 400 });
  }
  after(async () => { await dispatchFresh({ discounts: true }); });
  return Response.json({ saved: true });
}
