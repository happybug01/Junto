/**
 * Moteurs de jeux arcade temps réel de Junto (logique pure, testable).
 * Coordonnées logiques fixes ; le rendu (Skia) projette ces coordonnées.
 * Chaque moteur : init / applyInput / step / isOver / winner / botInput.
 */
import { PlayerId, Rng } from "../../game-engine/types";
import { blunderChance, clampDifficulty, reactWindow } from "../../game-engine/botLevels";

export type ArcadeInput = { dir?: "up" | "down" | "left" | "right" | "none"; action?: "bomb" | "shoot" | "none" };

// ---------------------------------------------------------------- PONG
export interface PongState {
  kind: "pong";
  w: number; h: number;
  ball: { x: number; y: number; vx: number; vy: number; r: number };
  paddles: Record<PlayerId, { x: number; y: number; w: number; h: number; speed: number }>;
  scores: Record<PlayerId, number>;
  winScore: number;
  lastScorer?: PlayerId;
}

export const PONG_W = 800, PONG_H = 500;

export function pongInit(players: PlayerId[], rng: Rng): PongState {
  const ids = players.slice(0, 2);
  const paddles: PongState["paddles"] = {};
  ids.forEach((id, i) => {
    paddles[id] = { x: i === 0 ? 20 : PONG_W - 34, y: PONG_H / 2 - 45, w: 14, h: 90, speed: 420 };
  });
  const scores: Record<PlayerId, number> = {};
  ids.forEach((id) => (scores[id] = 0));
  const angle = (rng() - 0.5) * 1.2;
  return {
    kind: "pong",
    w: PONG_W, h: PONG_H,
    ball: { x: PONG_W / 2, y: PONG_H / 2, vx: 320 * Math.cos(angle) * (rng() < 0.5 ? 1 : -1), vy: 320 * Math.sin(angle), r: 9 },
    paddles,
    scores,
    winScore: 5,
  };
}

export function pongInput(state: PongState, playerId: PlayerId, input: ArcadeInput): void {
  const p = state.paddles[playerId];
  if (!p) return;
  const dir = input.dir ?? "none";
  if (dir === "up") p.y -= p.speed * 0.016;
  if (dir === "down") p.y += p.speed * 0.016;
  p.y = Math.max(0, Math.min(state.h - p.h, p.y));
}

export function pongStep(state: PongState, dt: number, rng: Rng): void {
  const b = state.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // rebonds haut/bas
  if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); }
  if (b.y + b.r > state.h) { b.y = state.h - b.r; b.vy = -Math.abs(b.vy); }
  // rebonds raquettes
  for (const id of Object.keys(state.paddles)) {
    const p = state.paddles[id];
    if (b.x - b.r < p.x + p.w && b.x + b.r > p.x && b.y + b.r > p.y && b.y - b.r < p.y + p.h) {
      b.x = p.x + p.w + b.r;
      b.vx = Math.abs(b.vx) * 1.06;
      b.vy += ((b.y - (p.y + p.h / 2)) / (p.h / 2)) * 220;
    }
    if (b.x + b.r > p.x + p.w && b.x - b.r < p.x + 2 * p.w && b.y + b.r > p.y && b.y - b.r < p.y + p.h && b.vx > 0 && p.x > state.w / 2) {
      // raquette droite
    }
  }
  const left = state.paddles[Object.keys(state.paddles)[0]];
  const right = state.paddles[Object.keys(state.paddles)[1]];
  if (right && b.x + b.r > right.x && b.x - b.r < right.x + right.w && b.y + b.r > right.y && b.y - b.r < right.y + right.h && b.vx > 0) {
    b.x = right.x - b.r;
    b.vx = -Math.abs(b.vx) * 1.06;
    b.vy += ((b.y - (right.y + right.h / 2)) / (right.h / 2)) * 220;
  }
  // point marqué
  if (b.x < -20) {
    const scorer = Object.keys(state.scores)[1];
    state.scores[scorer]++;
    state.lastScorer = scorer;
    resetBall(state, rng, 1);
  } else if (b.x > state.w + 20) {
    const scorer = Object.keys(state.scores)[0];
    state.scores[scorer]++;
    state.lastScorer = scorer;
    resetBall(state, rng, -1);
  }
  void left;
}

