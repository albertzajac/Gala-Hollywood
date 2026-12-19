import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_GALA_COLOR, readableInk, resolveFavoriteColor } from "../../src/lib/registration/favorite-color.ts";

test("Polish names are normalized", () => {
  assert.deepEqual(resolveFavoriteColor("  BORDOWY "), { hex: "#6A202A", recognized: true });
  assert.deepEqual(resolveFavoriteColor("butelkowa zieleń"), { hex: "#006A4E", recognized: true });
  assert.equal(resolveFavoriteColor("butelkowa zielen").hex, "#006A4E");
  assert.equal(resolveFavoriteColor("ŻÓŁTY").hex, "#E4BC3F");
  assert.equal(resolveFavoriteColor("purpurowy").recognized, true);
});

test("unknown and unsafe values use the gala palette", () => {
  for (const value of ["", "nieznany", "__proto__", "constructor", "<script>"]) {
    assert.deepEqual(resolveFavoriteColor(value), { hex: DEFAULT_GALA_COLOR, recognized: false });
  }
});

test("text remains legible on dark and light backgrounds", () => {
  assert.equal(readableInk("#006A4E"), "#FFFFFF");
  assert.equal(readableInk("#F4F1EA"), "#000000");
});
