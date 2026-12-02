/**
 * Nouveaux moteurs arcade 2D/3D temps réel (logique pure, testable) :
 * shooter, breakout, flappy, dodger, whack, stacker.
 * Chaque moteur : init(params) / input / step(dt) / over / winner / botInput.
 */
import { PlayerId, Rng } from "../../game-engine/types";
import { blunderChance, clampDifficulty } from "../../game-engine/botLevels";
import type { ArcadeInput } from "./logic";

export interface GameParams {
  difficulty: number; // 1..10
  speed: number; // multiplicateur de vitesse
  size: number; // échelle des éléments
  theme: number; // 0..n : palette
  seed: number;
}

export const THEMES = [
  ["#0b0a14", "#00CEC9", "#FF7675", "#FDCB6E"],
  ["#101c10", "#55EFC4", "#E17055", "#74B9FF"],
  ["#1a0b1e", "#E056FD", "#FDCB6E", "#00CEC9"],
  ["#0d1b2a", "#74B9FF", "#FF7675", "#55EFC4"],
] as const;

export function paramsFor(difficulty: number, seed: number, theme = 0): GameParams {
  return {
    difficulty: Math.max(1, Math.min(10, difficulty)),
    speed: 0.7 + (difficulty / 10) * 0.9, // 0.7x .. 1.6x
    size: 1.15 - (difficulty / 10) * 0.4, // éléments plus petits = plus dur
    theme,
    seed,
  };
}

// ------------------------------------------------------------ SHOOTER 2D
export const SHOOT_W = 360, SHOOT_H = 480;
export interface ShooterState {
  kind: "shooter";
  x: number; y: number; w: number; h: number; lives: number;
  bullets: { x: number; y: number }[];
  enemies: { x: number; y: number; vy: number; hp: number }[];
  score: number; spawnAcc: number; over: boolean;
  p: GameParams;
}
export function shooterInit(p: GameParams, rng: Rng): ShooterState {
  void rng;
  return { kind: "shooter", x: SHOOT_W / 2, y: SHOOT_H - 40, w: 34 * p.size, h: 20 * p.size, lives: 3, bullets: [], enemies: [], score: 0, spawnAcc: 0, over: false, p };
}
export function shooterInput(s: ShooterState, input: ArcadeInput): void {
  if (s.over) return;
  if (input.dir === "left") s.x -= 300 * 0.016 * s.p.speed;
  if (input.dir === "right") s.x += 300 * 0.016 * s.p.speed;
  s.x = Math.max(s.w / 2, Math.min(SHOOT_W - s.w / 2, s.x));
  if (input.action === "bomb") s.bullets.push({ x: s.x, y: s.y - 12 });
}
export function shooterStep(s: ShooterState, dt: number, rng: Rng): void {
  if (s.over) return;
  s.spawnAcc += dt * (0.8 + s.p.difficulty * 0.25) * s.p.speed;
  if (s.spawnAcc > 1) {
    s.spawnAcc = 0;
    s.enemies.push({ x: 20 + rng() * (SHOOT_W - 40), y: -20, vy: (60 + rng() * 80) * s.p.speed, hp: s.p.difficulty >= 7 ? 2 : 1 });
  }
  for (const b of s.bullets) b.y -= 420 * s.p.speed * dt;
  s.bullets = s.bullets.filter((b) => b.y > -10);
  for (const e of s.enemies) e.y += e.vy * dt;
  // balles vs ennemis
  for (const e of s.enemies) {
    for (const b of s.bullets) {
      if (Math.abs(b.x - e.x) < 16 * s.p.size && Math.abs(b.y - e.y) < 14 * s.p.size) {
        e.hp--; b.y = -999;
        if (e.hp <= 0) { e.y = 9999; s.score += 10; }
      }
    }
  }
  s.bullets = s.bullets.filter((b) => b.y > -10);
  s.enemies = s.enemies.filter((e) => e.y < SHOOT_H + 30);
  // ennemis vs joueur
  for (const e of s.enemies) {
    if (Math.abs(e.x - s.x) < (s.w / 2 + 14 * s.p.size) && Math.abs(e.y - s.y) < (s.h / 2 + 12 * s.p.size)) {
      e.y = 9999; s.lives--;
      if (s.lives <= 0) s.over = true;
    }
  }
  s.enemies = s.enemies.filter((e) => e.y < SHOOT_H + 30);
}
export function shooterOver(s: ShooterState): boolean { return s.over; }
export function shooterBotInput(s: ShooterState, rng: Rng): ArcadeInput {
  if (s.over) return { dir: "none" };
  const danger = s.enemies.filter((e) => e.y > s.y - 160 && Math.abs(e.x - s.x) < 40);
  let dir: ArcadeInput["dir"] = "none";
  if (danger.length) dir = danger[0].x < s.x ? "right" : "left";
  else if (rng() < 0.02) dir = rng() < 0.5 ? "left" : "right";
  const target = s.enemies.find((e) => e.y < s.y && e.y > -10);
  const action = target && Math.abs(target.x - s.x) < 10 ? "bomb" : "none";
  void rng;
  return { dir, action };
}

