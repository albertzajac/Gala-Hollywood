import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const allowMutation = process.env.ALLOW_DESTRUCTIVE_CONCURRENCY_SMOKE === "YES";
const recipient = process.env.CONCURRENCY_TEST_RECIPIENT ?? "registration-smoke@example.invalid";

if (!url || !serviceRoleKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for a dedicated Supabase test project.");
if (!allowMutation) throw new Error("This smoke test writes records. Set ALLOW_DESTRUCTIVE_CONCURRENCY_SMOKE=YES only for a disposable test project.");
if (!recipient.endsWith("@example.invalid")) throw new Error("Use an @example.invalid recipient so the test cannot contact a real participant.");

const supabase = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
const { data: settings, error: settingsError } = await supabase.from("event_settings")
  .select("event_name,registrations_open,group_enabled,group_size_limit,discount_threshold,individual_price_cents,starts_at,venue_name,venue_address,terms_text,privacy_text")
  .eq("id", true).single();
assert.ifError(settingsError);
assert.ok(settings.registrations_open, "Open registrations in the disposable test project first.");
assert.ok(settings.group_enabled, "Enable group registration in the disposable test project first.");
assert.ok(settings.individual_price_cents !== null && settings.starts_at && settings.venue_name && settings.venue_address && settings.terms_text && settings.privacy_text,
  "Complete event settings in the disposable test project first.");
assert.ok(settings.group_size_limit >= 2);
assert.ok(settings.group_size_limit <= 100, "Set the disposable project's group limit to at most 100 before running this smoke test.");

const groupName = `Concurrent ${randomUUID()}`;
const created = [];

async function register(index, idempotencyKey = randomUUID()) {
  const args = {
    p_idempotency_key: idempotencyKey,
    p_registration_type: "group",
    p_first_name: `Test${index}`,
    p_last_name: "Smoke",
    p_email: recipient,
    p_parish_name: "Parafia testowa",
    p_age: 25,
    p_group_name: groupName,
    p_terms_accepted: true,
    p_privacy_notice_acknowledged: true,
    p_communications_consent: false,
    p_document_path: null,
    p_document_filename: null,
    p_document_mime_type: null,
    p_document_size_bytes: null,
    p_document_sha256_hex: null,
  };
  const result = await supabase.rpc("register_participant", args);
  return { ...result, args };
}

for (let index = 1; index < settings.group_size_limit; index += 1) {
  const result = await register(index);
  assert.ifError(result.error);
  assert.ok(result.data?.registration_id, `Could not create fixture participant ${index}.`);
  created.push({ registrationId: result.data.registration_id, idempotencyKey: result.args.p_idempotency_key, args: result.args });
}

const lastPlaceRace = await Promise.all([register(9001), register(9002)]);
const winners = lastPlaceRace.filter((result) => !result.error && result.data?.registration_id);
const rejected = lastPlaceRace.filter((result) => result.error);
assert.equal(winners.length, 1, "Exactly one concurrent registration must claim the last place.");
assert.equal(rejected.length, 1, "The other concurrent registration must receive a full-group error.");
assert.match(rejected[0].error.message, /GROUP_FULL/u);
created.push({ registrationId: winners[0].data.registration_id, idempotencyKey: winners[0].args.p_idempotency_key, args: winners[0].args });

const replay = await supabase.rpc("register_participant", winners[0].args);
assert.ifError(replay.error);
assert.equal(replay.data.registration_id, winners[0].data.registration_id, "Retrying an accepted idempotency key must return the original registration.");
assert.equal(replay.data.replayed, true);

const { data: fullPreview, error: fullPreviewError } = await supabase.rpc("preview_registration_group", { p_name: groupName });
assert.ifError(fullPreviewError);
assert.equal(fullPreview[0].active_count, settings.group_size_limit);
assert.equal(fullPreview[0].can_join, false, "A full group must reject another registration.");

// Test-only cleanup: keep the registration audit rows and history, but cancel one fixture through service-role access.
const removed = created[created.length - 1];
const { error: cancelError } = await supabase.from("registrations").update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancellation_note: "Concurrency smoke cleanup" })
  .eq("id", removed.registrationId);
assert.ifError(cancelError);
const { data: group, error: groupError } = await supabase.from("groups").select("id").eq("display_name", groupName).single();
assert.ifError(groupError);
const { error: reconcileError } = await supabase.rpc("reconcile_group_discount", { p_group_id: group.id, p_started_by_registration_id: null });
assert.ifError(reconcileError);
const { data: reopened, error: reopenedError } = await supabase.rpc("preview_registration_group", { p_name: groupName });
assert.ifError(reopenedError);
assert.equal(reopened[0].active_count, settings.group_size_limit - 1);
assert.equal(reopened[0].can_join, true, "Cancelling a registration must reopen the place.");

console.log(`Passed: ${settings.group_size_limit - 1} setup registrations, a two-request last-place race, idempotent retry, full-group denial, and reopening after cancellation for ${groupName}.`);
