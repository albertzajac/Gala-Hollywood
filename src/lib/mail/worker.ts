import { createClient } from "@supabase/supabase-js";
import { DEFAULT_GALA_COLOR, readableInk } from "../registration/favorite-color.ts";

type OutboxMessage = {
  id: string;
  recipient: string;
  mail_type: "registration_confirmation" | "group_discount" | "organizer_message";
  participant_id: string | null;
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

function galaEmail(data: Record<string, unknown>, heading: string, body: string, footer: string, imageUrl: unknown, mailType: OutboxMessage["mail_type"]) {
  const rawColor = String(data.favorite_color_hex ?? "");
  const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : DEFAULT_GALA_COLOR;
  const ink = readableInk(color);
  const event = htmlEscape(data.event_name ?? "Gala Hollywood");
  const label = mailType === "registration_confirmation" ? "POTWIERDZENIE ZAPISU"
    : mailType === "group_discount" ? "ZNIŻKA GRUPOWA" : "WIADOMOŚĆ ORGANIZACYJNA";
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
<p style="margin:8px 0 0;color:${ink};font-size:12px;letter-spacing:2px">${label}</p></td></tr>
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

export function renderEmail(message: OutboxMessage) {
  const data = message.template_data ?? {};
  const custom = data.custom as Record<string, unknown> | undefined;
  const event = String(data.event_name ?? "Gala Hollywood");
  const name = String(data.first_name ?? "Uczestniku");
  const substitutions: Record<string, string> = {
    name, event, amount: amount(data.amount_due_cents), discount: amount(data.discount_cents),
  };
  const fill = (value: unknown) => String(value ?? "")
    .replace(/[^.!?\n]*\{\{id\}\}[^.!?\n]*[.!?]?/gi, "")
    .replace(/\{\{(name|event|amount|discount)\}\}/g, (_, key: string) => substitutions[key]).trim();
  let subject: string, heading: string, body: string, footer: string;
  if (custom && (message.mail_type !== "group_discount" || (fill(custom.subject) && fill(custom.body)))) {
    subject = fill(custom.subject);
    heading = fill(custom.heading);
    body = fill(custom.body);
    footer = fill(custom.footer);
  } else if (message.mail_type === "group_discount") {
    subject = "Zniżka grupowa — " + event;
    heading = "Twoja grupa ma zniżkę";
    body = "Gratulacje, " + name + "! Twoja grupa osiągnęła wymagany próg. Zniżka wynosi " +
      substitutions.discount + ". Kwota należna: " + substitutions.amount + ".";
    footer = "Do zobaczenia na gali!";
  } else if (message.mail_type === "registration_confirmation") {
    subject = "Potwierdzenie rejestracji — " + event;
    heading = "Dziękujemy za zgłoszenie";
    body = "Cześć, " + name + "! Twoje zgłoszenie zostało zapisane.\nKwota należna: " + substitutions.amount + ".";
    footer = "Do zobaczenia na gali!";
  } else {
    subject = "Wiadomość organizacyjna — " + event;
    heading = "Wiadomość organizacyjna";
    body = "";
    footer = event;
  }
  return {
    subject: subject.replace(/[\r\n]/g, " ").slice(0, 250),
    ...galaEmail(data, heading, body, footer, custom?.image, message.mail_type),
  };
}

// Color is optional. A failed lookup must never prevent an email from being sent.
async function applyParticipantColor(message: OutboxMessage, admin: WorkerClient): Promise<false | void> {
  if (/^#[0-9a-f]{6}$/i.test(String(message.template_data?.favorite_color_hex ?? ""))) return;
  let color = DEFAULT_GALA_COLOR;
  try {
    const query = admin.from("participants").select("favorite_color_hex").abortSignal(AbortSignal.timeout(1_500));
    const { data, error } = message.participant_id
      ? await query.eq("id", message.participant_id).maybeSingle()
      : await query.eq("email", message.recipient.trim().toLowerCase())
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    if (typeof data?.favorite_color_hex === "string" && /^#[0-9a-f]{6}$/i.test(data.favorite_color_hex)) {
      color = data.favorite_color_hex;
    }
  } catch {
    console.warn("Using default email color after lookup failure", message.id);
  }
  const template = { ...message.template_data, favorite_color_hex: color };
  // Save the color before sending so retries use the same Resend payload.
  try {
    const { data, error } = await admin.from("email_outbox").update({ template_data: template })
      .eq("id", message.id).eq("lease_token", message.lease_token).eq("status", "sending")
      .select("id").abortSignal(AbortSignal.timeout(1_500)).maybeSingle();
    if (!error && !data) return false; // The item is no longer leased to this worker.
    if (error) throw error;
    message.template_data = template;
  } catch {
    // Keep the original payload for retries when the snapshot cannot be saved.
    console.warn("Could not save optional email color", message.id);
  }
}

export async function deliver(message: OutboxMessage, admin: WorkerClient, apiKey: string, from: string, timeoutMs = 8_000) {
  if (await applyParticipantColor(message, admin) === false) return false;
  try {
    const rendered = renderEmail(message);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotency_key,
      },
      body: JSON.stringify({ from, to: [message.recipient], subject: rendered.subject, html: rendered.html, text: rendered.text }),
      signal: AbortSignal.timeout(timeoutMs),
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
      return false;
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
    return true;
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
    return false;
  }
}

// Try this registration immediately. The scheduled worker can retry any pending delivery.
export async function processRegistrationConfirmation(registrationId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!url || !serviceRoleKey || !resendKey || !from) {
    console.error("Immediate confirmation is missing server email configuration");
    return;
  }
  const admin = createWorkerClient(url, serviceRoleKey);
  const { data, error } = await admin.rpc("claim_registration_confirmation", {
    p_registration_id: registrationId,
  }).abortSignal(AbortSignal.timeout(4_000));
  if (error) {
    console.error("Could not claim registration confirmation", registrationId, error.code);
    return;
  }
  const message = (data as OutboxMessage[] | null)?.[0];
  if (message) await deliver(message, admin, resendKey, from, 5_000);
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

type Target = { keys: string[] } | { retryId: string } | { discounts: true };

// Each first attempt is claimed with a conditional UPDATE. If the scheduled
// worker won the race, the row is no longer pending and is not returned.
async function claimFresh(admin: WorkerClient, target: Target) {
  let ids: string[] = [];
  if ("discounts" in target) {
    const { data, error } = await admin.from("email_outbox").select("id")
      .eq("mail_type", "group_discount").eq("status", "pending").eq("attempts", 0)
      .lte("next_attempt_at", "now").is("resend_id", null).eq("result_unknown", false)
      .order("queued_at").limit(4)
      .abortSignal(AbortSignal.timeout(2500));
    if (error) throw error;
    ids = (data ?? []).map(row => row.id);
    if (!ids.length) return [];
  }
  const now = new Date().toISOString();
  let query = admin.from("email_outbox").update({
    status: "sending", attempts: 1, locked_at: now, last_attempt_at: now,
    updated_at: now, lease_token: crypto.randomUUID(),
  }).eq("status", "pending").eq("attempts", 0).is("resend_id", null).eq("result_unknown", false);
  if ("keys" in target) query = query.eq("mail_type", "organizer_message").in("idempotency_key", target.keys);
  else if ("retryId" in target) query = query.eq("id", target.retryId).lte("next_attempt_at", "now");
  else query = query.eq("mail_type", "group_discount").in("id", ids);
  const { data, error } = await query.select("*").abortSignal(AbortSignal.timeout(3000));
  if (error) throw error;
  return (data ?? []) as OutboxMessage[];
}

function mailConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!url || !key || !apiKey || !from) throw new Error("Missing mail configuration");
  return { admin: createWorkerClient(url, key), apiKey, from };
}
type MailConfig = ReturnType<typeof mailConfig>;

