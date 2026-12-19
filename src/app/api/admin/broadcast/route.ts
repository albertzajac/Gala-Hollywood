import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { requireAdminApi } from "@/lib/security/admin-api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { defaultTemplate } from "@/lib/customization";
import { after } from "next/server";
import { dispatchFresh } from "@/lib/mail/worker";

export const runtime = "nodejs";
const validity = 5 * 60_000;
const stale = "Zmieniono listę, treść lub minął czas potwierdzenia. Sprawdź wysyłkę ponownie.";
function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

type Recipient = {
  id: string; participant_id: string; first_name: string; email: string;
  amount_due_cents: number; discount_cents: number;
};

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const preview = body?.action === "preview";
  if (!preview && (body?.action !== "send" || body.confirmed !== true ||
      typeof body.token !== "string" || !/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(body.token))) {
    return reply({ error: "Najpierw sprawdź i potwierdź wysyłkę." }, 400);
  }
  const secret = process.env.RATE_LIMIT_HASH_SECRET;
  if (!secret || secret.length < 32) return reply({ error: "Brak konfiguracji potwierdzeń wysyłki." }, 503);
  const admin = createSupabaseAdminClient();
  const [site, settings] = await Promise.all([
    admin.from("site_customization").select("config").eq("id", true).single(),
    admin.from("event_settings").select("event_name").eq("id", true).single(),
  ]);
  if (site.error || settings.error || !settings.data) return reply({ error: "Nie udało się odczytać ustawień." }, 503);
  const template = site.data?.config?.followup;
  const keys = Object.keys(defaultTemplate);
  if (!template || !keys.every(key => typeof template[key] === "string" && template[key] === body.template?.[key])) {
    return reply({ error: "Zapisz szablon „Kolejny mail” przed wysyłką. Jeśli został zmieniony w innym oknie, odśwież stronę." }, 409);
  }
  if (!template.subject.trim() || !template.body.trim()) return reply({ error: "Uzupełnij i zapisz temat oraz treść wiadomości." }, 400);
  const event = settings.data.event_name;
  const recipients = new Map<string, Recipient>();
  let cursor = "";
  // Read every page in a stable order, even when the API caps the page size.
  for (;;) {
    let query = auth.session.supabase.from("registrations")
      .select("id,participant_id,amount_due_cents,discount_cents,participant:participants!inner(first_name,email)")
      .eq("status", "confirmed").order("id").limit(500);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error || !data) return reply({ error: "Nie udało się pobrać pełnej listy. Wysyłka zatrzymana." }, 503);
    if (!data.length) break;
    for (const row of data) {
      const person = Array.isArray(row.participant) ? row.participant[0] : row.participant;
      const email = person?.email?.trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return reply({ error: "Sprawdź adresy uczestników. Co najmniej jeden jest nieprawidłowy." }, 409);
      }
      if (!recipients.has(email)) recipients.set(email, {
        email, id: row.id, participant_id: row.participant_id, first_name: person.first_name,
        amount_due_cents: row.amount_due_cents, discount_cents: row.discount_cents,
      });
    }
    cursor = data[data.length - 1].id;
  }
  const people = [...recipients.values()];
  if (!people.length) return reply({ error: "Brak aktywnych uczestników. Nic nie wysłano." }, 409);

  // The token binds the administrator, exact saved message and recipient snapshot.
  const [expires, batch, proof] = preview
    ? [String(Date.now() + validity), randomUUID(), ""]
    : (body.token as string).split(".");
  const signature = createHmac("sha256", secret)
    .update(JSON.stringify(["gala-mail-v1", auth.session.user.id, expires, batch, event, keys.map(k => template[k]), people]))
    .digest();
  if (preview) return reply({
    count: people.length, subject: template.subject, token: [expires, batch, signature.toString("hex")].join("."),
  });
  if (Number(expires) <= Date.now() || !timingSafeEqual(signature, Buffer.from(proof, "hex"))) {
    return reply({ error: stale }, 409);
  }

  // One atomic insert. The unique outbox keys also protect against a repeated confirmation.
  const items = people.map(person => ({
    recipient: person.email, mail_type: "organizer_message",
    participant_id: person.participant_id, registration_id: person.id,
    idempotency_key: "broadcast:" + batch + ":" + person.id,
    template_data: { custom: template, event_name: event, first_name: person.first_name,
      amount_due_cents: person.amount_due_cents, discount_cents: person.discount_cents },
  }));
  const queued = await admin.from("email_outbox").insert(items);
  if (queued.error?.code === "23505") return reply({ error: "Ta wysyłka już trafiła do kolejki. Nie dodano kopii." }, 409);
  if (queued.error) return reply({ error: "Nie udało się potwierdzić wysyłki. Sprawdź Centrum wiadomości przed kolejną próbą." }, 503);
  const messageKeys = items.map(item => item.idempotency_key);
  const accepted = await dispatchFresh({ keys: messageKeys.slice(0, 4) });
  if (messageKeys.length > 4) after(async () => {
    await new Promise(resolve => setTimeout(resolve, 1050));
    await dispatchFresh({ keys: messageKeys.slice(4) });
  });
  return reply({ queued: people.length, accepted });
}
