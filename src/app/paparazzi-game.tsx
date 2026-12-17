"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { defaultCopy } from "@/lib/customization";

type Obstacle = { lane: number; depth: number; checked?: boolean };
type World = { lane: number; jump: number; elapsed: number; next: number; obstacles: Obstacle[] };
type Action = "left" | "right" | "jump";
const freshWorld = (): World => ({ lane: 1, jump: 0, elapsed: 0, next: 1.15, obstacles: [{ lane: 0, depth: 0.3 }] });
const laneX = (lane: number, depth: number) => 360 + (lane - 1) * (37 + 157 * depth);

function drawScene(ctx: CanvasRenderingContext2D, world: World) {
  const W = 720, H = 260;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#21151e"); sky.addColorStop(0.35, "#71443d"); sky.addColorStop(1, "#28161b");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // A restrained skyline and the lights along the carpet.
  for (let i = 0; i < 24; i++) {
    const x = i * 32 - 12, height = 15 + (i * 19 % 37);
    ctx.fillStyle = "#34222a"; ctx.fillRect(x, 68 - height, 25, height);
    ctx.fillStyle = "#b68b65";
    for (let j = 0; j < 3; j++) ctx.fillRect(x + 5 + j * 7, 72 - height, 2, 3);
  }
  ctx.beginPath(); ctx.moveTo(290, 65); ctx.lineTo(430, 65); ctx.lineTo(690, 260); ctx.lineTo(30, 260); ctx.closePath();
  ctx.fillStyle = "#65232c"; ctx.fill();
  ctx.strokeStyle = "#c69a62"; ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(360 + side * 70, 65); ctx.lineTo(360 + side * 330, 260); ctx.stroke();
  }
  ctx.strokeStyle = "#a76b60"; ctx.lineWidth = 1;
  for (const lane of [0.5, 1.5]) {
    ctx.beginPath(); ctx.moveTo(laneX(lane, 0), 65); ctx.lineTo(laneX(lane, 1.15), 260); ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const d = ((i / 7 + world.elapsed * 0.085) % 1);
    const y = 68 + 190 * d * d;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.arc(360 + side * (76 + 264 * d), y, 1.5 + 2.5 * d, 0, Math.PI * 2);
      ctx.fillStyle = "#dfb779"; ctx.fill();
    }
  }
  const objects = [...world.obstacles].sort((a, b) => a.depth - b.depth);
  for (const obstacle of objects) {
    const d = obstacle.depth, x = laneX(obstacle.lane, d), y = 66 + 178 * d * d, s = 0.28 + d * 0.83;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = "#231921"; ctx.fillRect(-3, -24, 6, 24); ctx.fillRect(-13, -3, 26, 4);
    ctx.fillStyle = "#382a32"; ctx.fillRect(-21, -47, 42, 25);
    ctx.fillStyle = "#ae865d"; ctx.fillRect(-12, -51, 15, 5);
    ctx.beginPath(); ctx.arc(6, -34, 9, 0, Math.PI * 2); ctx.fillStyle = "#d1a878"; ctx.fill();
    ctx.beginPath(); ctx.arc(6, -34, 5, 0, Math.PI * 2); ctx.fillStyle = "#21151e"; ctx.fill();
    ctx.restore();
  }
  const x = laneX(world.lane, 0.94), base = 226 - (world.jump > 0 ? Math.sin(Math.PI * world.jump / 0.78) * 55 : 0);
  ctx.fillStyle = "#28172088"; ctx.beginPath(); ctx.ellipse(x, 232, 21, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, base);
  const stride = Math.sin(world.elapsed * 14) * 5;
  ctx.strokeStyle = "#d4ad75"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-5, -17); ctx.lineTo(-8 + stride, -2); ctx.moveTo(5, -17); ctx.lineTo(8 - stride, -2); ctx.stroke();
  ctx.fillStyle = "#e7d4b8"; ctx.beginPath(); ctx.arc(0, -43, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c19a61"; ctx.beginPath(); ctx.moveTo(-11, -34); ctx.lineTo(11, -34); ctx.lineTo(9, -15); ctx.lineTo(-9, -15); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#c19a61"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-10, -31); ctx.lineTo(-16, -21 + stride); ctx.moveTo(10, -31); ctx.lineTo(16, -21 - stride); ctx.stroke();
  ctx.restore();
}