// ------------------------------------------------------------ BREAKOUT
export const BRK_W = 360, BRK_H = 460;
export interface BreakoutState {
  kind: "breakout";
  paddleX: number; paddleW: number; ball: { x: number; y: number; vx: number; vy: number };
  bricks: { x: number; y: number; w: number; h: number; alive: boolean; hp: number }[];
  lives: number; score: number; over: boolean; won: boolean;
  p: GameParams;
}
export function breakoutInit(p: GameParams, rng: Rng): BreakoutState {
  const cols = 8, rows = 4 + Math.floor(p.difficulty / 3);
  const bw = BRK_W / cols, bh = 18;
  const bricks: BreakoutState["bricks"] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      bricks.push({ x: c * bw + 1, y: 50 + r * (bh + 3), w: bw - 2, h: bh, alive: true, hp: p.difficulty >= 6 && r === 0 ? 2 : 1 });
  return {
    kind: "breakout", paddleX: BRK_W / 2, paddleW: 70 * p.size,
    ball: { x: BRK_W / 2, y: BRK_H - 60, vx: (rng() - 0.5) * 200, vy: -220 * p.speed }, 
    bricks, lives: 3, score: 0, over: false, won: false, p,
  };
}
export function breakoutInput(s: BreakoutState, input: ArcadeInput): void {
  if (s.over) return;
  if (input.dir === "left") s.paddleX -= 320 * 0.016 * s.p.speed;
  if (input.dir === "right") s.paddleX += 320 * 0.016 * s.p.speed;
  s.paddleX = Math.max(s.paddleW / 2, Math.min(BRK_W - s.paddleW / 2, s.paddleX));
}
export function breakoutStep(s: BreakoutState, dt: number): void {
  if (s.over) return;
  const b = s.ball;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < 6) { b.x = 6; b.vx = Math.abs(b.vx); }
  if (b.x > BRK_W - 6) { b.x = BRK_W - 6; b.vx = -Math.abs(b.vx); }
  if (b.y < 6) { b.y = 6; b.vy = Math.abs(b.vy); }
  // raquette
  if (b.vy > 0 && b.y > BRK_H - 26 && b.y < BRK_H - 8 && Math.abs(b.x - s.paddleX) < s.paddleW / 2 + 6) {
    b.vy = -Math.abs(b.vy);
    b.vx += (b.x - s.paddleX) / (s.paddleW / 2) * 160;
  }
  // briques
  for (const br of s.bricks) {
    if (!br.alive) continue;
    if (b.x > br.x && b.x < br.x + br.w && b.y > br.y && b.y < br.y + br.h) {
      br.hp--; br.alive = br.hp <= 0;
      b.vy = -b.vy; s.score += 5;
      break;
    }
  }
  if (b.y > BRK_H + 10) {
    s.lives--;
    if (s.lives <= 0) { s.over = true; return; }
    b.x = s.paddleX; b.y = BRK_H - 60; b.vx = 120; b.vy = -220 * s.p.speed;
  }
  if (s.bricks.every((br) => !br.alive)) { s.over = true; s.won = true; }
}
export function breakoutOver(s: BreakoutState): boolean { return s.over; }
export function breakoutBotInput(s: BreakoutState): ArcadeInput {
  if (s.over) return { dir: "none" };
  const diff = s.ball.x - s.paddleX;
  return { dir: Math.abs(diff) < 6 ? "none" : diff > 0 ? "right" : "left" };
}

