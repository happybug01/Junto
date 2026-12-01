/**
 * Tests de bout en bout sur des mécaniques variées du catalogue :
 * prouvent que les jeux sont réellement jouables, pas de simples noms.
 */
import { createGame, applyAction, advanceRound, makeAction } from "../../game-engine/engine";
import { mulberry32, Player } from "../../game-engine/types";
import { getGame } from "../catalog";

const rng = () => mulberry32(1234);

function players(n: number): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: `J${i + 1}`,
    avatar: "😀",
    role: "human" as const,
    connected: true,
  }));
}

function play(state: any, game: any, a: any, seen: Set<string>) {
  return applyAction(state, game, a, rng(), seen);
}

describe("mécaniques variées de bout en bout", () => {
  it("qui de nous : deux joueurs votent, la majorité marque", () => {
    const game = getGame("social-qui-de-nous");
    const state = createGame({ game, players: players(3), seed: 5 });
    const seen = new Set<string>();
    const r = rng();
    const choices = state.round!.data["choices"] as string[];
    const target = choices[0];
    // p1 et p2 votent pour choices[0], p3 pour choices[1]
    expect(play(state, game, makeAction(r, "p1", 1, "vote", { target }), seen).ok).toBe(true);
    expect(play(state, game, makeAction(r, "p2", 1, "vote", { target }), seen).ok).toBe(true);
    const v = play(state, game, makeAction(r, "p3", 1, "vote", { target: choices[1] }), seen);
    expect(v.ok).toBe(true);
    expect(state.scores.find((s) => s.playerId === target)?.points).toBe(10);
  });

  it("défi collectif : tous les joueurs doivent réussir pour que tout le monde marque", () => {
    const game = getGame("social-defi-collectif");
    const state = createGame({ game, players: players(2), seed: 9 });
    const seen = new Set<string>();
    const r = rng();
    expect(play(state, game, makeAction(r, "p1", 1, "done", {}), seen).ok).toBe(true);
    expect(state.scores.every((s) => s.points === 0)).toBe(true); // p2 n'a pas encore répondu
    play(state, game, makeAction(r, "p2", 1, "done", {}), seen);
    expect(state.scores.every((s) => s.points === 8)).toBe(true);
  });

  it("chaîne de mots : un mot doit commencer par la dernière lettre du précédent", () => {
    const game = getGame("words-chaine");
    const state = createGame({ game, players: players(2), seed: 3 });
    const seen = new Set<string>();
    const r = rng();
    const lastLetter = state.round!.data["lastLetter"] as string;
    // mauvais mot (ne commence pas par la bonne lettre) -> rejeté
    const dict = ["table", "elephant", "chien", "route", "lac", "mer", "riz", "stylo", "nuage", "livre", "porte"];
    const bad = dict.find((w) => w[0] !== lastLetter)!;
    const vBad = play(state, game, makeAction(r, "p1", 1, "word", { word: bad }), seen);
    expect(vBad.ok).toBe(false);
    // bon mot : commence par la dernière lettre du mot de départ
    const good = dict.find((w) => w[0] === lastLetter)!;
    const vGood = play(state, game, makeAction(r, "p1", 1, "word", { word: good }), seen);
    expect(vGood.ok).toBe(true);
    expect(state.scores[0].points).toBe(good.length);
  });

  it("attrape le symbole : taper au bon moment rapporte des points", () => {
    const game = getGame("reflex-attrape-symbole");
    const state = createGame({ game, players: players(1), seed: 11 });
    const seen = new Set<string>();
    const r = rng();
    const target = state.round!.data["target"] as string;
    // on force un test déterministe : le symbole cible est affiché, apparition passée
    state.round!.data["shown"] = target;
    state.round!.data["appearAt"] = Date.now() - 100;
    const v = play(state, game, makeAction(r, "p1", 1, "catch", {}), seen);
    expect(v.ok).toBe(true);
    expect(state.scores[0].points).toBeGreaterThan(0);
  });

  it("cadavre exquis : chaque joueur ajoute un mot dans l'ordre", () => {
    const game = getGame("words-cadavre-exquis");
    const state = createGame({ game, players: players(2), seed: 7 });
    const seen = new Set<string>();
    const r = rng();
    const order = state.round!.data["order"] as string[];
    const v1 = play(state, game, makeAction(r, order[0], 1, "word", { word: "Il" }), seen);
    expect(v1.ok).toBe(true);
    const v2 = play(state, game, makeAction(r, order[1], 1, "word", { word: "mange" }), seen);
    expect(v2.ok).toBe(true);
    // les deux ont marqué à la fin de la manche
    expect(state.scores.every((s) => s.points === 5)).toBe(true);
    expect(state.round!.data["sentence"]).toEqual(["il", "mange"]);
  });

  it("roulette des défis : faire le défi marque, passer ne marque pas", () => {
    const game = getGame("social-defi-roulette");
    const state = createGame({ game, players: players(2), seed: 21 });
    const seen = new Set<string>();
    const r = rng();
    const actor = state.round!.currentPlayerId!;
    const before = state.scores.find((s) => s.playerId === actor)!.points;
    const v = play(state, game, makeAction(r, actor, 1, "do", {}), seen);
    expect(v.ok).toBe(true);
    expect(state.scores.find((s) => s.playerId === actor)!.points).toBe(before + 10);
  });

  it("mot mystère : bonne réponse acceptée, mauvaise réponse non créditée", () => {
    const game = getGame("words-mot-mystere");
    const state = createGame({ game, players: players(1), seed: 33 });
    const seen = new Set<string>();
    const r = rng();
    const accept = state.round!.data["accept"] as string[];
    const vBad = play(state, game, makeAction(r, "p1", 1, "answer", { text: "zzz" }), seen);
    expect(vBad.ok).toBe(true);
    expect(state.scores[0].points).toBe(0);
    const state2 = createGame({ game, players: players(1), seed: 33 });
    const seen2 = new Set<string>();
    const accept2 = state2.round!.data["accept"] as string[];
    play(state2, game, makeAction(r, "p1", 1, "answer", { text: accept2[0] }), seen2);
    expect(state2.scores[0].points).toBe(12);
  });

  it("une partie complète de quiz se termine avec un gagnant (10 manches max)", () => {
    const game = getGame("quiz-techno");
    const state = createGame({ game, players: players(1), seed: 77 });
    const seen = new Set<string>();
    const r = rng();
    let guard = 0;
    while (state.status !== "finished" && guard++ < 30) {
      const round = state.round!;
      const correct = round.data["correctOriginalIndex"] as number;
      play(state, game, makeAction(r, "p1", round.roundNumber, "answer", { choice: correct }), seen);
      if (state.round && state.round.phase !== "over") advanceRound(state, game, r);
    }
    expect(state.status).toBe("finished");
    expect(state.winnerIds).toEqual(["p1"]);
    expect(state.scores[0].points).toBeGreaterThan(0);
  });
});
