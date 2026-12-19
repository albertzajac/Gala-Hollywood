import test from "node:test";
import assert from "node:assert/strict";
import { deliver, renderEmail } from "../../src/lib/mail/worker.ts";

const makeMessage = () => ({
  id: "mail-1", recipient: "test@example.invalid", mail_type: "registration_confirmation" as const,
  participant_id: "person-1", registration_id: "reg-1", group_id: null,
  idempotency_key: "registration-confirmation:reg-1", lease_token: "lease-1", attempts: 1,
  template_data: { first_name: "Anna", event_name: "Gala Hollywood", amount_due_cents: 15000 },
});

test("renders a personalized accessible email", () => {
  const message = makeMessage();
  Object.assign(message.template_data, { favorite_color_hex: "#267044" });
  const rendered = renderEmail(message);
  assert.match(rendered.html, /#267044/);
  assert.match(rendered.text, /Anna/);
  assert.match(rendered.subject, /Gala Hollywood/);
});

test("color lookup failure still sends to Resend and records acceptance", async () => {
  const calls: string[] = [];
  const query = {
    select() { return this; }, abortSignal() { return this; }, eq() { return this; },
    async maybeSingle() { return { data: null, error: { code: "42703" } }; },
  };
  const update = {
    update() { return this; }, eq() { return this; }, select() { return this; }, abortSignal() { return this; },
    async maybeSingle() { return { data: { id: "mail-1" }, error: null }; },
  };
  const admin = {
    from(table: string) { return table === "participants" ? query : update; },
    async rpc(name: string, args: { p_succeeded: boolean }) { calls.push(`${name}:${args.p_succeeded}`); return { error: null }; },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.resend.com/emails");
    const body = JSON.parse(String(init?.body));
    assert.match(body.html, /#6A202A/);
    calls.push("resend");
    return Response.json({ id: "resend-test" });
  };
  try {
    await deliver(makeMessage(), admin as never, "test-key", "Gala <mail@example.invalid>");
    assert.deepEqual(calls, ["resend", "finish_email_outbox:true"]);
  } finally { globalThis.fetch = originalFetch; }
});

test("provider rejection is recorded as a failure", async () => {
  const message = makeMessage();
  Object.assign(message.template_data, { favorite_color_hex: "#267044" });
  let recorded: Record<string, unknown> | undefined;
  const admin = { async rpc(_name: string, args: Record<string, unknown>) { recorded = args; return { error: null }; } };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ message: "Invalid sender" }, { status: 422 });
  try {
    await deliver(message, admin as never, "test-key", "Gala <mail@example.invalid>");
    assert.equal(recorded?.p_succeeded, false);
    assert.equal(recorded?.p_error, "Invalid sender");
  } finally { globalThis.fetch = originalFetch; }
});