async function sendChunk(config: MailConfig, messages: OutboxMessage[]) {
  const results = await Promise.allSettled(messages.map(message =>
    deliver(message, config.admin, config.apiKey, config.from, 5000)));
  const accepted = results.filter(r => r.status === "fulfilled" && r.value).length;
  if (accepted < messages.length) console.warn("Mail batch incomplete", { accepted, claimed: messages.length });
  return accepted;
}

// Only work on rows already committed to the outbox. Never insert a second
// copy on timeout. Remaining rows and retries belong to the scheduled worker.
export async function dispatchFresh(target: Target, budgetMs = 12_000) {
  let accepted = 0;
  try {
    const config = mailConfig();
    const end = Date.now() + budgetMs;
    let offset = 0;
    do {
      if ("keys" in target && offset >= target.keys.length) break;
      const chunk = "keys" in target ? { keys: target.keys.slice(offset, offset + 4) } : target;
      const messages = await claimFresh(config.admin, chunk);
      const sent = await sendChunk(config, messages);
      accepted += sent;
      offset += 4;
      if ("retryId" in target || sent < messages.length ||
        ("discounts" in target && messages.length < 4) ||
        ("keys" in target && offset >= target.keys.length)) break;
      await new Promise(resolve => setTimeout(resolve, 1050));
    } while (Date.now() < end);
  } catch (error) {
    console.error("Immediate mail dispatch unavailable, leaving queued mail for retry",
      (error as { code?: string })?.code ?? "configuration or connection");
  }
  return accepted;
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
  if (!resendKey || !from) {
    console.error("Outbox worker is missing Resend configuration; queued messages remain pending");
    await cleanExpiredUploads(admin);
    return;
  }
  const end = Date.now() + 15_000;
  let claimed = 0, accepted = 0;
  do {
    const { data, error } = await admin.rpc("claim_email_outbox", { p_limit: 4 })
      .abortSignal(AbortSignal.timeout(3500));
    if (error) {
      console.error("Outbox worker could not claim messages", error.code);
      break;
    }
    const messages = (data ?? []) as OutboxMessage[];
    if (!messages.length) break;
    claimed += messages.length;
    const sent = await sendChunk({ admin, apiKey: resendKey.trim(), from: from.trim() }, messages);
    accepted += sent;
    if (messages.length < 4 || sent < messages.length) break;
    await new Promise(resolve => setTimeout(resolve, 1050));
  } while (Date.now() < end);
  console.info("Outbox run", { claimed, accepted });
  try {
    await cleanExpiredUploads(admin);
  } catch {
    console.warn("Expired upload cleanup unavailable");
  }
}

