import assert from "node:assert/strict";
import test from "node:test";
import { defaultCopy, resolveSiteCopy } from "../../src/lib/customization.ts";

test("updates old default copy while preserving organizer edits", () => {
  const copy = resolveSiteCopy({
    brand: "Hollywood Gala",
    introTitle: "Własny tytuł wydarzenia",
    countdownKicker: "HOLLYWOOD GALA",
    unknownKey: "ignored",
  });
  assert.equal(copy.brand, "Strona wydarzenia");
  assert.equal(copy.introTitle, "Własny tytuł wydarzenia");
  assert.equal(copy.countdownKicker, defaultCopy.countdownKicker);
  assert.equal("unknownKey" in copy, false);
});

test("uses defaults for missing or invalid values", () => {
  assert.deepEqual(resolveSiteCopy(null), defaultCopy);
  assert.equal(resolveSiteCopy({ intro: 42 }).intro, defaultCopy.intro);
});
