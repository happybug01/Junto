/**
 * Session de partie locale (Solo / hors ligne) : fait tourner le moteur
 * avec des bots dont le comportement dépend de la difficulté 1-10.
 */
import {
  GameAction,
  GameState,
  Player,
  mulberry32,
} from "../game-engine/types";
import {
  advanceRound,
  applyAction,
  botTurn,
  createGame,
  makeAction,
  replaceWithBot,
} from "../game-engine/engine";
import { GameDefinition } from "../game-engine/types";
import { GameSessionLike } from "./types";

export interface SoloOptions {
  game: GameDefinition;
  self: Player;
  botCount: number;
  difficulty: number; // 1..10
}

export class SoloSession implements GameSessionLike {
  state: GameState;
  private game: GameDefinition;
  private rng = mulberry32((Math.random() * 2147483647) | 0);
  private seen = new Set<string>();
  private listeners = new Set<() => void>();
  private botTimer?: ReturnType<typeof setTimeout>;

  constructor(opts: SoloOptions) {
    const bots: Player[] = Array.from({ length: opts.botCount }, (_, i) => ({
      id: `bot-${i + 1}`,
      name: `Bot ${i + 1}`,
      avatar: ["🤖", "👾", "🎃", "🐲"][i % 4],
      role: "bot",
      connected: true,
      botDifficulty: opts.difficulty,
    }));
    this.game = opts.game;
    this.state = createGame({
      game: opts.game,
      players: [opts.self, ...bots],
      seed: (Math.random() * 2147483647) | 0,
    });
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** Action du joueur humain. */
  act(type: string, payload: Record<string, unknown>): void {
    const a = makeAction(this.rng, this.state.players[0].id, this.state.round?.roundNumber ?? 1, type, payload);
    const v = applyAction(this.state, this.game, a, this.rng, this.seen);
    if (v.ok) {
      this.afterAction();
    }
    this.emit();
  }

  private afterAction(): void {
    const round = this.state.round;
    if (round && round.phase !== "over" && this.state.status === "playing") {
      // laisse les bots jouer avec un délai lisible (>= 6s entre actions de bot)
      this.scheduleBots();
    } else if (this.state.status === "playing" && round) {
      advanceRound(this.state, this.game, this.rng);
      this.emit();
      this.scheduleBots();
    }
  }

  private scheduleBots(): void {
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = setTimeout(() => this.botStep(), 1200);
  }

  /** Fait jouer un bot, puis programme le suivant si besoin. */
  private botStep(): void {
    if (this.state.status !== "playing") return;
    const a = botTurn(this.state, this.game, this.rng);
    if (a) {
      applyAction(this.state, this.game, a, this.rng, this.seen);
    }
    const round = this.state.round;
    if (round && round.phase === "over" && this.state.status === "playing") {
      advanceRound(this.state, this.game, this.rng);
    }
    this.emit();
    if (this.state.status === "playing") {
      this.botTimer = setTimeout(() => this.botStep(), 6000);
    }
  }

  /** Force l'avancement de manche (bouton « manche suivante »). */
  nextRound(): void {
    if (this.state.round && this.state.status === "playing") {
      advanceRound(this.state, this.game, this.rng);
      this.emit();
      this.scheduleBots();
    }
  }

  /** Remplace un bot par... rien : en solo, marque juste la manche terminée si bloquée. */
  skip(): void {
    if (this.state.round) {
      this.state.round.phase = "over";
      this.nextRound();
    }
  }

  dispose(): void {
    if (this.botTimer) clearTimeout(this.botTimer);
  }
}