// ------------------------------------------------------------ FLAPPY
export const FLP_W = 360, FLP_H = 480;
export interface FlappyState {
  kind: "flappy";
  birdY: number; vy: number; x: number;
  pipes: { x: number; gapY: number; gapH: number; passed: boolean }[];
  score: number; over: boolean;
  p: GameParams;
}
export function flappyInit(p: GameParams, rng: Rng): FlappyState {
  void rng;
  return { kind: "flappy", birdY: FLP_H / 2, vy: 0, x: 80, pipes: [], score: 0, over: false, p };
}
export function flappyInput(s: FlappyState, input: ArcadeInput): void {
  if (s.over) return;
  if (input.action === "bomb" || input.dir === "up") s.vy = -320 * s.p.speed;
}
export function flappyStep(s: FlappyState, dt: number, rng: Rng): void {
  if (s.over) return;
  s.vy += 900 * dt;
  s.birdY += s.vy * dt;
  const speed = 140 * s.p.speed;
  if (s.pipes.length === 0 || s.pipes[s.pipes.length - 1].x < FLP_W - 180) {
    s.pipes.push({ x: FLP_W + 20, gapY: 80 + rng() * (FLP_H - 200), gapH: Math.max(90, 150 - s.p.difficulty * 7) * s.p.size, passed: false });
  }
  for (const p of s.pipes) p.x -= speed * dt;
  s.pipes = s.pipes.filter((p) => p.x > -60);
  for (const p of s.pipes) {
    if (!p.passed && p.x + 40 < s.x) { p.passed = true; s.score += 1; }
    if (s.x + 10 > p.x && s.x - 10 < p.x + 40 && (s.birdY - 10 < p.gapY - p.gapH / 2 || s.birdY + 10 > p.gapY + p.gapH / 2)) s.over = true;
  }
  if (s.birdY < 0 || s.birdY > FLP_H) s.over = true;
}
export function flappyOver(s: FlappyState): boolean { return s.over; }
export function flappyBotInput(s: FlappyState): ArcadeInput {
  if (s.over) return { dir: "none" };
  const next = s.pipes.find((p) => p.x + 40 > s.x - 10);
  if (!next) return { dir: "none" };
  const target = next.gapY;
  return s.birdY > target + 14 ? { action: "bomb", dir: "none" } : { dir: "none" };
}

// ------------------------------------------------------------ DODGER 2D (chute de projectiles)
export const DOD_W = 360, DOD_H = 480;
export interface DodgerState {
  kind: "dodger";
  x: number; y: number;
  projectiles: { x: number; y: number; vy: number; r: number }[];
  score: number; time: number; over: boolean;
  p: GameParams;
}
export function dodgerInit(p: GameParams, rng: Rng): DodgerState {
  void rng;
  return { kind: "dodger", x: DOD_W / 2, y: DOD_H - 40, projectiles: [], score: 0, time: 0, over: false, p };
}
export function dodgerInput(s: DodgerState, input: ArcadeInput): void {
  if (s.over) return;
  if (input.dir === "left") s.x -= 280 * 0.016 * s.p.speed;
  if (input.dir === "right") s.x += 280 * 0.016 * s.p.speed;
  if (input.dir === "up") s.y -= 200 * 0.016 * s.p.speed;
  if (input.dir === "down") s.y += 200 * 0.016 * s.p.speed;
  s.x = Math.max(12, Math.min(DOD_W - 12, s.x));
  s.y = Math.max(DOD_H / 2, Math.min(DOD_H - 12, s.y));
}
export function dodgerStep(s: DodgerState, dt: number, rng: Rng): void {
  if (s.over) return;
  s.time += dt;
  s.score = Math.floor(s.time * 10);
  const spawnRate = 1.4 + s.p.difficulty * 0.5;
  if (rng() < dt * spawnRate * s.p.speed) {
    s.projectiles.push({ x: 10 + rng() * (DOD_W - 20), y: -12, vy: (140 + rng() * 160 + s.time * 4) * s.p.speed, r: 9 * s.p.size });
  }
  for (const pr of s.projectiles) pr.y += pr.vy * dt;
  s.projectiles = s.projectiles.filter((pr) => pr.y < DOD_H + 20);
  for (const pr of s.projectiles) {
    if (Math.abs(pr.x - s.x) < pr.r + 10 && Math.abs(pr.y - s.y) < pr.r + 10) { s.over = true; return; }
  }
}
export function dodgerOver(s: DodgerState): boolean { return s.over; }
export function dodgerBotInput(s: DodgerState, rng: Rng): ArcadeInput {
  if (s.over) return { dir: "none" };
  const near = s.projectiles.filter((p) => p.y > s.y - 140 && p.y < s.y + 20);
  const danger = near.find((p) => Math.abs(p.x - s.x) < p.r + 26);
  if (danger) return { dir: danger.x < s.x ? "right" : "left" };
  void rng;
  return { dir: "none" };
}

