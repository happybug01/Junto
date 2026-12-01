/**
 * Moteur de jeu Nexus Multi : orchestre les parties, applique les actions
 * de façon idempotente, gère les tours, les scores, les bots de remplacement
 * et la reprise après déconnexion. Pur TypeScript, testable sans UI.
 */
import {
  ActionVerdict,
  GameAction,
  GameDefinition,
  GameEvent,
  GameState,
  Player,
  PlayerId,
  RoundState,
  Rng,
  ScoreEntry,
  mulberry32,
  uuidFromRng,
} from "./types";

export interface CreateGameOptions {
  game: GameDefinition;
  players: Player[];
  seed?: number;
  now?: number;
}

const MAX_HISTORY = 25;

export function createGame(opts: CreateGameOptions): GameState {
  const { game, players } = opts;
  if (players.length < game.minPlayers || players.length > game.maxPlayers) {
    throw new Error(
      `Nombre de joueurs invalide pour ${game.id}: ${players.length} (min ${game.minPlayers}, max ${game.maxPlayers})`
    );
  }
  const now = opts.now ?? Date.now();
  const state: GameState = {
    gameId: game.id,
    status: "playing",
    players: players.map((p) => ({ ...p, connected: p.connected ?? true })),
    scores: players.map((p) => ({ playerId: p.id, points: 0 })),
    round: null,
    history: [],
    winnerIds: [],
    createdAt: now,
    updatedAt: now,
  };
  const rng = mulberry32(opts.seed ?? (now % 2147483647));
  state.round = game.createRound(state, 1, rng);
  return state;
}

export function getPlayer(state: GameState, id: PlayerId): Player | undefined {
  return state.players.find((p) => p.id === id);
}

export function getScore(state: GameState, id: PlayerId): ScoreEntry {
  const s = state.scores.find((x) => x.playerId === id);
  if (!s) throw new Error(`Score introuvable pour ${id}`);
  return s;
}

export function addScore(state: GameState, id: PlayerId, delta: number): void {
  getScore(state, id).points += delta;
  state.updatedAt = Date.now();
}

/**
 * Applique une action sur l'état via la définition du jeu.
 * - Rejette les doublons (même id d'action déjà vu).
 * - Rejette les actions d'une manche obsolète.
 * - Applique les effets retournés via game.applyEvent.
 */
export function applyAction(
  state: GameState,
  game: GameDefinition,
  action: GameAction,
  rng: Rng,
  seenActionIds: Set<string>
): ActionVerdict {
  if (state.status === "finished") return { ok: false, reason: "game_over" };
  if (state.gameId !== game.id) return { ok: false, reason: "unknown_game" };
  if (seenActionIds.has(action.id)) return { ok: false, reason: "duplicate_action" };
  const round = state.round;
  if (!round) return { ok: false, reason: "not_in_game" };
  if (action.round !== round.roundNumber) return { ok: false, reason: "stale_round" };
  if (round.phase === "over") return { ok: false, reason: "round_over" };
  const player = getPlayer(state, action.playerId);
  if (!player) return { ok: false, reason: "not_in_game" };
  if (round.currentPlayerId && action.playerId !== round.currentPlayerId) {
    return { ok: false, reason: "not_your_turn" };
  }

  const verdict = game.applyAction(state, action, rng);
  if (!verdict.ok) return verdict;

  seenActionIds.add(action.id);
  for (const ev of verdict.effects) {
    game.applyEvent(state, ev, rng);
  }
  state.updatedAt = Date.now();
  return verdict;
}

/** Termine la manche courante et en démarre une nouvelle, ou termine la partie. */
export function advanceRound(state: GameState, game: GameDefinition, rng: Rng, now = Date.now()): void {
  if (!state.round) return;
  state.round.phase = "over";
  state.history.push(state.round);
  if (state.history.length > MAX_HISTORY) state.history.shift();

  const next = state.round.roundNumber + 1;
  const totalRounds = (state.round.data["totalRounds"] as number) ?? game.defaultRounds;
  if (next > totalRounds) {
    state.status = "finished";
    state.winnerIds = computeWinners(state);
    state.round = null;
  } else {
    state.status = "playing";
    state.round = game.createRound(state, next, rng);
  }
  state.updatedAt = now;
}

export function computeWinners(state: GameState): PlayerId[] {
  if (state.scores.length === 0) return [];
  const max = Math.max(...state.scores.map((s) => s.points));
  return state.scores.filter((s) => s.points === max).map((s) => s.playerId);
}

/**
 * Remplace un joueur déconnecté par un bot (uniquement en pleine manche).
 * Le joueur conserve son seatToken pour pouvoir reprendre sa place.
 */
export function replaceWithBot(
  state: GameState,
  playerId: PlayerId,
  difficulty: number,
  rng: Rng
): Player | null {
  const p = getPlayer(state, playerId);
  if (!p || p.role === "bot") return null;
  if (state.status !== "playing" || !state.round) return null;
  p.connected = false;
  p.role = "bot";
  p.botDifficulty = Math.max(1, Math.min(10, difficulty));
  if (!p.seatToken) p.seatToken = uuidFromRng(rng);
  state.updatedAt = Date.now();
  return p;
}

/**
 * Reprend la place d'un siège via le seatToken : repasse le siège en humain,
 * sans dupliquer ni annuler les actions déjà validées.
 */
export function rejoinSeat(state: GameState, playerId: PlayerId, seatToken: string): boolean {
  const p = getPlayer(state, playerId);
  if (!p) return false;
  if (p.seatToken !== seatToken) return false;
  p.role = "human";
  p.connected = true;
  state.updatedAt = Date.now();
  return true;
}

/** Produit l'action du bot pour la manche courante (si c'est à lui de jouer). */
export function botTurn(
  state: GameState,
  game: GameDefinition,
  rng: Rng,
  now = Date.now()
): GameAction | null {
  const round = state.round;
  if (!round || state.status !== "playing") return null;
  if (round.currentPlayerId) {
    const cur = getPlayer(state, round.currentPlayerId);
    if (!cur || cur.role !== "bot") return null;
    return game.botPlay(state, cur, rng);
  }
  // Jeu simultané : chaque bot connecté joue.
  const bots = state.players.filter((p) => p.role === "bot" && p.connected !== false);
  if (bots.length === 0) return null;
  return game.botPlay(state, bots[0], rng);
}

/** Sérialise l'état canonique (snapshot) pour la reprise d'un joueur. */
export function snapshot(state: GameState): string {
  return JSON.stringify(state);
}

export function restoreSnapshot(json: string): GameState {
  const s = JSON.parse(json) as GameState;
  if (!s.gameId || !Array.isArray(s.players) || !Array.isArray(s.scores)) {
    throw new Error("Snapshot invalide");
  }
  return s;
}

/** Utilitaire : liste des ids de joueurs connectés. */
export function connectedPlayerIds(state: GameState): PlayerId[] {
  return state.players.filter((p) => p.connected).map((p) => p.id);
}

/** Construit une action avec un id frais. */
export function makeAction(
  rng: Rng,
  playerId: PlayerId,
  round: number,
  type: string,
  payload: Record<string, unknown>,
  now = Date.now()
): GameAction {
  return { id: uuidFromRng(rng), playerId, type, payload, round, ts: now };
}

export function defaultRng(seed?: number): Rng {
  return mulberry32(seed ?? Math.floor(Math.random() * 2147483647));
}

export type { GameEvent, RoundState };
