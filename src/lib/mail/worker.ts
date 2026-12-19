import { createClient } from "@supabase/supabase-js";
import { DEFAULT_GALA_COLOR, readableInk } from "../registration/favorite-color";

type OutboxMessage = {
  id: string;
  recipient: string;
  mail_type: "registration_confirmation" | "group_discount" | "organizer_message";
  registration_id: string | null;
  group_id: string | null;
  idempotency_key: string;
  template_data: Record<string, unknown>;
  attempts: number;
  lease_token: string;
};

function createWorkerClient(url: string, serviceRoleKey: string) {
  return createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
}
type WorkerClient = ReturnType<typeof createWorkerClient>;

const htmlEscape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character] ?? character));

function amount(value: unknown) {
  const cents = typeof value === "number" ? value : Number(value ?? 0);
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(cents / 100);
}

function galaConfirmation(data: Record<string, unknown>, heading: string, body: string, footer: string, imageUrl?: unknown) {
  const rawColor = String(data.favorite_color_hex ?? "");
  const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : DEFAULT_GALA_COLOR;
  const ink = readableInk(color);
  const event = htmlEscape(data.event_name ?? "Gala Hollywood");
  let site = "https://galahollywood.netlify.app";
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? site);
    if (url.protocol === "https:" && !url.username && !url.password) site = url.origin;
  } catch { /* Use the public Gala address. */ }
  const image = /^https:\/\//i.test(String(imageUrl ?? ""))
    ? `<tr><td><img alt="" src="${htmlEscape(imageUrl)}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0"></td></tr>` : "";
  const lines = htmlEscape(body).replace(/\r?\n/g, "<br>");
  const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#211719;font-family:Arial,Helvetica,sans-serif;color:#292121">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#211719"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:#f6efe3" bgcolor="#f6efe3">
<tr><td bgcolor="${color}" style="background-color:${color};padding:28px 24px;text-align:center;border-top:4px solid #c6a674;border-bottom:4px solid #c6a674">
<p style="margin:0;color:${ink};font-family:Georgia,serif;font-size:26px;letter-spacing:2px">${event}</p>
<p style="margin:8px 0 0;color:${ink};font-size:12px;letter-spacing:2px">POTWIERDZENIE ZAPISU</p></td></tr>
${image}
<tr><td style="padding:30px 26px;color:#292121">
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:27px;line-height:1.25;color:#292121">${htmlEscape(heading)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#292121">${lines}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${color}" style="background-color:${color};border:2px solid #c6a674;border-radius:4px">
<a href="${htmlEscape(site)}" style="display:inline-block;padding:13px 22px;color:${ink};font-size:15px;font-weight:bold;text-decoration:none">Odwiedź stronę gali</a></td></tr></table>
<p style="margin:24px 0 0;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#654927">${htmlEscape(footer).replace(/\r?\n/g, "<br>")}</p></td></tr>
<tr><td bgcolor="${color}" style="background-color:${color};border-top:3px solid #c6a674;padding:14px;text-align:center;color:${ink};font-size:12px">Wiadomość organizacyjna · ${event}</td></tr>
</table></td></tr></table></body></html>`;
  return { html, text: [heading, body, footer, site].join("\n\n") };
}

function renderEmail(message: OutboxMessage) {
  const data = message.template_data ?? {};
  const custom = data.custom as Record<string, unknown> | undefined;
  if (custom) {
    const substitutions: Record<string, string> = {
      name: String(data.first_name ?? "Uczestniku"), event: String(data.event_name ?? "Hollywood Gala"),
      id: String(message.registration_id ?? ""), amount: amount(data.amount_due_cents), discount: amount(data.discount_cents),
    };
    const fill = (v: unknown) => String(v ?? "")
      .replace(/[^.!?\n]*\{\{id\}\}[^.!?\n]*[.!?]?/gi, "")
      .replace(/\{\{(name|event|amount|discount)\}\}/g, (_, key: string) => substitutions[key]).trim();
    const subject = fill(custom.subject).replace(/[\r\n]/g, " ").slice(0, 250);
    const accent = /^#[0-9a-f]{6}$/i.test(String(custom.accent)) ? String(custom.accent) : "#8c6437";
    const image = /^https:\/\//i.test(String(custom.image)) ? `<img alt="" src="${htmlEscape(custom.image)}" style="width:100%;max-width:560px;height:auto;display:block">` : "";
    const heading = fill(custom.heading), body = fill(custom.body), footer = fill(custom.footer);
    if (message.mail_type === "registration_confirmation") {
      return { subject, ...galaConfirmation(data, heading, body, footer, custom.image) };
    }
    const html = `<!doctype html><html lang="pl"><body style="margin:0;background:#171111;font-family:Arial,Helvetica,sans-serif;color:#2a211d"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 10px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#f0e9de"><tr><td>${image}</td></tr><tr><td style="padding:28px;border-top:4px solid ${accent}"><p style="font-family:Georgia,serif;color:${accent};letter-spacing:2px">${htmlEscape(substitutions.event)}</p><h1 style="font-family:Georgia,serif;font-size:30px">${htmlEscape(heading)}</h1><p style="line-height:1.7;white-space:pre-wrap">${htmlEscape(body)}</p><p style="color:${accent}">${htmlEscape(footer)}</p></td></tr></table></td></tr></table></body></html>`;
    return { subject, html, text: [heading, body, footer].join("\n\n") };
  }
  const firstName = htmlEscape(data.first_name ?? "Uczestniku");
  const eventName = htmlEscape(data.event_name ?? "Hollywood Gala");
  const isDiscount = message.mail_type === "group_discount";
  const subject = isDiscount ? `Zniżka grupowa — ${String(data.event_name ?? "Hollywood Gala")}` : `Potwierdzenie rejestracji — ${String(data.event_name ?? "Hollywood Gala")}`;
  if (message.mail_type === "registration_confirmation") {
    const name = String(data.first_name ?? "Uczestniku");
    const body = `Cześć, ${name}! Twoje zgłoszenie zostało zapisane.\nKwota należna: ${amount(data.amount_due_cents)}.`;
    return { subject: subject.replace(/[\r\n]/g, " "), ...galaConfirmation(data, "Dziękujemy za zgłoszenie", body, "Do zobaczenia na gali!") };
  }
  const content = isDiscount
    ? `<p>Gratulacje, ${firstName}!</p><p>Twoja grupa osiągnęła wymaganą liczbę uczestników. Uzyskujesz prawo do zniżki w wysokości <strong>${htmlEscape(amount(data.discount_cents))}</strong>.</p><p>Kwota należna po uwzględnieniu zniżki: <strong>${htmlEscape(amount(data.amount_due_cents))}</strong>.</p>`
    : `<p>Dziękujemy za rejestrację, ${firstName}.</p><p>Twoje zgłoszenie zostało zapisane w systemie ${eventName}.</p><p>Kwota należna: <strong>${htmlEscape(amount(data.amount_due_cents))}</strong>.</p>`;
  const html = `<!doctype html><html lang="pl"><body style="margin:0;background:#171111;color:#2a211d;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#171111;padding:32px 12px"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#f0e9de"><tr><td style="padding:28px 34px;border-bottom:1px solid #c6a674;text-align:center;color:#241a19;font-family:Georgia,serif;letter-spacing:3px">HOLLYWOOD <span style="color:#8c6437">GALA</span></td></tr><tr><td style="padding:36px 34px;font-size:15px;line-height:1.75">${content}<p style="margin-top:30px;color:#806442;font-family:Georgia,serif">Do zobaczenia,<br />${eventName}</p></td></tr><tr><td style="padding:18px 34px;background:#6a202a;color:#e8dbcc;text-align:center;font-size:10px;letter-spacing:1px">WIADOMOŚĆ ORGANIZACYJNA · HOLLYWOOD GALA</td></tr></table></td></tr></table></body></html>`;
  const text = isDiscount
    ? `Gratulacje, ${String(data.first_name ?? "")}. Twoja grupa osiągnęła wymagany próg. Uzyskujesz prawo do zniżki ${amount(data.discount_cents)}. Kwota należna: ${amount(data.amount_due_cents)}.`
    : `Dziękujemy za rejestrację na ${String(data.event_name ?? "Hollywood Gala")}. Kwota należna: ${amount(data.amount_due_cents)}.`;
  return { subject, html, text };
}

