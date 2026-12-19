import test from "node:test";
import assert from "node:assert/strict";
import { participantCsv, participantWorkbook, type ExportRow } from "../../src/lib/exports/participants.ts";
import { consentFilename, consentPdf } from "../../src/lib/exports/consents.ts";

const example: ExportRow = {
  registration_id: "1", first_name: "Łucja", last_name: "Żółć", email: "test@example.invalid", age: 16,
  parish_name: 'Świętego "Jana"; Filia', registration_type: "group", group_name: "Grupa 1", discount_cents: 1500,
  amount_due_cents: 12050, amount_paid_cents: 12050, refunded_cents: 0, payment_status: "paid",
  registration_status: "confirmed", registered_at: "2026-07-01T22:15:30Z", has_minor_document: true,
  minor_consent_on_site_at: null, favorite_color_name: "zieleń", total_count: 1,
};

test("CSV uses a BOM, Windows rows, Polish amounts, local time and distinct consent statuses", () => {
  const csv = participantCsv([example, { ...example, has_minor_document: false, minor_consent_on_site_at: "2026-01-01" },
    { ...example, age: 19, has_minor_document: false }, { ...example, has_minor_document: false }]);
  assert.ok(csv.startsWith('\uFEFF"Imię";"Nazwisko"'));
  assert.ok(csv.includes('"Świętego ""Jana""; Filia"'));
  assert.ok(csv.includes(';15,00;120,50;120,50;0,00;'));
  assert.ok(csv.includes("02.07.2026 00:15:30"));
  assert.equal(csv.split("\r\n").length, 6);
  for (const status of ["Przesłana", "Do oddania na miejscu", "Nie dotyczy", "Brak"]) assert.ok(csv.includes(status));
  for (const sign of ["=", "+", "-", "@"]) {
    const row = participantCsv([{ ...example, first_name: "\r\n\t " + sign + "TEST", registered_at: "2026-12-19T13:00:00Z" }]);
    assert.ok(row.includes('"\'' + sign + 'TEST"'));
    assert.equal(row.split("\r\n").length, 3);
    assert.ok(row.includes("19.12.2026 14:00:00"));
  }
});

test("XLSX exports a worksheet with or without matches", async () => {
  for (const rows of [[], [example]]) {
    const bytes = new Uint8Array(await participantWorkbook(rows));
    assert.deepEqual([...bytes.slice(0, 4)], [80, 75, 3, 4]);
    assert.ok(new TextDecoder().decode(bytes).includes("xl/worksheets/sheet1.xml"));
  }
});

test("PDF names are lowercase, path-safe, bounded, and unique after normalization", () => {
  const used = new Set<string>();
  assert.equal(consentFilename("ŁUCJA", "Żółć", used), "łucja żółć zgoda gala hollywood.pdf");
  assert.equal(consentFilename("łucja", "Żółć".normalize("NFD"), used), "łucja żółć zgoda gala hollywood (2).pdf");
  assert.doesNotMatch(consentFilename("../A", "B:|/\\?*", used), /[/\\:*|?]/);
  assert.ok(Buffer.byteLength(consentFilename("Ą".repeat(80), "Ł".repeat(100), used)) < 200);
});

test("PDF content is preserved, and mismatched files are rejected", async () => {
  const bytes = new TextEncoder().encode("%PDF-1.6\n%%EOF");
  const info = { contentType: "application/pdf" as const, size: bytes.length, sha256: null };
  assert.deepEqual(await consentPdf(bytes.buffer, info), bytes);
  await assert.rejects(consentPdf(bytes.buffer, { ...info, sha256: "0".repeat(64) }));
  await assert.rejects(consentPdf(bytes.buffer, { ...info, size: bytes.length + 1 }));
  await assert.rejects(consentPdf(new ArrayBuffer(bytes.length), info));
});
