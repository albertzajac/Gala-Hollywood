import type { CoinKind, RunnerWorld } from "./paparazzi-scene";

export function runnerSpeed(level: number) {
  const earlySpeed = (n: number) => .22 + .48 * (1 - Math.exp(-Math.max(0, n - 1) / 17));
  const extra = Math.max(0, level - 10);
  return earlySpeed(Math.min(level, 10)) + .07 * extra + .0015 * extra * (extra + 1) / 2;
}

export function advanceRunner(w: RunnerWorld, dt: number, random: () => number = Math.random) {
  const step = Math.max(0, Math.min(dt, .04));
  w.elapsed += step;
  w.level = 1 + Math.floor(w.elapsed / 12);
  const wasFlying = w.flight > 0;
  w.bonus += 15 * Math.min(step, w.flight);
  for (const key of ["flight", "shield", "magnet", "slow", "double", "grace", "effectTime", "jump"] as const) {
    w[key] = Math.max(0, w[key] - step);
  }
  if (wasFlying && w.flight === 0) { w.grace = 1.4; w.jump = 0; }
  if (w.effectTime === 0) w.effect = null;
  w.pickup = Math.max(0, w.pickup - step * 2);
  const movement = step * (w.slow > 0 ? .62 : 1);
  const speed = runnerSpeed(w.level);
  w.next -= movement;
  if (w.next <= 0) {
    const lane = Math.floor(random() * 3);
    const coinLane = (lane + 1 + Math.floor(random() * 2)) % 3;
    w.objects.push({ lane, depth: 0, kind: "camera" });
    let kind: CoinKind = "coin";
    if (w.level >= 10 && w.flight === 0 && !w.blueSpawned) {
      kind = "blue"; w.blueSpawned = true;
    } else {
      const roll = random();
      if (w.level >= 10 && w.flight === 0 && roll < .15) {
        if (roll < .075) kind = "blue";
      } else if (roll < .29) {
        const powers = ["shield", "magnet", "slow", "double"] as const;
        kind = powers[Math.min(3, Math.floor(random() * 4))];
      }
    }
    w.objects.push({ lane: coinLane, depth: 0, kind });
    w.next = Math.max(.74, 1.65 - (w.level - 1) * .045);
  }
  let hit = false;
  for (const object of w.objects) {
    object.depth += movement * speed;
    if (object.checked || object.depth < .94) continue;
    object.checked = true;
    if (object.kind !== "camera") {
      const collected = object.lane === w.lane ||
        (w.magnet > 0 && object.kind !== "blue" && Math.abs(object.lane - w.lane) <= 1);
      if (!collected) continue;
      w.coins++; w.pickup = 1;
      const multiplier = (w.flight > 0 ? 4 : 1) * (w.double > 0 ? 2 : 1);
      w.bonus += 25 * (multiplier - 1);
      if (object.kind !== "coin") {
        w.effect = object.kind; w.effectTime = 2.5;
        if (object.kind === "blue") { w.flight = 8; w.jump = 0; w.grace = 1; }
        if (object.kind === "shield") w.shield = 12;
        if (object.kind === "magnet") w.magnet = 7;
        if (object.kind === "slow") w.slow = 5;
        if (object.kind === "double") w.double = 8;
      }
    } else {
      const collision = object.lane === w.lane && w.grace === 0 &&
        (w.flight > 0 || w.jump < .17 || w.jump > .61);
      if (collision && w.shield > 0) { w.shield = 0; w.grace = .8; }
      else if (collision) hit = true;
      else {
        w.passed++;
        const multiplier = (w.flight > 0 ? 4 : 1) * (w.double > 0 ? 2 : 1);
        w.bonus += 10 * (multiplier - 1);
      }
    }
  }
  w.objects = w.objects.filter(o => o.depth < 1.1 && !(o.kind !== "camera" && o.checked));
  return hit;
}
