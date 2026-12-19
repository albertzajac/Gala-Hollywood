import { randomUUID } from "node:crypto";
import { dispatchFresh } from "@/lib/mail/worker";
import { requireAdminApi } from "@/lib/security/admin-api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return Response.json({ error: "Podaj poprawny adres odbiorcy." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("site_customization").select("config").eq("id", true).single();
  if (error || !data?.config?.followup) return Response.json({ error: "Najpierw zapisz szablon wiadomości." }, { status: 400 });
  const template = data.config.followup;
  if (!template.subject?.trim() || !template.body?.trim())
    return Response.json({ error: "Uzupełnij i zapisz temat oraz treść wiadomości." }, { status: 400 });
  const { data: settings } = await admin.from("event_settings").select("event_name").eq("id", true).single();
  const key = "manual:" + randomUUID();
  const { error: sendError } = await admin.from("email_outbox").insert({
    recipient: email, mail_type: "organizer_message", idempotency_key: key,
    template_data: { event_name: settings?.event_name ?? "Gala Hollywood", custom: template }
  });
  if (sendError) return Response.json({ error: "Nie udało się potwierdzić zapisu. Sprawdź Centrum wiadomości przed kolejną próbą." }, { status: 500 });
  const accepted = await dispatchFresh({ keys: [key] });
  return Response.json({ queued: true, accepted: accepted === 1 });
}