// ------------------------------------------------------------ WHACK (taupes 2D)
export const WHACK_COLS = 3, WHACK_ROWS = 3;
export interface WhackState {
  kind: "whack";
  holes: { up: boolean; until: number }[];
  score: number; timeLeft: number; over: boolean;
  p: GameParams;
}
export function whackInit(p: GameParams, rng: Rng): WhackState {
  void rng;
  return { kind: "whack", holes: Array(WHACK_COLS * WHACK_ROWS).fill(null).map(() => ({ up: false, until: 0 })), score: 0, timeLeft: 30, over: false, p };
}
export function whackInput(s: WhackState, input: ArcadeInput & { cell?: number }, now: number): void {
  if (s.over) return;
  if (input.cell !== undefined) {
    const h = s.holes[input.cell];
    if (h && h.up && now < h.until) { h.up = false; s.score += 10 + Math.floor(s.p.difficulty); }
  }
}
export function whackStep(s: WhackState, dt: number, rng: Rng, now: number): void {
  if (s.over) return;
  s.timeLeft -= dt;
  if (s.timeLeft <= 0) { s.over = true; s.timeLeft = 0; return; }
  for (let i = 0; i < s.holes.length; i++) {
    const h = s.holes[i];
    if (h.up && now > h.until) h.up = false;
    else if (!h.up && rng() < dt * (0.8 + s.p.difficulty * 0.35)) {
      h.up = true;
      h.until = now + Math.max(500, 1400 - s.p.difficulty * 90) / s.p.speed;
    }
  }
}
export function whackOver(s: WhackState): boolean { return s.over; }
export function whackBotInput(s: WhackState, rng: Rng, now: number): ArcadeInput & { cell?: number } {
  if (s.over) return { dir: "none" };
  const idx = s.holes.findIndex((h) => h.up && now < h.until);
  if (idx >= 0 && rng() < 0.85) return { cell: idx };
  return { dir: "none" };
}

// ------------------------------------------------------------ STACKER (blocs qui tombent, lignes à compléter)
export const STK_COLS = 6, STK_ROWS = 12;
export interface StackerState {
  kind: "stacker";
  grid: number[][];
  piece: { x: number; y: number; w: number; shape: number[][] } | null;
  fallAcc: number;
  score: number; over: boolean;
  p: GameParams;
}
const SHAPES = [
  [[1, 1, 1, 1]], // I
  [[1, 1], [1, 1]], // O
  [[1, 1, 1]], // L plat
  [[1, 1, 1], [0, 1, 0]], // T
];
export function stackerInit(p: GameParams, rng: Rng): StackerState {
  return { kind: "stacker", grid: Array.from({ length: STK_ROWS }, () => Array(STK_COLS).fill(0)), piece: spawnPiece(rng, p), fallAcc: 0, score: 0, over: false, p };
}
function spawnPiece(rng: Rng, p: GameParams): StackerState["piece"] {
  const shape = SHAPES[Math.floor(rng() * SHAPES.length)];
  return { x: Math.floor((STK_COLS - shape[0].length) / 2), y: 0, w: shape[0].length, shape };
}
export function stackerInput(s: StackerState, input: ArcadeInput): void {
  if (s.over || !s.piece) return;
  if (input.dir === "left" && canMove(s, -1, 0)) s.piece.x--;
  if (input.dir === "right" && canMove(s, 1, 0)) s.piece.x++;
  if (input.dir === "down") stackerStep(s, 0.05, null as never, true); // accélère la chute
}
function canMove(s: StackerState, dx: number, dy: number): boolean {
  const pc = s.piece!;
  for (let r = 0; r < pc.shape.length; r++)
    for (let c = 0; c < pc.shape[r].length; c++)
      if (pc.shape[r][c]) {
        const nx = pc.x + c + dx, ny = pc.y + r + dy;
        if (nx < 0 || nx >= STK_COLS || ny >= STK_ROWS) return false;
        if (ny >= 0 && s.grid[ny][nx]) return false;
      }
  return true;
}
export function stackerStep(s: StackerState, dt: number, rng: Rng, force = false): void {
  if (s.over) return;
  s.fallAcc += dt * (force ? 10 : 1) * s.p.speed * (1 + s.p.difficulty * 0.15);
  const interval = 0.8;
  while (s.fallAcc >= interval && s.piece) {
    s.fallAcc -= interval;
    if (canMove(s, 0, 1)) s.piece.y++;
    else { lockPiece(s, rng); break; }
  }
}
function lockPiece(s: StackerState, rng: Rng): void {
  const pc = s.piece!;
  for (let r = 0; r < pc.shape.length; r++)
    for (let c = 0; c < pc.shape[r].length; c++)
      if (pc.shape[r][c] && pc.y + r >= 0) s.grid[pc.y + r][pc.x + c] = 1;
  // lignes complètes
  let cleared = 0;
  for (let r = STK_ROWS - 1; r >= 0; r--) {
    if (s.grid[r].every((v) => v === 1)) {
      s.grid.splice(r, 1);
      s.grid.unshift(Array(STK_COLS).fill(0));
      cleared++; r++;
    }
  }
  s.score += cleared * 100;
  s.piece = spawnPiece(rng, s.p);
  if (!canMove(s, 0, 0)) s.over = true; // piece bloquée en haut
}
export function stackerOver(s: StackerState): boolean { return s.over; }
export function stackerBotInput(s: StackerState, rng: Rng): ArcadeInput {
  if (s.over || !s.piece) return { dir: "none" };
  // heuristique simple : déplacer vers la colonne la plus basse
  let bestX = s.piece.x, bestH = Infinity;
  for (let x = 0; x <= STK_COLS - s.piece.w; x++) {
    let h = 0;
    for (let r = 0; r < STK_ROWS; r++) if (s.grid[r][x]) { h = STK_ROWS - r; break; }
    if (h < bestH) { bestH = h; bestX = x; }
  }
  void rng;
  return { dir: bestX < s.piece.x ? "left" : bestX > s.piece.x ? "right" : "down" };
}