function resetBall(state: PongState, rng: Rng, dir: number): void {
  const angle = (rng() - 0.5) * 1.0;
  state.ball = { x: state.w / 2, y: state.h / 2, vx: 320 * Math.cos(angle) * dir, vy: 320 * Math.sin(angle), r: 9 };
}

export function pongOver(state: PongState): boolean {
  return Object.values(state.scores).some((s) => s >= state.winScore);
}
export function pongWinner(state: PongState): PlayerId[] {
  const max = Math.max(...Object.values(state.scores));
  return Object.keys(state.scores).filter((id) => state.scores[id] === max);
}
export function pongBotInput(state: PongState, botId: PlayerId, difficulty = 5, rng: Rng = Math.random): ArcadeInput {
  const p = state.paddles[botId];
  if (!p) return { dir: "none" };
  const diff = clampDifficulty(difficulty);
  // grosse bêtise : direction aléatoire (les bots faibles en font souvent)
  if (rng() < blunderChance(diff) * 0.6) {
    const r = rng();
    return { dir: r < 0.33 ? "up" : r < 0.66 ? "down" : "none" };
  }
  // les forts prédisent où sera la balle quand elle arrivera à leur raquette
  const skill = diff / 10;
  const b = state.ball;
  let targetY = b.y;
  if (Math.abs(b.vx) > 1) {
    const t = Math.abs((p.x - b.x) / b.vx);
    let py = b.y + b.vy * t * (0.3 + 0.7 * skill); // prédiction partielle, complète au niveau 10
    // rebonds haut/bas (onde triangulaire)
    const h = state.h - 2 * b.r;
    if (h > 0) {
      const m = Math.abs(py - b.r) % (2 * h);
      py = b.r + (m > h ? 2 * h - m : m);
    }
    targetY = Math.max(b.r, Math.min(state.h - b.r, py));
  }
  // erreur de visée : nulle au niveau 10, grande pour les faibles
  const aimError = (10 - diff) * 5 * (rng() - 0.5) * 2;
  const target = targetY - p.h / 2 + aimError;
  const d = target - p.y;
  return { dir: Math.abs(d) < 8 ? "none" : d > 0 ? "down" : "up" };
}

// ---------------------------------------------------------------- SNAKE RACE
export const SNAKE_COLS = 24, SNAKE_ROWS = 18;
export interface SnakeState {
  kind: "snake";
  cols: number; rows: number;
  snakes: Record<PlayerId, { body: { x: number; y: number }[]; dir: string; alive: boolean; grow: number }>;
  food: { x: number; y: number }[];
  tick: number;
  tickMs: number;
  winner?: PlayerId;
}

export function snakeInit(players: PlayerId[], rng: Rng): SnakeState {
  const snakes: SnakeState["snakes"] = {};
  players.slice(0, 2).forEach((id, i) => {
    const y = 4 + i * (SNAKE_ROWS - 8);
    snakes[id] = { body: [{ x: 4 + i * 6, y }, { x: 3 + i * 6, y }, { x: 2 + i * 6, y }], dir: "right", alive: true, grow: 0 };
  });
  return { kind: "snake", cols: SNAKE_COLS, rows: SNAKE_ROWS, snakes, food: [spawnFood(players, rng, {})], tick: 0, tickMs: 140 };
}

function spawnFood(players: PlayerId[], rng: Rng, occupied: Record<string, boolean>): { x: number; y: number } {
  void players;
  let x = 0, y = 0, tries = 0;
  do {
    x = Math.floor(rng() * SNAKE_COLS);
    y = Math.floor(rng() * SNAKE_ROWS);
    tries++;
  } while (occupied[`${x},${y}`] && tries < 100);
  return { x, y };
}

