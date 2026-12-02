/**
 * 3 archétypes arcade supplémentaires (logique pure) :
 * - racer3d : course de voitures en projection 3D (voies, dépassements, nitro)
 * - simon2d : séquence de 4 pads à reproduire en temps réel (accélère à chaque tour)
 * - mines   : démineur 2D (grille, chiffres, mines)
 */
import { Rng } from "../../game-engine/types";
import { blunderChance, clampDifficulty } from "../../game-engine/botLevels";
import type { ArcadeInput } from "./logic";
import { GameParams } from "./logic2";

// ------------------------------------------------------------ RACER 3D
export interface Racer3DState {
  kind: "racer3d";
  lane: number; z: number; speed: number; nitro: number;
  cars: { lane: number; z: number; speed: number; passed?: boolean }[];
  score: number; over: boolean;
  p: GameParams;
}
export function racer3dInit(p: GameParams, rng: Rng): Racer3DState {
  void rng;
  return { kind: "racer3d", lane: 0, z: 0, speed: 80, nitro: 100, cars: [], score: 0, over: false, p };
}
export function racer3dInput(s: Racer3DState, input: ArcadeInput): void {
  if (s.over) return;
  if (input.dir === "left") s.lane = Math.max(-1, s.lane - 1);
  if (input.dir === "right") s.lane = Math.min(1, s.lane + 1);
  if (input.action === "bomb" && s.nitro > 20) { s.speed += 60; s.nitro -= 20; }
}
export function racer3dStep(s: Racer3DState, dt: number, rng: Rng): void {
  if (s.over) return;
  s.nitro = Math.min(100, s.nitro + dt * 8);
  s.speed = Math.min(260, Math.max(80, s.speed - dt * 30)); // retour à la vitesse de croisière
  s.z += s.speed * dt;
  const spawn = 0.5 + s.p.difficulty * 0.22;
  if (rng() < dt * spawn * s.p.speed / 80) {
    const lane = Math.floor(rng() * 3) - 1;
    if (!s.cars.some((c) => c.lane === lane && c.z > s.z + 300)) {
      s.cars.push({ lane, z: s.z + 420 + rng() * 120, speed: 40 + rng() * 60 + s.p.difficulty * 6 });
    }
  }
  for (const c of s.cars) {
    c.z -= (c.speed) * dt * 0.6; // vitesse relative
    const dz = c.z - s.z;
    if (Math.abs(dz) < 18 && c.lane === s.lane) { s.over = true; return; }
    if (dz < -30 && !c.passed) { c.passed = true; s.score += 10; }
  }
  s.cars = s.cars.filter((c) => c.z - s.z > -60 && c.z - s.z < 600);
}
export function racer3dOver(s: Racer3DState): boolean { return s.over; }
export function racer3dBotInput(s: Racer3DState, rng: Rng): ArcadeInput {
  if (s.over) return { dir: "none" };
  const danger = s.cars.filter((c) => c.z - s.z < 140 && c.z - s.z > 0 && c.lane === s.lane);
  if (danger.length) {
    const free = [-1, 0, 1].filter((l) => !s.cars.some((c) => c.lane === l && c.z - s.z < 150 && c.z - s.z > -10));
    const target = free.length ? free[Math.floor(rng() * free.length)] : s.lane;
    return { dir: target < s.lane ? "left" : target > s.lane ? "right" : "none" };
  }
  if (s.nitro > 60 && rng() < 0.01) return { action: "bomb", dir: "none" };
  return { dir: "none" };
}

// ------------------------------------------------------------ SIMON 2D temps réel
export const SIMON_PADS = 4;
export interface Simon2DState {
  kind: "simon2d";
  sequence: number[];
  inputIdx: number;
  score: number; // longueur atteinte
  phase: "show" | "input";
  showIdx: number; showUntil: number;
  over: boolean;
  p: GameParams;
}
export function simon2dInit(p: GameParams, rng: Rng): Simon2DState {
  const seq = [Math.floor(rng() * SIMON_PADS)];
  return { kind: "simon2d", sequence: seq, inputIdx: 0, score: 0, phase: "show", showIdx: 0, showUntil: Date.now() + 800, over: false, p };
}
export function simon2dInput(s: Simon2DState, input: ArcadeInput & { cell?: number }, now: number): void {
  if (s.over || s.phase !== "input" || input.cell === undefined) return;
  const expected = s.sequence[s.inputIdx];
  if (input.cell === expected) {
    s.inputIdx++;
    if (s.inputIdx >= s.sequence.length) {
      s.score = s.sequence.length;
      s.sequence.push(Math.floor(Math.random() * SIMON_PADS));
      s.inputIdx = 0;
      s.phase = "show";
      s.showIdx = 0;
      s.showUntil = now + 700;
    }
  } else {
    s.over = true;
  }
}
export function simon2dStep(s: Simon2DState, dt: number, now: number): void {
  void dt;
  if (s.over) return;
  if (s.phase === "show") {
    const speedUp = Math.max(180, 700 - s.p.difficulty * 50) / s.p.speed;
    if (now >= s.showUntil) {
      s.showIdx++;
      if (s.showIdx >= s.sequence.length) {
        s.phase = "input";
        s.inputIdx = 0;
      } else {
        s.showUntil = now + speedUp;
      }
    }
  }
}
export function simon2dOver(s: Simon2DState): boolean { return s.over; }
export function simon2dBotInput(s: Simon2DState, now: number): ArcadeInput & { cell?: number } {
  if (s.over || s.phase !== "input") return { dir: "none" };
  void now;
  return { cell: s.sequence[s.inputIdx] };
}

