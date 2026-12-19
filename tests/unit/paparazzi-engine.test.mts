import test from "node:test";
import assert from "node:assert/strict";
import { freshWorld, runnerScore } from "../../src/app/paparazzi-scene.ts";
import { advanceRunner, runnerSpeed } from "../../src/app/paparazzi-engine.ts";

test("speed increases on every level, strongly after ten", () => {
  for (let level = 1; level < 100; level++) assert.ok(runnerSpeed(level + 1) > runnerSpeed(level));
  assert.ok(runnerSpeed(20) > 2 * runnerSpeed(10));
  assert.ok(runnerSpeed(30) - runnerSpeed(29) > runnerSpeed(11) - runnerSpeed(10));
});

test("blue coins appear from level ten and have half the previous chance", () => {
  const first = freshWorld();
  first.elapsed = 108; first.next = 0;
  advanceRunner(first, .01, () => .5);
  assert.ok(first.objects.some(o => o.kind === "blue"));
  for (const [roll, expected] of [[.05, true], [.10, false]] as const) {
    const w = freshWorld();
    w.elapsed = 120; w.next = 0; w.blueSpawned = true;
    advanceRunner(w, .01, () => roll);
    assert.equal(w.objects.some(o => o.kind === "blue"), expected);
  }
  const early = freshWorld(); early.next = 0;
  advanceRunner(early, .01, () => 0);
  assert.ok(!early.objects.some(o => o.kind === "blue"));
});

test("flight gives four times the coin and obstacle points", () => {
  const w = freshWorld(); w.next = 20; w.flight = 5;
  w.objects = [{ lane: 1, depth: .95, kind: "coin" }, { lane: 0, depth: .95, kind: "camera" }];
  assert.equal(advanceRunner(w, .02), false);
  assert.equal(w.coins, 1); assert.equal(w.passed, 1);
  assert.equal(runnerScore(w), 140);
  assert.ok(w.bonus > 105 && w.bonus < 106);
});

test("flight also multiplies survival points and stacks with double", () => {
  const w = freshWorld(); w.next = 20; w.flight = 5; w.double = 5;
  w.objects = [{ lane: 1, depth: .95, kind: "coin" }];
  advanceRunner(w, .02);
  assert.equal(runnerScore(w), 200);
  const survival = freshWorld(); survival.next = 20; survival.objects = []; survival.flight = 2;
  for (let i = 0; i < 25; i++) advanceRunner(survival, .04);
  assert.ok(runnerScore(survival) >= 19 && runnerScore(survival) <= 20);
});

test("flight ends with a safe landing", () => {
  const w = freshWorld(); w.next = 20; w.flight = .01;
  w.objects = [{ lane: 1, depth: .95, kind: "camera" }];
  assert.equal(advanceRunner(w, .02), false);
  assert.equal(w.flight, 0); assert.ok(w.grace > 0);
});