const DIRS: Record<string, { x: number; y: number }> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPPOSITE: Record<string, string> = { up: "down", down: "up", left: "right", right: "left" };

export function snakeInput(state: SnakeState, playerId: PlayerId, input: ArcadeInput): void {
  const s = state.snakes[playerId];
  if (!s || !s.alive) return;
  const dir = input.dir;
  if (dir && dir !== "none" && OPPOSITE[dir] !== s.dir) s.dir = dir;
}

export function snakeStep(state: SnakeState, rng: Rng): void {
  state.tick++;
  const occupied: Record<string, boolean> = {};
  for (const id of Object.keys(state.snakes)) {
    const s = state.snakes[id];
    if (s.alive) for (const seg of s.body) occupied[`${seg.x},${seg.y}`] = true;
  }
  const heads: Record<PlayerId, { x: number; y: number }> = {};
  for (const id of Object.keys(state.snakes)) {
    const s = state.snakes[id];
    if (!s.alive) continue;
    const d = DIRS[s.dir];
    const head = { x: s.body[0].x + d.x, y: s.body[0].y + d.y };
    heads[id] = head;
    // collisions mur
    if (head.x < 0 || head.y < 0 || head.x >= state.cols || head.y >= state.rows) { s.alive = false; continue; }
    // collision avec un corps (y compris soi-même, sauf la queue qui bouge)
    for (const oid of Object.keys(state.snakes)) {
      const other = state.snakes[oid];
      if (!other.alive) continue;
      const body = other.body.slice(0, other.grow > 0 ? other.body.length : other.body.length - 1);
      if (body.some((seg) => seg.x === head.x && seg.y === head.y)) { s.alive = false; break; }
    }
    if (!s.alive) continue;
    s.body.unshift(head);
    // nourriture ?
    const fi = state.food.findIndex((f) => f.x === head.x && f.y === head.y);
    if (fi >= 0) {
      state.food.splice(fi, 1);
      s.grow += 2;
      const occ: Record<string, boolean> = {};
      for (const oid of Object.keys(state.snakes)) for (const seg of state.snakes[oid].body) occ[`${seg.x},${seg.y}`] = true;
      state.food.push(spawnFood(Object.keys(state.snakes), rng, occ));
    }
    if (s.grow > 0) s.grow--; else s.body.pop();
  }
  // tête contre tête : le plus long perd en cas d'égalité gérée simplement
  const alive = Object.keys(state.snakes).filter((id) => state.snakes[id].alive);
  if (alive.length === 1) state.winner = alive[0];
  else if (alive.length === 0) {
    // égalité : plus long gagne
    let best: PlayerId | undefined; let bestLen = -1;
    for (const id of Object.keys(state.snakes)) {
      const l = state.snakes[id].body.length;
      if (l > bestLen) { bestLen = l; best = id; }
    }
    state.winner = best;
  }
}

