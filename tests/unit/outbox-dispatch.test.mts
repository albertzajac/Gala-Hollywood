import test from "node:test";
import assert from "node:assert/strict";
import { dispatchFresh, processRegistrationConfirmation } from "../../src/lib/mail/worker.ts";
import scheduled, { config } from "../../netlify/functions/outbox-worker.mts";

test("manual, broadcast, discounts, retry and scheduled delivery share leases", async t => {
  const savedFetch = globalThis.fetch;
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://gala.invalid",
    SUPABASE_SERVICE_ROLE_KEY: "test-key",
    RESEND_API_KEY: "mock", RESEND_FROM_EMAIL: "test@example.invalid",
  };
  for (const [key, value] of Object.entries(env)) {
    const old = process.env[key];
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
    process.env[key] = value;
  }
  t.after(() => { globalThis.fetch = savedFetch; });
  const messages = [
    ["manual:one", "organizer_message"], ["broadcast:abc:1", "organizer_message"],
    ["broadcast:abc:2", "organizer_message"], ["discount-entitlement:1", "group_discount"],
    ["discount-entitlement:2", "group_discount"], ["registration-confirmation:r", "registration_confirmation"],
    ["manual:retry", "organizer_message"], ["manual:scheduled", "organizer_message"],
    ["discount-entitlement:cancelled", "group_discount"],
  ].map(([key, type], index) => ({
    id: String(index), idempotency_key: key, mail_type: type, attempts: 0,
    status: index === 8 ? "cancelled" : "pending", lease_token: "",
    participant_id: index ? String(index) : null, recipient: "test" + index + "@example.invalid",
    template_data: { first_name: "Ala", discount_cents: 1500, amount_due_cents: 8900,
      custom: type === "organizer_message" ? { subject: "Plan", body: "Start o 19" } : undefined,
      favorite_color_hex: index === 0 ? undefined : "#006A4E" },
  }));
  const sends: string[] = [];
  const failures: string[] = [];
  const matches = (filter: string | null, value: string) =>
    filter === null || filter === "eq." + value || (filter.startsWith("in.(") &&
      filter.slice(4, -1).split(",").map(x => x.replaceAll('"', "")).includes(value));
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const q = url.searchParams;
    const path = url.pathname;
    const body = req.body ? await req.json() : {};
    if (url.hostname === "api.resend.com") {
      const key = req.headers.get("Idempotency-Key") ?? "";
      sends.push(key);
      if (!body.html.includes("#006A4E")) failures.push("color " + key);
      if (key.startsWith("discount") && !body.text.includes("15,00")) failures.push("discount");
      if (key.startsWith("manual") && body.subject !== "Plan") failures.push("template");
      return Response.json({ id: "sent-" + key });
    }
    if (path.endsWith("/participants")) return Response.json([{ favorite_color_hex: "#006A4E" }]);
    if (path.endsWith("/email_outbox")) {
      const rows = messages.filter(row => matches(q.get("id"), row.id) &&
        matches(q.get("status"), row.status) && matches(q.get("mail_type"), row.mail_type) &&
        matches(q.get("idempotency_key"), row.idempotency_key) && matches(q.get("attempts"), String(row.attempts)));
      if (req.method === "PATCH") {
        if (body.status === "sending" && (!body.lease_token || q.get("attempts") !== "eq.0" ||
          q.get("status") !== "eq.pending" || q.get("resend_id") !== "is.null")) failures.push("unsafe claim");
        rows.forEach(row => Object.assign(row, body));
        if (body.template_data) return Response.json({ id: "0" });
      }
      return Response.json(rows);
    }
    if (path.endsWith("/claim_registration_confirmation") || path.endsWith("/claim_email_outbox")) {
      const rows = messages.filter(row => row.status === "pending" &&
        (!body.p_registration_id || row.mail_type === "registration_confirmation")).slice(0, body.p_limit ?? 1);
      rows.forEach(row => { row.status = "sending"; row.lease_token = "worker-token"; });
      return Response.json(rows);
    }
    if (path.endsWith("/finish_email_outbox")) {
      const row = messages.find(row => row.id === body.p_outbox_id);
      if (!row || row.status !== "sending" || row.lease_token !== body.p_lease_token || !body.p_succeeded)
        failures.push("finish");
      if (row) row.status = "sent";
      return new Response(null, { status: 204 });
    }
    if (path.endsWith("/upload_tickets")) return Response.json([]);
    failures.push(path);
    return Response.json({}, { status: 400 });
  };
  assert.equal(config.schedule, "* * * * *");
  await processRegistrationConfirmation("r");
  assert.deepEqual(sends, ["registration-confirmation:r"]);
  assert.equal(await dispatchFresh({ keys: ["manual:one"] }), 1);
  assert.equal(await dispatchFresh({ keys: ["manual:one"] }), 0);
  assert.equal(await dispatchFresh({ keys: ["broadcast:abc:1", "broadcast:abc:2"] }), 2);
  assert.equal(await dispatchFresh({ discounts: true }), 2);
  assert.equal(await dispatchFresh({ discounts: true }), 0);
  assert.equal(await dispatchFresh({ retryId: "6" }), 1);
  await Promise.all([scheduled(), dispatchFresh({ keys: ["manual:scheduled"] })]);
  assert.deepEqual(failures, []);
  assert.deepEqual(sends.sort(), messages.slice(0, 8).map(m => m.idempotency_key).sort());
  assert.equal(messages[8].status, "cancelled");
});
