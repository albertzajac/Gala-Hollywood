import assert from "node:assert/strict";
import test from "node:test";
import { normalizeGroupName } from "../../src/lib/registration/group-name.ts";
import { isDocumentMetadataAllowed } from "../../src/lib/registration/document-validation.ts";
import { InputValidationError, parseRegistrationInput } from "../../src/lib/registration/validation.ts";

const baseInput = {
  idempotencyKey: "11111111-1111-4111-8111-111111111111",
  registrationType: "individual",
  firstName: "Anna",
  lastName: "Kowalska",
  email: "anna@example.com",
  parishName: "Parafia św. Anny",
  age: 24,
  groupName: null,
  termsAccepted: true,
  privacyNoticeAcknowledged: true,
  communicationsConsent: false,
};

test("normalizes Polish group names, surrounding spaces and Unicode composition", () => {
  assert.equal(normalizeGroupName("  GOŁĘBIE  "), normalizeGroupName("gołębie"));
  assert.equal(normalizeGroupName("GOŁĘBIE"), normalizeGroupName("gołe\u0328bie"));
});

test("accepts a valid individual registration", () => {
  const parsed = parseRegistrationInput(baseInput);
  assert.equal(parsed.registrationType, "individual");
  assert.equal(parsed.groupName, null);
  assert.equal(parsed.email, "anna@example.com");
});

test("accepts grouped registration and normalizes its label to NFC", () => {
  const parsed = parseRegistrationInput({ ...baseInput, registrationType: "group", groupName: "  Gołębie  " });
  assert.equal(parsed.groupName, "Gołębie");
});

test("rejects malformed email, invalid acknowledgement types, and unexpected individual group", () => {
  assert.throws(() => parseRegistrationInput({ ...baseInput, email: "anna@" }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, termsAccepted: "false" }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, privacyNoticeAcknowledged: null }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, groupName: "Nieoczekiwane" }), InputValidationError);
});

test("preserves unchecked acknowledgements for the event-specific database rules", () => {
  const parsed = parseRegistrationInput({ ...baseInput, termsAccepted: false, privacyNoticeAcknowledged: false });
  assert.equal(parsed.termsAccepted, false);
  assert.equal(parsed.privacyNoticeAcknowledged, false);
});

test("does not record a communications checkbox consent", () => {
  assert.equal(parseRegistrationInput({ ...baseInput, communicationsConsent: true }).communicationsConsent, false);
});

test("requires a document for a minor when the event requires guardian consent", () => {
  assert.throws(() => parseRegistrationInput({ ...baseInput, age: 17 }), /dołącz zgodę/iu);
});

test("accepts an on-site consent pledge only for a minor without an uploaded document", () => {
  const document = { path: "staging/22222222-2222-4222-8222-222222222222", filename: "zgoda.pdf", contentType: "application/pdf", sizeBytes: 1234 };
  assert.equal(parseRegistrationInput({ ...baseInput, age: 17, consentOnSite: true }).consentOnSite, true);
  assert.throws(() => parseRegistrationInput({ ...baseInput, consentOnSite: true }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, age: 17, consentOnSite: true, document }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, consentOnSite: "true" }), InputValidationError);
});

test("accepts a verified-document reference for a minor and allows optional documents when disabled", () => {
  const document = { path: "staging/22222222-2222-4222-8222-222222222222", filename: "zgoda.pdf", contentType: "application/pdf", sizeBytes: 1234 };
  assert.equal(parseRegistrationInput({ ...baseInput, age: 17, document }).document?.path, document.path);
  assert.equal(parseRegistrationInput({ ...baseInput, age: 17 }, false).document, null);
});

test("rejects unsupported, invalid, or adult-attached documents", () => {
  const malformed = { path: "public/file.pdf", filename: "file.pdf", contentType: "application/pdf", sizeBytes: 10 };
  const unsupported = { path: "staging/22222222-2222-4222-8222-222222222222", filename: "file.svg", contentType: "image/svg+xml", sizeBytes: 10 };
  assert.throws(() => parseRegistrationInput({ ...baseInput, age: 17, document: malformed }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, age: 17, document: unsupported }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, document: { ...malformed, path: "staging/22222222-2222-4222-8222-222222222222" } }), /nie jest wymagany/u);
});

test("enforces the configured document type and maximum file size", () => {
  const allowed = ["application/pdf", "image/jpeg"];
  assert.equal(isDocumentMetadataAllowed("application/pdf", 1024, 2048, allowed), true);
  assert.equal(isDocumentMetadataAllowed("image/png", 1024, 2048, allowed), false);
  assert.equal(isDocumentMetadataAllowed("application/pdf", 2049, 2048, allowed), false);
  assert.equal(isDocumentMetadataAllowed("application/pdf", 0, 2048, allowed), false);
});

test("rejects invalid ages and idempotency keys", () => {
  assert.throws(() => parseRegistrationInput({ ...baseInput, age: 0 }), InputValidationError);
  assert.throws(() => parseRegistrationInput({ ...baseInput, idempotencyKey: "not-a-uuid" }), InputValidationError);
});