export function snakeOver(state: SnakeState): boolean {
  return state.winner !== undefined;
}
export function snakeWinner(state: SnakeState): PlayerId[] {
  return state.winner ? [state.winner] : [];
}
export function snakeBotInput(state: SnakeState, botId: PlayerId, rng: Rng, difficulty = 5): ArcadeInput {
  const s = state.snakes[botId];
  if (!s || !s.alive) return { dir: "none" };
  const head = s.body[0];
  const food = state.food[0];
  if (!food) return { dir: "none" };
  const diff = clampDifficulty(difficulty);
  const options = ["up", "down", "left", "right"].filter((d) => OPPOSITE[d] !== s.dir);
  const safe = options.filter((d) => {
    const dd = DIRS[d];
    const nx = head.x + dd.x, ny = head.y + dd.y;
    if (nx < 0 || ny < 0 || nx >= state.cols || ny >= state.rows) return false;
    return !Object.values(state.snakes).some((o) => o.alive && o.body.some((seg) => seg.x === nx && seg.y === ny));
  });
  // bêtise : les bots faibles foncent au hasard, parfois droit dans un mur
  if (rng() < blunderChance(diff) * 0.8) {
    const pool = diff <= 3 ? options : safe.length ? safe : options; // très faibles ignorent la sécurité
    return { dir: (pool[Math.floor(rng() * pool.length)] ?? "none") as ArcadeInput["dir"] };
  }
  const pool = safe.length ? safe : options;
  // choisir la direction qui rapproche le plus de la nourriture
  let bestDir = pool[0], bestDist = Infinity;
  for (const d of pool) {
    const dd = DIRS[d];
    let dist = Math.abs(head.x + dd.x - food.x) + Math.abs(head.y + dd.y - food.y);
    // les forts pénalisent les coups qui enferment (peu de cases libres autour)
    if (diff >= 8) {
      const nx = head.x + dd.x, ny = head.y + dd.y;
      let free = 0;
      for (const nd of ["up", "down", "left", "right"]) {
        const px = nx + DIRS[nd].x, py = ny + DIRS[nd].y;
        if (px >= 0 && py >= 0 && px < state.cols && py < state.rows && !Object.values(state.snakes).some((o) => o.alive && o.body.some((seg) => seg.x === px && seg.y === py))) free++;
      }
      dist -= free * 0.6;
    }
    if (dist < bestDist) { bestDist = dist; bestDir = d; }
  }
  return { dir: bestDir as ArcadeInput["dir"] };
}

// ---------------------------------------------------------------- BOMBER ARENA
export const BOMB_COLS = 13, BOMB_ROWS = 11;
export interface BomberState {
  kind: "bomber";
  cols: number; rows: number;
  grid: number[][]; // 0 vide, 1 mur indestructible, 2 bloc destructible
  players: Record<PlayerId, { x: number; y: number; alive: boolean; range: number; bombs: number }>;
  bombs: { x: number; y: number; owner: PlayerId; timer: number }[];
  explosions: { x: number; y: number; until: number }[];
  powerups: { x: number; y: number; kind: "range" | "bomb" }[];
  tick: number;
  winner?: PlayerId;
}

export function bomberInit(players: PlayerId[], rng: Rng): BomberState {
  const grid: number[][] = [];
  for (let y = 0; y < BOMB_ROWS; y++) {
    const row: number[] = [];
    for (let x = 0; x < BOMB_COLS; x++) {
      if (x === 0 || y === 0 || x === BOMB_COLS - 1 || y === BOMB_ROWS - 1) row.push(1);
      else if (x % 2 === 0 && y % 2 === 0) row.push(1);
      else row.push(rng() < 0.55 ? 2 : 0);
    }
    grid.push(row);
  }
  const playersMap: BomberState["players"] = {};
  players.slice(0, 4).forEach((id, i) => {
    const spots = [[1, 1], [BOMB_COLS - 2, 1], [1, BOMB_ROWS - 2], [BOMB_COLS - 2, BOMB_ROWS - 2]];
    const [x, y] = spots[i % 4];
    grid[y][x] = 0;
    grid[y][x + 1] = 0; grid[y][x - 1] = 0; grid[y + 1][x] = 0; grid[y - 1][x] = 0;
    playersMap[id] = { x, y, alive: true, range: 2, bombs: 1 };
  });
  return { kind: "bomber", cols: BOMB_COLS, rows: BOMB_ROWS, grid, players: playersMap, bombs: [], explosions: [], powerups: [], tick: 0 };
}

const CELL = 40;
export function bomberInput(state: BomberState, playerId: PlayerId, input: ArcadeInput, _dt: number): void {
  const p = state.players[playerId];
  if (!p || !p.alive) return;
  const dir = input.dir ?? "none";
  let nx = p.x, ny = p.y;
  if (dir === "up") ny--; else if (dir === "down") ny++; else if (dir === "left") nx--; else if (dir === "right") nx++;
  if (dir !== "none" && nx >= 0 && ny >= 0 && nx < state.cols && ny < state.rows && state.grid[ny][nx] === 0 && !state.bombs.some((b) => b.x === nx && b.y === ny)) {
    p.x = nx; p.y = ny;
  }
  if (input.action === "bomb" && p.bombs > 0 && !state.bombs.some((b) => b.x === p.x && b.y === p.y)) {
    state.bombs.push({ x: p.x, y: p.y, owner: playerId, timer: 2000 });
    p.bombs--;
  }
}

