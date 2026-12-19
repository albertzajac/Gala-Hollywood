import test from "node:test";
import assert from "node:assert/strict";
import { processRegistrationConfirmation } from "../../src/lib/mail/worker.ts";

test("immediate confirmation claims the registration and sends its color", async (t) => {
  const keys = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY", "RESEND_FROM_EMAIL"] as const;
  const previous = keys.map(key => process.env[key]);
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "test-key",
    RESEND_API_KEY: "test-key", RESEND_FROM_EMAIL: "gala@example.invalid",
  });
  const calls: string[] = [];
  let sent: Record<string, unknown> | undefined;
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    calls.push(url.pathname);
    if (url.pathname.endsWith("/claim_registration_confirmation")) {
      assert.equal(JSON.parse(String(init?.body)).p_registration_id, "registration-1");
      return Response.json([{ id: "mail-1", recipient: "anna@example.invalid", participant_id: "person-1",
        mail_type: "registration_confirmation", idempotency_key: "confirmation-1", lease_token: "lease-1",
        template_data: { first_name: "Anna", event_name: "Gala Hollywood" } }]);
    }
    if (url.pathname.endsWith("/participants")) return Response.json([{ favorite_color_hex: "#006A4E" }]);
    if (url.hostname === "api.resend.com") {
      sent = JSON.parse(String(init?.body));
      return Response.json({ id: "resend-1" });
    }
    if (url.pathname.endsWith("/finish_email_outbox")) return new Response(null, { status: 204 });
    throw new Error("Unexpected request: " + url.pathname);
  });
  try {
    await processRegistrationConfirmation("registration-1");
    assert.deepEqual(calls, ["/rest/v1/rpc/claim_registration_confirmation", "/rest/v1/participants",
      "/emails", "/rest/v1/rpc/finish_email_outbox"]);
    assert.match(String(sent?.html), /bgcolor="#006A4E"/);
    assert.deepEqual(sent?.to, ["anna@example.invalid"]);
  } finally {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
  }
});
