import { BOT_LEVELS, blunderChance, botLevelName, clampDifficulty, pCorrect, reactWindow } from "../botLevels";
import { mulberry32 } from "../types";
import { makeQuizGame } from "../../games/kit";
import { pongBotInput, pongInit, snakeBotInput, snakeInit } from "../../games/arcade/logic";

describe("botLevels", () => {
  it("a 10 niveaux nommés du très faible au très fort", () => {
    expect(BOT_LEVELS).toHaveLength(10);
    expect(botLevelName(1)).toBe("Nul");
    expect(botLevelName(10)).toBe("Imbattable");
    expect(botLevelName(undefined)).toBe("Moyen");
  });

  it("clampDifficulty borne entre 1 et 10", () => {
    expect(clampDifficulty(0)).toBe(1);
    expect(clampDifficulty(99)).toBe(10);
    expect(clampDifficulty(NaN)).toBe(5);
    expect(clampDifficulty(7)).toBe(7);
  });

  it("pCorrect est croissante et va de très faible à très fort", () => {
    let prev = -1;
    for (let d = 1; d <= 10; d++) {
      const p = pCorrect(d);
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    expect(pCorrect(1)).toBeLessThan(0.1); // bot nul : presque jamais juste
    expect(pCorrect(5)).toBeGreaterThan(0.2);
    expect(pCorrect(5)).toBeLessThan(0.6);
    expect(pCorrect(10)).toBeGreaterThan(0.9); // bot imbattable : presque toujours juste
  });

  it("blunderChance décroît de 0.9 (nul) à 0 (imbattable)", () => {
    expect(blunderChance(1)).toBeCloseTo(0.9);
    expect(blunderChance(10)).toBe(0);
    expect(reactWindow(10)).toBeGreaterThan(reactWindow(1));
  });
});

describe("bots quiz : difficulté extrême", () => {
  const game = makeQuizGame({
    id: "t", name: "t", category: "logic" as never, description: "",
    questions: [{ q: "1+1 ?", choices: ["1", "2", "3"], answer: 1 }],
  });

  function correctRate(diff: number, n = 400): number {
    const rng = mulberry32(42);
    let ok = 0;
    for (let i = 0; i < n; i++) {
      const state: any = {
        players: [{ id: "b", name: "b", role: "bot", botDifficulty: diff }],
        scores: [{ playerId: "b", points: 0 }],
        round: game.createRound({ history: [] } as any, 1, rng),
      };
      const action = game.botPlay(state, state.players[0], rng);
      if (action && (action.payload as any).choice === (state.round.data["correctOriginalIndex"] as number)) ok++;
    }
    return ok / n;
  }

  it("niveau 1 rate presque tout, niveau 10 réussit presque tout", () => {
    expect(correctRate(1)).toBeLessThan(0.2);
    expect(correctRate(10)).toBeGreaterThan(0.9);
    expect(correctRate(5)).toBeGreaterThan(correctRate(2));
    expect(correctRate(8)).toBeGreaterThan(correctRate(5));
  });
});

describe("bots arcade : la difficulté change le niveau de jeu", () => {
  it("pong : niveau 10 suit la balle, niveau 1 fait beaucoup de bêtises", () => {
    const rng = mulberry32(7);
    const s = pongInit(["a", "b"], rng);
    // balle loin au-dessus de la raquette du bot "b" (paddle droit)
    s.ball.y = 30; s.ball.vy = -50; s.ball.vx = 300; s.ball.x = 400;
    let good10 = 0, good1 = 0;
    for (let i = 0; i < 200; i++) {
      s.ball.y = 30 + (i % 50);
      if (pongBotInput(s, "b", 10, rng).dir === "up") good10++;
      if (pongBotInput(s, "b", 1, rng).dir === "up") good1++;
    }
    expect(good10).toBe(200); // niveau 10 : toujours vers la balle
    expect(good1).toBeLessThan(good10 - 40); // niveau 1 : souvent à côté
  });

  it("snake : niveau 10 choisit une direction sûre, niveau 1 se plante souvent", () => {
    const D: Record<string, number[]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], none: [0, 0] };
    let safe10 = 0, unsafe1 = 0;
    for (let i = 0; i < 200; i++) {
      const s = snakeInit(["a", "b"], mulberry32(i + 1));
      // serpent "b" collé au mur du haut, qui avance vers la droite
      s.snakes["b"].body = [{ x: 5, y: 0 }, { x: 4, y: 0 }, { x: 3, y: 0 }];
      s.snakes["b"].dir = "right";
      const head = s.snakes["b"].body[0];
      const inp10 = snakeBotInput(s, "b", mulberry32(i + 1), 10).dir!;
      const inp1 = snakeBotInput(s, "b", mulberry32(i + 500), 1).dir!;
      const d10 = D[inp10], d1 = D[inp1];
      if (head.x + d10[0] >= 0 && head.x + d10[0] < s.cols && head.y + d10[1] >= 0 && head.y + d10[1] < s.rows) safe10++;
      if (head.x + d1[0] < 0 || head.x + d1[0] >= s.cols || head.y + d1[1] < 0 || head.y + d1[1] >= s.rows) unsafe1++;
    }
    expect(safe10).toBe(200); // niveau 10 : jamais dans le mur
    expect(unsafe1).toBeGreaterThan(20); // niveau 1 : fonce dans le mur régulièrement
  });
});