// ------------------------------------------------------------ DEMINEUR 2D
export interface MinesState {
  kind: "mines";
  cols: number; rows: number;
  grid: number[][]; // -1 = mine, sinon nb de mines adjacentes (caché)
  revealed: boolean[][];
  flagged: boolean[][];
  mines: number;
  revealedCount: number;
  over: boolean; won: boolean;
  p: GameParams;
}
export function minesInit(p: GameParams, rng: Rng): MinesState {
  const cols = 6 + Math.floor(p.difficulty / 4); // 6..8
  const rows = 6 + Math.floor(p.difficulty / 5); // 6..7
  const mines = 4 + p.difficulty; // 5..14
  const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
  let placed = 0;
  while (placed < mines) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    if (grid[y][x] !== -1) { grid[y][x] = -1; placed++; }
  }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] === -1) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && grid[ny][nx] === -1) n++;
        }
      grid[y][x] = n;
    }
  return {
    kind: "mines", cols, rows, grid,
    revealed: Array.from({ length: rows }, () => Array(cols).fill(false)),
    flagged: Array.from({ length: rows }, () => Array(cols).fill(false)),
    mines, revealedCount: 0, over: false, won: false, p,
  };
}
export function minesInput(s: MinesState, input: ArcadeInput & { cell?: number }): void {
  if (s.over || input.cell === undefined) return;
  const x = input.cell % s.cols, y = Math.floor(input.cell / s.cols);
  if (x < 0 || y < 0 || x >= s.cols || y >= s.rows || s.revealed[y][x]) return;
  if (s.grid[y][x] === -1) { s.over = true; s.revealed[y][x] = true; return; }
  reveal(s, x, y);
  if (s.revealedCount === s.cols * s.rows - s.mines) { s.over = true; s.won = true; }
}
function reveal(s: MinesState, x: number, y: number): void {
  if (x < 0 || y < 0 || x >= s.cols || y >= s.rows || s.revealed[y][x]) return;
  s.revealed[y][x] = true;
  s.revealedCount++;
  if (s.grid[y][x] === 0) {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) reveal(s, x + dx, y + dy);
  }
}
export function minesStep(s: MinesState): void { /* tour par clic, pas de temps */ void s; }
export function minesOver(s: MinesState): boolean { return s.over; }
export function minesBotInput(s: MinesState, rng: Rng): ArcadeInput & { cell?: number } {
  if (s.over) return { dir: "none" };
  // révèle une case cachée non flaguée (stratégie simple sûre si chiffre 0 connu)
  const safe: number[] = [];
  for (let y = 0; y < s.rows; y++)
    for (let x = 0; x < s.cols; x++)
      if (!s.revealed[y][x] && !s.flagged[y][x] && s.grid[y][x] !== -1) safe.push(y * s.cols + x);
  if (safe.length && rng() < 0.9) return { cell: safe[Math.floor(rng() * safe.length)] };
  const hidden: number[] = [];
  for (let y = 0; y < s.rows; y++)
    for (let x = 0; x < s.cols; x++) if (!s.revealed[y][x]) hidden.push(y * s.cols + x);
  return { cell: hidden[Math.floor(rng() * hidden.length)] };
}

// ------------------------------------------------------------ dispatch
export type ArcadeState3 = Racer3DState | Simon2DState | MinesState;

export function init3(kind: string, p: GameParams, rng: Rng): ArcadeState3 {
  switch (kind) {
    case "racer3d": return racer3dInit(p, rng);
    case "simon2d": return simon2dInit(p, rng);
    case "mines": return minesInit(p, rng);
    default: throw new Error(`kind3 inconnu: ${kind}`);
  }
}
export function input3(s: ArcadeState3, input: ArcadeInput & { cell?: number }, now: number): void {
  switch (s.kind) {
    case "racer3d": return racer3dInput(s, input);
    case "simon2d": return simon2dInput(s, input, now);
    case "mines": return minesInput(s, input);
  }
}
export function step3(s: ArcadeState3, dt: number, rng: Rng, now: number): void {
  switch (s.kind) {
    case "racer3d": return racer3dStep(s, dt, rng);
    case "simon2d": return simon2dStep(s, dt, now);
    case "mines": return minesStep(s);
  }
}
export function over3(s: ArcadeState3): boolean {
  switch (s.kind) {
    case "racer3d": return racer3dOver(s);
    case "simon2d": return simon2dOver(s);
    case "mines": return minesOver(s);
  }
}
function blunder3(s: ArcadeState3, input: ArcadeInput & { cell?: number }, rng: Rng, difficulty: number): ArcadeInput & { cell?: number } {
  if (rng() >= blunderChance(difficulty) * 0.7) return input;
  if (s.kind === "simon2d") return { cell: Math.floor(rng() * 4) };
  if (s.kind === "mines") return { cell: Math.floor(rng() * s.cols * s.rows) };
  const dirs = ["up", "down", "left", "right", "none"] as const;
  return { dir: dirs[Math.floor(rng() * dirs.length)] };
}

export function botInput3(s: ArcadeState3, rng: Rng, now: number, difficulty = 5): ArcadeInput & { cell?: number } {
  const diff = clampDifficulty(difficulty);
  let input: ArcadeInput & { cell?: number };
  switch (s.kind) {
    case "racer3d": input = racer3dBotInput(s, rng); break;
    case "simon2d": input = simon2dBotInput(s, now); break;
    case "mines": input = minesBotInput(s, rng); break;
    default: input = { dir: "none" };
  }
  return blunder3(s, input, rng, diff);
}
export function score3(s: ArcadeState3): number {
  switch (s.kind) {
    case "racer3d": return s.score;
    case "simon2d": return s.score;
    case "mines": return s.revealedCount;
  }
}
