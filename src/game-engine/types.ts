/**
 * Types centraux du moteur de jeu Junto.
 * Le moteur est volontairement indépendant de l'UI : aucune import React ici.
 */

export type PlayerId = string;

/** Rôle d'un participant dans une partie. */
export type SeatRole = "human" | "bot";

export interface Player {
  id: PlayerId;
  name: string;
  avatar: string; // emoji ou identifiant d'icône locale
  role: SeatRole;
  /** Jeton de siège pour la reprise après déconnexion (transports radio/Internet). */
  seatToken?: string;
  connected: boolean;
  /** Difficulté effective du bot (1-10), 0 pour un humain. */
  botDifficulty?: number;
}

/** Catégories du catalogue (répartition visée : 7+12+11+10+7+3 = 50). */
export type GameCategory =
  | "social"
  | "quiz"
  | "logic"
  | "words"
  | "memory"
  | "reflex"
  | "arcade";

export type GameInputType =
  | "choice" // choix multiple (QCM)
  | "text" // réponse écrite
  | "association" // associer des paires
  | "order" // remettre dans l'ordre
  | "observe" // observation de motif
  | "sequence" // séquence à mémoriser puis restituer
  | "timed" // décision sous contrainte de temps
  | "turn"; // action de tour libre (dé, carte...)

/** Une action envoyée par un joueur pendant une manche. */
export interface GameAction {
  /** Identifiant idempotent (UUID) : un même id ne doit jamais être appliqué deux fois. */
  id: string;
  playerId: PlayerId;
  type: string;
  payload: Record<string, unknown>;
  /** Numéro de manche attendu ; un message obsolète est rejeté. */
  round: number;
  /** Horodatage client (ms) — utilisé pour la détection d'obsolescence. */
  ts: number;
}

export type ActionVerdict =
  | { ok: true; effects: GameEvent[] }
  | { ok: false; reason: ActionRejectReason };

export type ActionRejectReason =
  | "unknown_game"
  | "not_in_game"
  | "not_your_turn"
  | "stale_round"
  | "duplicate_action"
  | "invalid_payload"
  | "round_over"
  | "game_over";

export interface GameEvent {
  type: string;
  payload: Record<string, unknown>;
}

/** État d'une manche en cours, sérialisable (snapshot). */
export interface RoundState {
  roundNumber: number;
  phase: string;
  /** Id du joueur dont c'est le tour, si pertinent. */
  currentPlayerId?: PlayerId;
  data: Record<string, unknown>;
  startedAt: number;
  endsAt?: number; // pour les phases chronométrées
}

export interface ScoreEntry {
  playerId: PlayerId;
  points: number;
}

export type GameStatus = "lobby" | "playing" | "round_end" | "finished";

export interface GameState {
  gameId: string;
  status: GameStatus;
  players: Player[];
  scores: ScoreEntry[];
  round: RoundState | null;
  /** Historique des manches terminées (borné). */
  history: RoundState[];
  winnerIds: PlayerId[];
  createdAt: number;
  updatedAt: number;
}

/**
 * Définition déclarative d'un jeu. Les règles vivent dans des fonctions pures :
 * elles reçoivent l'état et une action, et renvoient un verdict + des événements.
 * Aucun accès réseau, aucun accès UI.
 */
export interface GameDefinition {
  id: string;
  name: string;
  category: GameCategory;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  inputType: GameInputType;
  /** Nombre de manches par défaut d'une partie. */
  defaultRounds: number;
  /** Durée indicative d'une manche en secondes (0 = sans limite). */
  roundDurationSec: number;
  /** Crée l'état initial d'une manche. */
  createRound(state: GameState, roundNumber: number, rng: Rng): RoundState;
  /** Valide et applique une action. Renvoie un verdict. */
  applyAction(state: GameState, action: GameAction, rng: Rng): ActionVerdict;
  /** Applique les effets d'un événement (score, fin de manche...). Mutuel sur `state`. */
  applyEvent(state: GameState, event: GameEvent, rng: Rng): void;
  /** IA du bot : produit une action légale pour le joueur bot donné. */
  botPlay(state: GameState, bot: Player, rng: Rng): GameAction | null;
  /** Le bot peut décider de passer son tour (certains jeux sociaux). */
  botMaySkip(state: GameState, bot: Player, rng: Rng): boolean;
}

/** Générateur aléatoire injectable pour des tests déterministes. */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function uuidFromRng(rng: Rng): string {
  const hex = (n: number) => {
    let s = "";
    for (let i = 0; i < n; i++) s += Math.floor(rng() * 16).toString(16);
    return s;
  };
  return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
}