export function bomberStep(state: BomberState, dt: number, rng: Rng, now: number): void {
  state.tick++;
  // timers des bombes
  for (const bomb of state.bombs) bomb.timer -= dt * 1000;
  const exploding = state.bombs.filter((b) => b.timer <= 0);
  state.bombs = state.bombs.filter((b) => b.timer > 0);
  for (const bomb of exploding) {
    const owner = state.players[bomb.owner];
    if (owner) owner.bombs++;
    // explosion en croix
    const cells: { x: number; y: number }[] = [{ x: bomb.x, y: bomb.y }];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let i = 1; i <= (state.players[bomb.owner]?.range ?? 2); i++) {
        const x = bomb.x + dx * i, y = bomb.y + dy * i;
        if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) break;
        if (state.grid[y][x] === 1) break;
        cells.push({ x, y });
        if (state.grid[y][x] === 2) {
          state.grid[y][x] = 0;
          if (rng() < 0.25) state.powerups.push({ x, y, kind: rng() < 0.5 ? "range" : "bomb" });
          break;
        }
      }
    }
    for (const c of cells) state.explosions.push({ x: c.x, y: c.y, until: now + 450 });
    // touchés
    for (const id of Object.keys(state.players)) {
      const p = state.players[id];
      if (p.alive && cells.some((c) => c.x === p.x && c.y === p.y)) p.alive = false;
    }
  }
  // cleanup explosions
  state.explosions = state.explosions.filter((e) => e.until > now);
  // ramassage des bonus
  for (const id of Object.keys(state.players)) {
    const p = state.players[id];
    if (!p.alive) continue;
    const pi = state.powerups.findIndex((u) => u.x === p.x && u.y === p.y);
    if (pi >= 0) {
      const u = state.powerups.splice(pi, 1)[0];
      if (u.kind === "range") p.range++; else p.bombs++;
    }
  }
  // victoire
  const alive = Object.keys(state.players).filter((id) => state.players[id].alive);
  if (alive.length === 1) state.winner = alive[0];
  else if (alive.length === 0) state.winner = Object.keys(state.players)[0];
  void CELL;
}

export function bomberOver(state: BomberState): boolean {
  return state.winner !== undefined;
}
export function bomberWinner(state: BomberState): PlayerId[] {
  return state.winner ? [state.winner] : [];
}
/** Cases dangereuses (bombes posées, explosions, lignes de feu des bombes). */
function bomberDangerCells(state: BomberState): Set<string> {
  const danger = new Set<string>();
  for (const e of state.explosions) danger.add(`${e.x},${e.y}`);
  for (const b of state.bombs) {
    danger.add(`${b.x},${b.y}`);
    const range = state.players[b.owner]?.range ?? 2;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let i = 1; i <= range; i++) {
        const x = b.x + dx * i, y = b.y + dy * i;
        if (x < 0 || y < 0 || x >= state.cols || y >= state.rows || state.grid[y][x] === 1) break;
        danger.add(`${x},${y}`);
      }
    }
  }
  return danger;
}

