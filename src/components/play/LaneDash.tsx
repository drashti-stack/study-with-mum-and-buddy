"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Play time each day, in seconds, once the day's work is done. */
export const PLAY_SECONDS = 180;

const W = 300;
const H = 480;
const ROAD_L = 30;
const LANE_W = 80;
const CAR_W = 44;
const CAR_H = 70;
const PLAYER_Y = H - 100;
const HEARTS = 3;
const TRAFFIC = ["#e8505b", "#f59e0b", "#8b5cf6", "#10b981", "#ec4899", "#f97316"];

const laneX = (lane: number) => ROAD_L + LANE_W * lane + LANE_W / 2;
const usedKey = (date: string) => `lane-dash-used-${date}`;
const BEST_KEY = "lane-dash-best";

export function playSecondsLeft(date: string) {
  const used = Number(localStorage.getItem(usedKey(date))) || 0;
  return Math.max(0, PLAY_SECONDS - Math.floor(used));
}

type Thing = { lane: number; y: number; kind: "car" | "star"; color: string; hit: boolean };
type Game = {
  lane: number;
  x: number;
  things: Thing[];
  speed: number;
  distance: number;
  starPoints: number;
  hearts: number;
  hurtUntil: number;
  spawnIn: number;
  time: number;
};

type Phase = "ready" | "playing" | "paused" | "over" | "timeup";

function newGame(): Game {
  return { lane: 1, x: laneX(1), things: [], speed: 220, distance: 0, starPoints: 0, hearts: HEARTS, hurtUntil: 0, spawnIn: 120, time: 0 };
}

const scoreOf = (game: Game) => Math.floor(game.distance / 40) + game.starPoints;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A simple top-down car, nose pointing up. */
function drawCar(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, buddy: boolean) {
  const left = x - CAR_W / 2;
  const top = y - CAR_H / 2;
  ctx.fillStyle = "#1f2937";
  for (const wy of [top + 10, top + CAR_H - 24]) {
    roundRect(ctx, left - 4, wy, 8, 16, 3);
    roundRect(ctx, left + CAR_W - 4, wy, 8, 16, 3);
  }
  ctx.fillStyle = color;
  roundRect(ctx, left, top, CAR_W, CAR_H, 12);
  ctx.fillStyle = "#cfe8ff";
  roundRect(ctx, left + 7, top + 14, CAR_W - 14, 13, 5);
  roundRect(ctx, left + 7, top + CAR_H - 20, CAR_W - 14, 9, 4);
  ctx.fillStyle = buddy ? "#fff3b0" : "#ffffffaa";
  roundRect(ctx, left + 5, top + 2, 8, 5, 2);
  roundRect(ctx, left + CAR_W - 13, top + 2, 8, 5, 2);
  if (buddy) drawStar(ctx, x, top + 41, 9, "#ffd23f");
}