// ------------------------------------------------------------ types unions étendus
export type ArcadeState2 =
  | ShooterState | BreakoutState | FlappyState | DodgerState | WhackState | StackerState;

export function init2(kind: string, p: GameParams, rng: Rng): ArcadeState2 {
  switch (kind) {
    case "shooter": return shooterInit(p, rng);
    case "breakout": return breakoutInit(p, rng);
    case "flappy": return flappyInit(p, rng);
    case "dodger": return dodgerInit(p, rng);
    case "whack": return whackInit(p, rng);
    case "stacker": return stackerInit(p, rng);
    default: throw new Error(`kind inconnu: ${kind}`);
  }
}
export function input2(s: ArcadeState2, input: ArcadeInput & { cell?: number }, dt: number, now: number): void {
  switch (s.kind) {
    case "shooter": return shooterInput(s, input);
    case "breakout": return breakoutInput(s, input);
    case "flappy": return flappyInput(s, input);
    case "dodger": return dodgerInput(s, input);
    case "whack": return whackInput(s, input, now);
    case "stacker": return stackerInput(s, input);
  }
}
export function step2(s: ArcadeState2, dt: number, rng: Rng, now: number): void {
  switch (s.kind) {
    case "shooter": return shooterStep(s, dt, rng);
    case "breakout": return breakoutStep(s, dt);
    case "flappy": return flappyStep(s, dt, rng);
    case "dodger": return dodgerStep(s, dt, rng);
    case "whack": return whackStep(s, dt, rng, now);
    case "stacker": return stackerStep(s, dt, rng);
  }
}
export function over2(s: ArcadeState2): boolean {
  switch (s.kind) {
    case "shooter": return shooterOver(s);
    case "breakout": return breakoutOver(s);
    case "flappy": return flappyOver(s);
    case "dodger": return dodgerOver(s);
    case "whack": return whackOver(s);
    case "stacker": return stackerOver(s);
  }
}
/** Bêtise de bot : avec une probabilité liée à la difficulté, coup au hasard. */
function blunder2(s: ArcadeState2, input: ArcadeInput & { cell?: number }, rng: Rng, difficulty: number): ArcadeInput & { cell?: number } {
  if (rng() >= blunderChance(difficulty) * 0.7) return input;
  if (s.kind === "whack") return { cell: Math.floor(rng() * 9) };
  const dirs = ["up", "down", "left", "right", "none"] as const;
  return { dir: dirs[Math.floor(rng() * dirs.length)] };
}

export function botInput2(s: ArcadeState2, rng: Rng, now: number, difficulty = 5): ArcadeInput & { cell?: number } {
  const diff = clampDifficulty(difficulty);
  let input: ArcadeInput & { cell?: number };
  switch (s.kind) {
    case "shooter": input = shooterBotInput(s, rng); break;
    case "breakout": input = breakoutBotInput(s); break;
    case "flappy": input = flappyBotInput(s); break;
    case "dodger": input = dodgerBotInput(s, rng); break;
    case "whack": input = whackBotInput(s, rng, now); break;
    case "stacker": input = stackerBotInput(s, rng); break;
    default: input = { dir: "none" };
  }
  return blunder2(s, input, rng, diff);
}
export function score2(s: ArcadeState2): number {
  switch (s.kind) {
    case "shooter": return s.score;
    case "breakout": return s.score;
    case "flappy": return s.score;
    case "dodger": return s.score;
    case "whack": return s.score;
    case "stacker": return s.score;
  }
}