export function bomberBotInput(state: BomberState, botId: PlayerId, rng: Rng, difficulty = 5): ArcadeInput {
  const p = state.players[botId];
  if (!p || !p.alive) return { dir: "none" };
  const diff = clampDifficulty(difficulty);
  const danger = bomberDangerCells(state);
  const neighbors = ["up", "down", "left", "right"].map((d) => {
    let nx = p.x, ny = p.y;
    if (d === "up") ny--; else if (d === "down") ny++; else if (d === "left") nx--; else nx++;
    return { d, nx, ny, ok: nx >= 0 && ny >= 0 && nx < state.cols && ny < state.rows && state.grid[ny][nx] === 0 && !danger.has(`${nx},${ny}`) };
  });
  const safe = neighbors.filter((n) => n.ok);
  // bêtise : les bots faibles se déplacent au hasard, parfois vers le danger
  if (rng() < blunderChance(diff) * 0.7) {
    const all = ["up", "down", "left", "right"].map((d) => {
      let nx = p.x, ny = p.y;
      if (d === "up") ny--; else if (d === "down") ny++; else if (d === "left") nx--; else nx++;
      return { d, ok: nx >= 0 && ny >= 0 && nx < state.cols && ny < state.rows && state.grid[ny][nx] === 0 };
    }).filter((n) => n.ok);
    return { dir: (all[Math.floor(rng() * all.length)]?.d ?? "none") as ArcadeInput["dir"] };
  }
  // les forts posent une bombe quand elle touche un bloc ou un ennemi, puis fuient
  if (diff >= 7 && p.bombs > 0 && !state.bombs.some((b) => b.x === p.x && b.y === p.y)) {
    const nearTarget =
      neighbors.some((n) => state.grid[n.ny]?.[n.nx] === 2) ||
      Object.entries(state.players).some(([id, q]) => id !== botId && q.alive && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) <= (p.range ?? 2) + 1);
    if (nearTarget && rng() < 0.6) return { action: "bomb", dir: "none" };
  } else if (diff >= 4 && diff < 7 && p.bombs > 0 && !state.bombs.some((b) => b.x === p.x && b.y === p.y) && rng() < 0.3) {
    return { action: "bomb", dir: "none" };
  }
  // fuite prioritaire si on est en danger, sinon déplacement sûr vers le centre
  if (danger.has(`${p.x},${p.y}`) && safe.length) {
    return { dir: safe[Math.floor(rng() * safe.length)].d as ArcadeInput["dir"] };
  }
  if (safe.length) {
    const cx = (state.cols - 1) / 2, cy = (state.rows - 1) / 2;
    let best = safe[0], bestScore = Infinity;
    for (const n of safe) {
      const score = diff >= 6 ? Math.abs(n.nx - cx) + Math.abs(n.ny - cy) : rng();
      if (score < bestScore) { bestScore = score; best = n; }
    }
    return { dir: best.d as ArcadeInput["dir"] };
  }
  return { dir: "none" };
}

// ---------------------------------------------------------------- RUNNER 3D (projection perspective)
export interface Runner3DState {
  kind: "runner3d";
  lane: number; // -1, 0, 1
  z: number; // distance parcourue
  speed: number;
  obstacles: { lane: number; z: number }[];
  score: number;
  alive: boolean;
  playerId: PlayerId;
}

export function runner3dInit(playerId: PlayerId, rng: Rng): Runner3DState {
  void rng;
  return { kind: "runner3d", lane: 0, z: 0, speed: 60, obstacles: [], score: 0, alive: true, playerId };
}

export function runner3dInput(state: Runner3DState, _playerId: PlayerId, input: ArcadeInput): void {
  if (!state.alive) return;
  if (input.dir === "left") state.lane = Math.max(-1, state.lane - 1);
  if (input.dir === "right") state.lane = Math.min(1, state.lane + 1);
}

export function runner3dStep(state: Runner3DState, dt: number, rng: Rng): void {
  if (!state.alive) return;
  state.z += state.speed * dt;
  state.score = Math.floor(state.z);
  state.speed = 60 + state.z * 0.02; // accélération progressive
  // spawn d'obstacles
  if (rng() < dt * (1.2 + state.z * 0.0015)) {
    const lane = Math.floor(rng() * 3) - 1;
    state.obstacles.push({ lane, z: state.z + 400 });
  }
  // collision : obstacle dans ma voie proche de z=0
  state.obstacles = state.obstacles.filter((o) => {
    const dz = o.z - state.z;
    if (Math.abs(dz) < 12 && o.lane === state.lane) state.alive = false;
    return dz > -20;
  });
}

