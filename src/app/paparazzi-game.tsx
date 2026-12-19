"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { defaultCopy } from "@/lib/customization";

// Logika rozgrywki

type CoinKind = "coin" | "blue" | "shield" | "magnet" | "slow" | "double";
type RunnerObject = { lane: number; depth: number; kind: "camera" | CoinKind; checked?: boolean; elevated?: boolean };
type Action = "left" | "right" | "jump";
type RunnerWorld = {
  lane: number; position: number; jump: number; buffered: number; elapsed: number;
  next: number; distance: number; objects: RunnerObject[]; row: number; route: number;
  coins: number; passed: number; level: number; pickup: number; streak: number;
  flight: number; shield: number; magnet: number; slow: number; double: number; grace: number;
  blueSpawned: boolean; bonus: number; effect: CoinKind | "save" | "series" | null;
  effectTime: number; lastPoints: number; lastLane: number;
};

const HIT = .94;
const JUMP = .76;
const SERIES = 5;
const PRIZE = 75;

const freshWorld = (): RunnerWorld => ({
  lane: 1, position: 1, jump: 0, buffered: 0, elapsed: 0, next: .53, distance: 0,
  row: 0, route: 1, coins: 0, passed: 0, level: 1, pickup: 0, streak: 0,
  flight: 0, shield: 0, magnet: 0, slow: 0, double: 0, grace: 0,
  blueSpawned: false, bonus: 0, effect: null, effectTime: 0, lastPoints: 0, lastLane: 1,
  objects: [
    { lane: 1, depth: .62, kind: "coin" }, { lane: 0, depth: .62, kind: "camera" },
    { lane: 1, depth: .39, kind: "coin" }, { lane: 1, depth: .15, kind: "camera" },
    { lane: 2, depth: .15, kind: "coin" },
  ],
});

const runnerScore = (w: RunnerWorld) => Math.floor(w.elapsed * 5 + w.coins * 25 + w.passed * 10 + w.bonus);

function runnerSpeed(level: number) {
  const extra = Math.max(0, level - 10);
  return .305 + .015 * Math.min(9, Math.max(0, level - 1)) + .042 * extra + .0004 * extra ** 2;
}

function steer(w: RunnerWorld, action: Action) {
  if (action !== "jump") {
    w.lane = Math.max(0, Math.min(2, w.lane + (action === "left" ? -1 : 1)));
  } else if (!w.flight) {
    if (!w.jump) w.jump = JUMP;
    else if (w.jump < .13) w.buffered = .14;
  }
}

// Normal rows trace a route between adjacent lanes. A stunt leaves both exits open.
function spawn(w: RunnerWorld, random: () => number) {
  const roll = random();
  const turn = random();
  if (w.row % 3 !== 1 && (turn < .8 || w.row % 3 === 2)) {
    w.route = w.route === 1 ? (turn < .4 ? 0 : 2) : 1;
  }
  const route = w.route;
  const lane = (route + (random() < .5 ? 1 : 2)) % 3;
  let kind: CoinKind = "coin";
  if (w.level >= 10 && !w.flight && (!w.blueSpawned || roll < .075)) {
    kind = "blue";
    w.blueSpawned = true;
  } else if (roll >= .15 && roll < .39) {
    kind = (["shield", "magnet", "slow", "double"] as const)[Math.floor(random() * 4)];
  }
  const elevated = kind === "coin" && w.row % 4 === 1 && w.level >= 2 && w.level < 10;
  const pair = w.level >= 3 && w.row % 4 === 3 && !w.flight;
  w.objects.push({ lane: elevated ? route : lane, depth: 0, kind: "camera" });
  if (pair) w.objects.push({ lane: 3 - lane - route, depth: 0, kind: "camera" });
  w.objects.push({ lane: route, depth: 0, kind, elevated });
  w.row++;
  w.next += Math.max(.68, 1.24 - (w.level - 1) * .046);
}

function collect(w: RunnerWorld, o: RunnerObject, multiplier: number, jumping: boolean) {
  const kind = o.kind;
  if (kind === "camera") return;
  const inReach = o.lane === w.lane && (!o.elevated || jumping || w.flight);
  if (!inReach && !(w.magnet && kind !== "blue" && Math.abs(o.lane - w.lane) <= 1)) {
    w.streak = 0;
    return;
  }
  w.coins++;
  w.streak++;
  const series = w.streak % SERIES === 0;
  w.lastPoints = (25 + (series ? PRIZE : 0)) * multiplier;
  w.lastLane = o.lane;
  w.bonus += w.lastPoints - 25;
  w.pickup = 1;
  if (kind !== "coin" || series) {
    w.effect = kind === "coin" ? "series" : kind;
    w.effectTime = 1.15;
  }
