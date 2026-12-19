import test from "node:test";
import assert from "node:assert/strict";
import { freshWorld } from "../../src/app/paparazzi-scene.ts";
import { advanceRunner, runnerSpeed } from "../../src/app/paparazzi-engine.ts";

test("speed rises with level and stays playable", () => {
  assert.ok(runnerSpeed(10) > runnerSpeed(1));
  assert.ok(runnerSpeed(30) > runnerSpeed(10));
  assert.ok(runnerSpeed(1000) <= .7);
});
test("first blue coin appears from level ten", () => {
  const w = freshWorld();
  w.elapsed = 108; w.next = 0;
  advanceRunner(w, .01, () => .5);
  assert.ok(w.objects.some(o => o.kind === "blue"));
  const early = freshWorld(); early.next = 0;
  advanceRunner(early, .01, () => 0);
  assert.ok(!early.objects.some(o => o.kind === "blue"));
});
test("flight ends and provides a safe landing", () => {
  const w = freshWorld(); w.next = 20;
  w.objects = [{ lane: 1, depth: .95, kind: "blue" }];
  assert.equal(advanceRunner(w,.02),false);
  assert.equal(w.flight,8);
  w.flight=.01; w.objects=[{lane:1,depth:.95,kind:"camera"}];
  assert.equal(advanceRunner(w,.02),false);
  assert.equal(w.flight,0); assert.ok(w.grace>0);
});
test("power coins and shield work", () => {
  for (const kind of ["shield","magnet","slow","double"] as const) {
    const w=freshWorld(); w.next=20; w.objects=[{lane:1,depth:.95,kind}];
    advanceRunner(w,.02); assert.ok(w[kind]>0);
  }
  const w=freshWorld(); w.next=20; w.shield=5;
  w.objects=[{lane:1,depth:.95,kind:"camera"}];
  assert.equal(advanceRunner(w,.02),false); assert.equal(w.shield,0);
});
