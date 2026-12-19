import test from "node:test";
import assert from "node:assert/strict";
import { renderEmail } from "../../src/lib/mail/worker.ts";

for (const mail_type of ["registration_confirmation", "group_discount", "organizer_message"] as const) {
  test(mail_type + " uses the participant color and gold accents", () => {
    const result = renderEmail({
      id: "test", recipient: "test@example.invalid", participant_id: null, mail_type,
      registration_id: null, group_id: null, idempotency_key: "test", attempts: 0, lease_token: "test",
      template_data: { favorite_color_hex: "#006A4E", first_name: "Anna", event_name: "Gala Hollywood",
        custom: { subject: "Cześć {{name}}", heading: "<Gala>", body: "Witaj {{name}}", footer: "Do zobaczenia", image: "" } },
    });
    assert.match(result.html, /bgcolor="#006A4E"/);
    assert.match(result.html, /#c6a674/);
    assert.match(result.html, /&lt;Gala&gt;/);
    assert.equal(result.subject, "Cześć Anna");
  });
}

test("invalid colors use the default palette", () => {
  const result = renderEmail({
    id: "test", recipient: "test@example.invalid", participant_id: null, mail_type: "group_discount",
    registration_id: null, group_id: null, idempotency_key: "test", attempts: 0, lease_token: "test",
    template_data: { favorite_color_hex: "red;display:none" },
  });
  assert.match(result.html, /bgcolor="#6A202A"/);
  assert.doesNotMatch(result.html, /display:none/);
});