export function runner3dOver(state: Runner3DState): boolean {
  return !state.alive;
}
export function runner3dWinner(state: Runner3DState): PlayerId[] {
  return state.alive ? [state.playerId] : []; // en solo : battu = pas de gagnant
}
export function runner3dBotInput(state: Runner3DState, _botId: PlayerId, rng: Rng, difficulty = 5): ArcadeInput {
  if (!state.alive) return { dir: "none" };
  const diff = clampDifficulty(difficulty);
  // les forts voient plus loin (réagissent tôt), les faibles réagissent tard
  const window = reactWindow(diff);
  const danger = state.obstacles.filter((o) => o.z - state.z < window && o.z - state.z > 0);
  const lanes = [-1, 0, 1].map((l) => ({ l, danger: danger.some((o) => o.lane === l && o.z - state.z < window * 0.75) }));
  // bêtise : foncer dans une voie dangereuse
  if (rng() < blunderChance(diff) * 0.8) {
    const bad = lanes.filter((x) => x.danger);
    const target = bad.length ? bad[Math.floor(rng() * bad.length)].l : state.lane;
    if (target < state.lane) return { dir: "left" };
    if (target > state.lane) return { dir: "right" };
    return { dir: "none" };
  }
  const free = lanes.filter((x) => !x.danger);
  const target = free.length ? free[Math.floor(rng() * free.length)].l : state.lane;
  if (target < state.lane) return { dir: "left" };
  if (target > state.lane) return { dir: "right" };
  return { dir: "none" };
}

// ---------------------------------------------------------------- dispatch
export type ArcadeState = PongState | SnakeState | BomberState | Runner3DState;

export function arcadeInit(kind: string, players: PlayerId[], rng: Rng): ArcadeState {
  switch (kind) {
    case "pong": return pongInit(players, rng);
    case "snake": return snakeInit(players, rng);
    case "bomber": return bomberInit(players, rng);
    case "runner3d": return runner3dInit(players[0], rng);
    default: throw new Error(`Jeu arcade inconnu: ${kind}`);
  }
}

export function arcadeInput(state: ArcadeState, playerId: PlayerId, input: ArcadeInput, dt: number): void {
  switch (state.kind) {
    case "pong": return pongInput(state, playerId, input);
    case "snake": return snakeInput(state, playerId, input);
    case "bomber": return bomberInput(state, playerId, input, dt);
    case "runner3d": return runner3dInput(state, playerId, input);
  }
}

export function arcadeStep(state: ArcadeState, dt: number, rng: Rng, now = Date.now()): void {
  switch (state.kind) {
    case "pong": return pongStep(state, dt, rng);
    case "snake": return snakeStep(state, rng);
    case "bomber": return bomberStep(state, dt, rng, now);
    case "runner3d": return runner3dStep(state, dt, rng);
  }
}

export function arcadeOver(state: ArcadeState): boolean {
  switch (state.kind) {
    case "pong": return pongOver(state);
    case "snake": return snakeOver(state);
    case "bomber": return bomberOver(state);
    case "runner3d": return runner3dOver(state);
  }
}

export function arcadeWinner(state: ArcadeState): PlayerId[] {
  switch (state.kind) {
    case "pong": return pongWinner(state);
    case "snake": return snakeWinner(state);
    case "bomber": return bomberWinner(state);
    case "runner3d": return runner3dWinner(state);
  }
}

export function arcadeBotInput(state: ArcadeState, botId: PlayerId, rng: Rng, difficulty = 5): ArcadeInput {
  switch (state.kind) {
    case "pong": return pongBotInput(state, botId, difficulty, rng);
    case "snake": return snakeBotInput(state, botId, rng, difficulty);
    case "bomber": return bomberBotInput(state, botId, rng, difficulty);
    case "runner3d": return runner3dBotInput(state, botId, rng, difficulty);
  }
}
