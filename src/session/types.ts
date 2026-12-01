/** Contrat commun aux sessions de partie (solo locale ou salon). */
import type { GameState } from "../game-engine/types";

export interface GameSessionLike {
  state: GameState;
  act(type: string, payload: Record<string, unknown>): void;
  nextRound(): void;
  onChange(fn: () => void): () => void;
  dispose?(): void;
}
