"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { defaultCopy } from "@/lib/customization";
import { drawRunnerScene, freshWorld, runnerScore } from "./paparazzi-scene";
import { advanceRunner } from "./paparazzi-engine";
import powers from "./paparazzi-powers.module.css";

type Action = "left" | "right" | "jump";
type Status = "ready" | "playing" | "paused" | "over";
const BEST_KEY = "hollywood-gala-paparazzi-best";

function readBest() {
  try { return Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0); } catch { return 0; }
}
function finishBest(score: number) {
  const best = Math.max(readBest(), score);
  try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* Storage can be disabled. */ }
  return best;
}

export function PaparazziGame({ copy }: { copy: typeof defaultCopy }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef(freshWorld());
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const gameArea = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("ready");
  const [stats, setStats] = useState({ score: 0, coins: 0, level: 1, flight: 0, shield: 0, magnet: 0, slow: 0, double: 0 });
  const [best, setBest] = useState(0);

  useEffect(() => { setBest(readBest()); }, []);
  function act(action: Action) {
    if (status !== "playing") return;
    const w = world.current;
    if (action === "left") w.lane = Math.max(0, w.lane - 1);
    if (action === "right") w.lane = Math.min(2, w.lane + 1);
    if (action === "jump" && w.jump <= 0 && w.flight === 0) w.jump = .78;
  }
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    drawRunnerScene(ctx, world.current);
    if (status !== "playing") return;
    let frame = 0, previous = 0, shown = -1;
    const tick = (time: number) => {
      const dt = previous ? Math.min((time - previous) / 1000, .04) : 0;
      previous = time;
      const w = world.current;
      const hit = advanceRunner(w, dt);
      const score = runnerScore(w);
      if (score !== shown) {
        shown = score; setStats({ score, coins: w.coins, level: w.level,
          flight: Math.ceil(w.flight), shield: Math.ceil(w.shield), magnet: Math.ceil(w.magnet),
          slow: Math.ceil(w.slow), double: Math.ceil(w.double) });
      }
      drawRunnerScene(ctx, w);
      if (hit) { setBest(finishBest(score)); setStatus("over"); return; }
      frame = requestAnimationFrame(tick);
    };
    const onVisibility = () => { if (document.hidden) setStatus("paused"); };
    document.addEventListener("visibilitychange", onVisibility);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", onVisibility); };
  }, [status]);

  function start() {
    if (status !== "paused") {
      world.current = freshWorld(); setStats({ score: 0, coins: 0, level: 1, flight: 0, shield: 0, magnet: 0, slow: 0, double: 0 });
    }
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
  return <section className="paparazzi-section" id="game" aria-labelledby="paparazzi-title">
    <p className="eyebrow">{copy.gameKicker}</p><h2 id="paparazzi-title">{copy.gameTitle}</h2><p>{copy.gameIntro}</p>
    <div className="paparazzi-game" ref={gameArea} tabIndex={0} onKeyDown={onKey}>
      <div className="game-screen">
        <canvas ref={canvas} width={1080} height={390} aria-label={copy.gameHelp}
          onPointerDown={e => { pointer.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerUp={pointerUp} onPointerCancel={() => { pointer.current = null; }} />
        {status === "over" && <div className="game-finale" aria-hidden="true">
          <div className="finale-beam" /><div className="finale-flash" />
          {Array.from({ length: 28 }, (_, i) => <i key={i} style={{
            left: (i * 37 % 100) + "%", animationDelay: (i % 7 * .045) + "s",
            background: ["#eac580", "#a95058", "#f7e4ba", "#86627e"][i % 4],
          }} />)}
        </div>}
      </div>
      <div className="game-hud">
        <div>{copy.gameScore} <strong>{stats.score}</strong></div>
        <div>✦ {copy.gameCoins} <strong>{stats.coins}</strong></div>
        <div>{copy.gameLevel} <strong>{stats.level}</strong></div>
        <div>{copy.gameBest} <strong>{best}</strong></div>
      </div>
      {(stats.flight > 0 || stats.shield > 0 || stats.magnet > 0 || stats.slow > 0 || stats.double > 0) &&
        <div className={powers.powers} aria-live="off">
          {stats.flight > 0 && <span className={powers.blue}>{copy.gameFlight} · {stats.flight}s</span>}
          {stats.shield > 0 && <span className={powers.shield}>{copy.gameShield} · {stats.shield}s</span>}
          {stats.magnet > 0 && <span className={powers.magnet}>{copy.gameMagnet} · {stats.magnet}s</span>}
          {stats.slow > 0 && <span className={powers.slow}>{copy.gameSlow} · {stats.slow}s</span>}
          {stats.double > 0 && <span className={powers.double}>{copy.gameDouble} · {stats.double}s</span>}
        </div>}
      {status !== "playing" && <div className="game-start">
        {status === "over" && <strong role="status">{copy.gameOver} · {copy.gameScore}: {stats.score}</strong>}
        <button type="button" onClick={start}>{status === "over" ? copy.gameRestart : status === "paused" ? copy.gameResume : copy.gameStart}</button>
      </div>}
      <div className="game-controls">
        {([["left", copy.gameLeft], ["jump", copy.gameJump], ["right", copy.gameRight]] as const).map(([action, label]) =>
          <button key={action} type="button" disabled={status !== "playing"} onClick={() => act(action)}>{label}</button>)}
        {status === "playing" && <button type="button" onClick={() => setStatus("paused")}>{copy.gamePause}</button>}
      </div>
    </div><p className="game-help">{copy.gameHelp}</p><p className="game-help">{copy.gameRewards}</p>
    <p className="game-help">{copy.gamePowerHelp}</p>
  </section>;
}
