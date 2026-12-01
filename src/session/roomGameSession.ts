/**
 * Session de partie multijoueur dans un salon : applique localement le moteur
 * de jeu et émet les actions vers le transport. L'hôte (ou le serveur Internet)
 * fait autorité ; les snapshots reçus remplacent l'état local canonique.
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
  createGame,
  makeAction,
  restoreSnapshot,
  snapshot,
} from "../game-engine/engine";
import { GameDefinition } from "../game-engine/types";
import { GameSessionLike } from "./types";
import type { OnlineSession } from "./onlineSession";

export class RoomGameSession implements GameSessionLike {
  state: GameState;
  private game: GameDefinition;
  private rng = mulberry32((Math.random() * 2147483647) | 0);
  private seen = new Set<string>();
  private listeners = new Set<() => void>();

  constructor(
    game: GameDefinition,
    players: Player[],
    private selfId: string,
    private send: (type: "action" | "snapshot", payload: Record<string, unknown>) => void
  ) {
    this.game = game;
    this.state = createGame({ game, players, seed: (Math.random() * 2147483647) | 0 });
  }

  static fromSnapshot(game: GameDefinition, json: string, selfId: string, send: RoomGameSession["send"]): RoomGameSession {
    const s = new RoomGameSession(game, [], selfId, send);
    s.state = restoreSnapshot(json);
    return s;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** Action du joueur local : appliquée localement ET envoyée au salon. */
  act(type: string, payload: Record<string, unknown>): void {
    const round = this.state.round?.roundNumber ?? 1;
    const a = makeAction(this.rng, this.selfId, round, type, payload);
    const v = applyAction(this.state, this.game, a, this.rng, this.seen);
    if (v.ok) {
      this.send("action", { action: a });
      if (this.state.round && this.state.round.phase !== "over" && this.state.status === "playing") {
        // manche terminée anticipée -> on pousse le snapshot
      }
      if (this.state.status === "finished" || (this.state.round && this.state.round.phase === "over")) {
        this.send("snapshot", { state: snapshot(this.state) });
      }
    }
    this.emit();
  }

  /** Action reçue d'un autre joueur : appliquée localement (idempotente). */
  applyRemoteAction(a: GameAction): void {
    applyAction(this.state, this.game, a, this.rng, this.seen);
    this.emit();
  }

  /** Snapshot canonique reçu (hôte/serveur) : remplace l'état local. */
  applySnapshot(json: string): void {
    this.state = restoreSnapshot(json);
    this.emit();
  }

  nextRound(): void {
    if (this.state.round && this.state.status === "playing") {
      advanceRound(this.state, this.game, this.rng);
      this.send("snapshot", { state: snapshot(this.state) });
      this.emit();
    }
  }

  dispose(): void {
    this.listeners.clear();
  }
}

export type { OnlineSession };
