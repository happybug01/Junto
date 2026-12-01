import { createGame, applyAction, advanceRound, replaceWithBot, rejoinSeat, botTurn, snapshot, restoreSnapshot, computeWinners, makeAction } from "../engine";
import { mulberry32, Player } from "../types";
import { getGame, validateCatalog, CATALOG } from "../../games/catalog";

const rng = () => mulberry32(42);

function makePlayers(n: number, role: "human" | "bot" = "human"): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Joueur ${i + 1}`,
    avatar: "😀",
    role,
    connected: true,
  }));
}

describe("catalogue", () => {
  it("contient exactement 114 jeux répartis correctement", () => {
    const v = validateCatalog();
    expect(v.count).toBe(114);
    expect(v.perCategory.arcade).toBe(64);
    expect(v.perCategory.social).toBe(7);
    expect(v.perCategory.quiz).toBe(12);
    expect(v.perCategory.logic).toBe(11);
    expect(v.perCategory.words).toBe(10);
    expect(v.perCategory.memory).toBe(7);
    expect(v.perCategory.reflex).toBe(3);
  });

  it("chaque jeu a un id unique et des bornes de joueurs valides", () => {
    for (const g of CATALOG) {
      expect(g.id).toMatch(/^[a-z0-9-]+$/);
      expect(g.maxPlayers).toBeGreaterThanOrEqual(g.minPlayers);
    }
  });
});

describe("moteur de jeu", () => {
  it("crée une partie de quiz et applique une bonne réponse", () => {
    const game = getGame("quiz-geo");
    const state = createGame({ game, players: makePlayers(2), seed: 7, now: 1000 });
    expect(state.status).toBe("playing");
    expect(state.round?.roundNumber).toBe(1);

    const seen = new Set<string>();
    const r = rng();
    const correct = state.round!.data["correctOriginalIndex"] as number;
    const a1 = makeAction(r, "p1", 1, "answer", { choice: correct }, 2000);
    const v = applyAction(state, game, a1, r, seen);
    expect(v.ok).toBe(true);
    expect(state.scores.find((s) => s.playerId === "p1")?.points).toBe(10);
  });

  it("rejette les doublons d'action (idempotence)", () => {
    const game = getGame("quiz-sciences");
    const state = createGame({ game, players: makePlayers(1), seed: 3 });
    const seen = new Set<string>();
    const r = rng();
    const a = makeAction(r, "p1", 1, "answer", { choice: 0 });
    const v1 = applyAction(state, game, a, r, seen);
    expect(v1.ok).toBe(true);
    const v2 = applyAction(state, game, a, r, seen);
    expect(v2.ok).toBe(false);
    if (!v2.ok) expect(v2.reason).toBe("duplicate_action");
  });

  it("rejette une action d'une manche obsolète", () => {
    const game = getGame("quiz-histoire");
    const state = createGame({ game, players: makePlayers(1), seed: 5 });
    const seen = new Set<string>();
    const r = rng();
    const stale = makeAction(r, "p1", 99, "answer", { choice: 0 });
    const v = applyAction(state, game, stale, r, seen);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reason).toBe("stale_round");
  });

  it("passe à la manche suivante puis termine la partie avec un gagnant", () => {
    const game = getGame("quiz-sport");
    // un quiz de 6 questions => defaultRounds = 6
    const state = createGame({ game, players: makePlayers(1), seed: 11 });
    const r = rng();
    const seen = new Set<string>();
    let guard = 0;
    while (state.status !== "finished" && guard++ < 50) {
      const round = state.round!;
      const correct = round.data["correctOriginalIndex"] as number;
      const a = makeAction(r, "p1", round.roundNumber, "answer", { choice: correct });
      applyAction(state, game, a, r, seen);
      if (state.round && state.round.phase !== "over") advanceRound(state, game, r);
    }
    expect(state.status).toBe("finished");
    expect(state.winnerIds).toContain("p1");
    expect(computeWinners(state)).toEqual(["p1"]);
  });

  it("remplace un joueur déconnecté par un bot puis permet la reprise par seatToken", () => {
    const game = getGame("quiz-cine");
    const state = createGame({ game, players: makePlayers(2), seed: 13 });
    const r = rng();
    const bot = replaceWithBot(state, "p2", 7, r);
    expect(bot?.role).toBe("bot");
    expect(bot?.botDifficulty).toBe(7);
    expect(bot?.seatToken).toBeTruthy();
    const ok = rejoinSeat(state, "p2", bot!.seatToken!);
    expect(ok).toBe(true);
    expect(state.players.find((p) => p.id === "p2")?.role).toBe("human");
    // un mauvais token ne marche pas
    const state2 = createGame({ game, players: makePlayers(2), seed: 13 });
    expect(rejoinSeat(state2, "p2", "mauvais-token")).toBe(false);
  });

  it("le bot joue une action légale via botTurn", () => {
    const game = getGame("quiz-musique");
    const players = makePlayers(1).map((p) => ({ ...p, role: "bot" as const, botDifficulty: 9 }));
    const state = createGame({ game, players, seed: 17 });
    const r = rng();
    // pas de currentPlayerId dans un quiz -> botTurn joue pour le bot
    const a = botTurn(state, game, r);
    expect(a).not.toBeNull();
    expect(a!.playerId).toBe("p1");
    const seen = new Set<string>();
    const v = applyAction(state, game, a!, r, seen);
    expect(v.ok).toBe(true);
  });

  it("sérialise et restaure un snapshot", () => {
    const game = getGame("quiz-animaux");
    const state = createGame({ game, players: makePlayers(3), seed: 19 });
    const json = snapshot(state);
    const restored = restoreSnapshot(json);
    expect(restored.gameId).toBe(state.gameId);
    expect(restored.players.length).toBe(3);
  });

  it("refuse un nombre de joueurs hors bornes", () => {
    const game = getGame("social-qui-de-nous"); // min 2
    expect(() => createGame({ game, players: makePlayers(1), seed: 1 })).toThrow();
  });

  it("fait jouer une partie complète de pendu résolue au mot entier", () => {
    const game = getGame("words-pendu");
    const state = createGame({ game, players: makePlayers(1), seed: 23 });
    const r = rng();
    const seen = new Set<string>();
    const word = state.round!.data["word"] as string;
    const a = makeAction(r, "p1", 1, "guess", { text: word });
    const v = applyAction(state, game, a, r, seen);
    expect(v.ok).toBe(true);
    expect(state.scores[0].points).toBe(15);
  });

  it("fait jouer une partie de simon résolue", () => {
    const game = getGame("memory-simon");
    const state = createGame({ game, players: makePlayers(1), seed: 29 });
    const r = rng();
    const seen = new Set<string>();
    const seq = state.round!.data["sequence"] as string[];
    // phase watch -> ready
    let a = makeAction(r, "p1", 1, "ready", {});
    expect(applyAction(state, game, a, r, seen).ok).toBe(true);
    for (const s of seq) {
      a = makeAction(r, "p1", 1, "input", { value: s });
      const v = applyAction(state, game, a, r, seen);
      expect(v.ok).toBe(true);
    }
    expect(state.scores[0].points).toBeGreaterThan(0);
  });
});