function draw(ctx: CanvasRenderingContext2D, game: Game) {
  ctx.fillStyle = "#8fd17a";
  ctx.fillRect(0, 0, W, H);
  // Little bushes scrolling past at the roadside.
  ctx.fillStyle = "#5fae4f";
  for (let k = 0; k < 6; k++) {
    const y = ((k * 97 + game.distance) % (H + 60)) - 30;
    ctx.beginPath();
    ctx.arc(k % 2 ? W - 14 : 14, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(ROAD_L, 0, LANE_W * 3, H);
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(ROAD_L, 0, 4, H);
  ctx.fillRect(ROAD_L + LANE_W * 3 - 4, 0, 4, H);
  const offset = game.distance % 44;
  for (let lane = 1; lane < 3; lane++) {
    for (let y = -44 + offset; y < H; y += 44) ctx.fillRect(ROAD_L + lane * LANE_W - 2, y, 4, 24);
  }
  for (const thing of game.things) {
    if (thing.kind === "star") drawStar(ctx, laneX(thing.lane), thing.y, 16, "#ffd23f");
    else drawCar(ctx, laneX(thing.lane), thing.y, thing.color, false);
  }
  const hurt = game.time < game.hurtUntil && Math.floor(game.time * 10) % 2 === 0;
  if (!hurt) drawCar(ctx, game.x, PLAYER_Y, "#3b82d6", true);
}

/** Move the game on by dt seconds. Returns true when Buddy just bumped a car. */
function step(game: Game, dt: number) {
  game.time += dt;
  game.speed = Math.min(560, 220 + game.time * 5);
  game.distance += game.speed * dt;
  game.x += (laneX(game.lane) - game.x) * Math.min(1, dt * 16);
  game.spawnIn -= game.speed * dt;
  if (game.spawnIn <= 0) {
    const carLane = Math.floor(Math.random() * 3);
    game.things.push({ lane: carLane, y: -CAR_H, kind: "car", color: TRAFFIC[Math.floor(Math.random() * TRAFFIC.length)], hit: false });
    if (Math.random() < 0.45) {
      const starLane = (carLane + 1 + Math.floor(Math.random() * 2)) % 3;
      game.things.push({ lane: starLane, y: -CAR_H, kind: "star", color: "", hit: false });
    }
    game.spawnIn = 150 + Math.random() * 130;
  }
  let bumped = false;
  for (const thing of game.things) {
    // Traffic drives the same way, a little slower than Buddy; stars stay still.
    thing.y += game.speed * (thing.kind === "car" ? 0.7 : 1) * dt;
    if (thing.hit) continue;
    const near = Math.abs(thing.y - PLAYER_Y) < (thing.kind === "car" ? CAR_H - 8 : CAR_H / 2 + 8);
    const sameLane = Math.abs(laneX(thing.lane) - game.x) < CAR_W - 6;
    if (!near || !sameLane) continue;
    if (thing.kind === "star") {
      thing.hit = true;
      game.starPoints += 10;
    } else if (game.time >= game.hurtUntil) {
      thing.hit = true;
      game.hearts -= 1;
      game.hurtUntil = game.time + 1.5;
      bumped = true;
    }
  }
  game.things = game.things.filter((thing) => thing.y < H + CAR_H && !(thing.kind === "star" && thing.hit));
  return bumped;
}

export function LaneDash({ date, name }: { date: string; name: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game>(newGame());
  const usedRef = useRef(0);
  const [phase, setPhase] = useState<Phase>(() => (playSecondsLeft(date) > 0 ? "ready" : "timeup"));
  const [left, setLeft] = useState(() => playSecondsLeft(date));
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY)) || 0);

  function move(direction: -1 | 1) {
    const game = gameRef.current;
    game.lane = Math.max(0, Math.min(2, game.lane + direction));
  }

  function start() {
    if (playSecondsLeft(date) <= 0) {
      setPhase("timeup");
      return;
    }
    if (phase !== "paused") {
      gameRef.current = newGame();
      setScore(0);
      setHearts(HEARTS);
    }
    setPhase("playing");
  }

  // Sharp drawing on high-density screens, and a first picture of the road.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(ctx, gameRef.current);
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    usedRef.current = Number(localStorage.getItem(usedKey(date))) || 0;
    let last = performance.now();
    let frame = 0;
    let shownScore = -1;
    let shownLeft = -1;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const game = gameRef.current;
      if (step(game, dt)) {
        setHearts(game.hearts);
        navigator.vibrate?.(120);
      }
      usedRef.current += dt;
      draw(ctx, game);

      const nowScore = scoreOf(game);
      if (nowScore !== shownScore) {
        shownScore = nowScore;
        setScore(nowScore);
      }
      const nowLeft = Math.max(0, PLAY_SECONDS - Math.floor(usedRef.current));
      if (nowLeft !== shownLeft) {
        shownLeft = nowLeft;
        setLeft(nowLeft);
        localStorage.setItem(usedKey(date), String(usedRef.current));
      }

      const finished = game.hearts <= 0 || nowLeft <= 0;
      if (finished) {
        localStorage.setItem(usedKey(date), String(usedRef.current));
        if (nowScore > (Number(localStorage.getItem(BEST_KEY)) || 0)) {
          localStorage.setItem(BEST_KEY, String(nowScore));
          setBest(nowScore);
        }
        setPhase(nowLeft <= 0 ? "timeup" : "over");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const pauseWhenHidden = () => {
      if (document.hidden) setPhase("paused");
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      localStorage.setItem(usedKey(date), String(usedRef.current));
    };
  }, [phase, date]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key === "a") {
        event.preventDefault();
        move(-1);
      } else if (event.key === "ArrowRight" || event.key === "d") {
        event.preventDefault();
        move(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const minutes = Math.floor(left / 60);
  const seconds = String(left % 60).padStart(2, "0");
  const controlClass =
    "flex h-16 flex-1 items-center justify-center rounded-[1.5rem] bg-[#d7ebff] text-[#2f6fa8] shadow-sm active:scale-95 disabled:opacity-40 dark:bg-[#1f3a5c] dark:text-[#9ec9f5]";

  return (
    <div className="mx-auto w-full max-w-sm space-y-3">
      <div className="flex items-center justify-between rounded-[1.5rem] bg-white px-4 py-2 font-extrabold text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
        <span aria-label={`${hearts} hearts left`}>{"❤️".repeat(Math.max(0, hearts)) || "💔"}</span>
        <span>⭐ {score}</span>
        <span className={left <= 30 ? "text-[#c2410c] dark:text-[#ffb48a]" : ""}>
          ⏱ {minutes}:{seconds}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-[2rem] shadow-[0_16px_40px_rgba(90,140,190,0.18)]">
        <canvas
          ref={canvasRef}
          className="block aspect-[300/480] w-full touch-none select-none"
          onPointerDown={(event) => {
            if (phase !== "playing") return;
            const rect = event.currentTarget.getBoundingClientRect();
            move(event.clientX - rect.left < rect.width / 2 ? -1 : 1);
          }}
        />
        {phase !== "playing" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#172033]/60 p-6 text-center text-white">
            {phase === "ready" ? (
              <>
                <p className="text-3xl font-extrabold">Buddy&apos;s Lane Dash</p>
                <p className="font-bold">Dodge the cars and grab the stars! Tap left or right to change lanes.</p>
              </>
            ) : null}
            {phase === "paused" ? <p className="text-3xl font-extrabold">Paused</p> : null}
            {phase === "over" ? (
              <>
                <p className="text-3xl font-extrabold">Bump! Game over</p>
                <p className="text-xl font-bold">You scored {score} ⭐</p>
              </>
            ) : null}
            {phase === "timeup" ? (
              <>
                <p className="text-3xl font-extrabold">Play time is over for today!</p>
                <p className="font-bold">Great driving, {name}. Finish tomorrow&apos;s work to play again.</p>
              </>
            ) : null}
            <p className="text-sm font-bold opacity-90">Best score: {best}</p>
            {phase !== "timeup" ? (
              <button type="button" onClick={start} className="flex items-center gap-2 rounded-full bg-[#ffd23f] px-6 py-3 text-xl font-extrabold text-[#3c4454] shadow active:scale-95">
                <Play className="h-6 w-6" /> {phase === "paused" ? "Keep going" : phase === "over" ? "Play again" : "Start"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex gap-3">
        <button type="button" aria-label="Move left" className={controlClass} disabled={phase !== "playing"} onClick={() => move(-1)}>
          <ChevronLeft className="h-10 w-10" />
        </button>
        <button
          type="button"
          aria-label="Pause"
          className="flex h-16 w-16 items-center justify-center rounded-[1.5rem] bg-[#fff1c2] text-[#8a6a12] shadow-sm active:scale-95 disabled:opacity-40 dark:bg-[#3d3420] dark:text-[#f6d77a]"
          disabled={phase !== "playing"}
          onClick={() => setPhase("paused")}
        >
          <Pause className="h-8 w-8" />
        </button>
        <button type="button" aria-label="Move right" className={controlClass} disabled={phase !== "playing"} onClick={() => move(1)}>
          <ChevronRight className="h-10 w-10" />
        </button>
      </div>
    </div>
  );
}