export function PaparazziGame({ copy }: { copy: typeof defaultCopy }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World>(freshWorld());
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [status, setStatus] = useState<"ready" | "playing" | "paused" | "over">("ready");
  const [score, setScore] = useState(0);
  const gameArea = useRef<HTMLDivElement>(null);
  function act(action: Action) {
    if (status !== "playing") return;
    const w = world.current;
    if (action === "left") w.lane = Math.max(0, w.lane - 1);
    if (action === "right") w.lane = Math.min(2, w.lane + 1);
    if (action === "jump" && w.jump <= 0) w.jump = 0.78;
  }
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    drawScene(ctx, world.current);
    if (status !== "playing") return;
    let frame = 0, previous = 0, shown = -1;
    const tick = (time: number) => {
      const dt = previous ? Math.min((time - previous) / 1000, 0.04) : 0;
      previous = time;
      const w = world.current;
      w.elapsed += dt; w.jump = Math.max(0, w.jump - dt); w.next -= dt;
      if (w.next <= 0) {
        w.obstacles.push({ lane: Math.floor(Math.random() * 3), depth: 0 });
        w.next = Math.max(0.85, 1.65 - w.elapsed * 0.012);
      }
      const speed = Math.min(0.43, 0.22 + w.elapsed * 0.0025);
      let hit = false;
      for (const o of w.obstacles) {
        o.depth += dt * speed;
        if (!o.checked && o.depth >= 0.94) {
          o.checked = true;
          if (o.lane === w.lane && (w.jump < 0.17 || w.jump > 0.61)) hit = true;
        }
      }
      w.obstacles = w.obstacles.filter(o => o.depth < 1.1);
      const current = Math.floor(w.elapsed * 10);
      if (current !== shown) { shown = current; setScore(current); }
      drawScene(ctx, w);
      if (hit) { setStatus("over"); return; }
      frame = requestAnimationFrame(tick);
    };
    const onVisibility = () => { if (document.hidden) setStatus("paused"); };
    document.addEventListener("visibilitychange", onVisibility);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", onVisibility); };
  }, [status]);
  function start() {
    if (status !== "paused") { world.current = freshWorld(); setScore(0); }
    setStatus("playing"); gameArea.current?.focus();
  }
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const actions: Record<string, Action> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "jump", " ": "jump" };
    const action = actions[e.key];
    if (!action || status !== "playing" || (e.target instanceof HTMLButtonElement && e.key === " ")) return;
    e.preventDefault(); if (!e.repeat) act(action);
  }
  function pointerUp(e: PointerEvent<HTMLCanvasElement>) {
    if (!pointer.current) return;
    const dx = e.clientX - pointer.current.x, dy = e.clientY - pointer.current.y;
    pointer.current = null;
    if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? "left" : "right");
    else if (dy < -22 || (Math.abs(dx) < 15 && Math.abs(dy) < 15)) act("jump");
  }
  return <section className="paparazzi-section" aria-labelledby="paparazzi-title">
    <p className="eyebrow">{copy.gameKicker}</p><h2 id="paparazzi-title">{copy.gameTitle}</h2><p>{copy.gameIntro}</p>
    <div className="paparazzi-game" ref={gameArea} tabIndex={0} onKeyDown={onKey}>
      <div className="game-score">{copy.gameScore} <strong>{score}</strong></div>
      <canvas ref={canvas} width={720} height={260} aria-label={copy.gameHelp}
        onPointerDown={e => { pointer.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerUp={pointerUp} onPointerCancel={() => { pointer.current = null; }} />
      {status !== "playing" && <div className="game-start">
        {status === "over" && <strong role="status">{copy.gameOver}</strong>}
        <button type="button" onClick={start}>{status === "over" ? copy.gameRestart : status === "paused" ? copy.gameResume : copy.gameStart}</button>
      </div>}
      <div className="game-controls">
        {([["left", copy.gameLeft], ["jump", copy.gameJump], ["right", copy.gameRight]] as const).map(([action, label]) =>
          <button key={action} type="button" disabled={status !== "playing"} onClick={() => act(action)}>{label}</button>)}
      </div>
    </div><p className="game-help">{copy.gameHelp}</p>
  </section>;
}