async function deliver(message: OutboxMessage, admin: WorkerClient, apiKey: string, from: string) {
  const rendered = renderEmail(message);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotency_key,
      },
      body: JSON.stringify({ from, to: [message.recipient], subject: rendered.subject, html: rendered.html, text: rendered.text }),
      signal: AbortSignal.timeout(8_000),
    });
    const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
    if (!response.ok || !result.id) {
      const { error } = await admin.rpc("finish_email_outbox", {
        p_outbox_id: message.id,
        p_lease_token: message.lease_token,
        p_succeeded: false,
        p_error: result.message ?? `Resend API returned ${response.status}`,
        p_result_unknown: response.status >= 500 || (response.status === 409 && Boolean(result.message?.includes("concurrent"))),
      });
      if (error) console.error("Outbox item could not record provider failure", message.id);
      return;
    }
    const { error } = await admin.rpc("finish_email_outbox", {
      p_outbox_id: message.id,
      p_lease_token: message.lease_token,
      p_succeeded: true,
      p_resend_id: result.id,
      p_error: null,
      p_result_unknown: false,
    });
    if (error) console.error("Outbox item could not record provider acceptance", message.id);
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Network error";
    const { error: finishError } = await admin.rpc("finish_email_outbox", {
      p_outbox_id: message.id,
      p_lease_token: message.lease_token,
      p_succeeded: false,
      p_error: messageText,
      p_result_unknown: true,
    });
    if (finishError) console.error("Outbox item could not record network failure", message.id);
  }
}

async function cleanExpiredUploads(admin: WorkerClient) {
  const cutoff = new Date().toISOString();
  const { data: expired, error } = await admin.from("upload_tickets")
    .select("id, object_path")
    .in("status", ["issued", "uploaded"])
    .lt("expires_at", cutoff)
    .limit(100);
  if (error || !expired?.length) return;

  const paths = expired.map((ticket) => ticket.object_path);
  const { error: storageError } = await admin.storage.from("minor-consents").remove(paths);
  if (storageError) {
    console.error("Expired consent uploads could not be removed", expired.length);
    return;
  }
  const ids = expired.map((ticket) => ticket.id);
  const { error: ticketError } = await admin.from("upload_tickets").delete().in("id", ids);
  if (ticketError) console.error("Expired upload tickets could not be removed", expired.length);
}

export default async function handler() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!url || !serviceRoleKey) {
    console.error("Outbox worker is missing Supabase server credentials");
    return;
  }
  const admin = createWorkerClient(url, serviceRoleKey);
  await cleanExpiredUploads(admin);
  if (!resendKey || !from) {
    console.error("Outbox worker is missing Resend configuration; queued messages remain pending");
    return;
  }

  const { data, error } = await admin.rpc("claim_email_outbox", { p_limit: 8 });
  if (error) {
    console.error("Outbox worker could not claim messages");
    return;
  }
  const messages = (data ?? []) as OutboxMessage[];
  await Promise.all(messages.map((message) => deliver(message, admin, resendKey, from)));
}

