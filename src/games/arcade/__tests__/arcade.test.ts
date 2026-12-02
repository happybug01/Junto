import { mulberry32 } from "../../../game-engine/types";
import {
  pongInit, pongStep, pongInput, pongOver, pongWinner, pongBotInput,
  snakeInit, snakeStep, snakeOver, snakeBotInput,
  bomberInit, bomberStep, bomberInput, bomberOver,
  runner3dInit, runner3dStep, runner3dInput, runner3dOver, runner3dBotInput,
} from "../logic";

const rng = () => mulberry32(42);

describe("Pong", () => {
  it("la balle rebondit sur les murs et un point est marqué si elle sort", () => {
    const s = pongInit(["a", "b"], rng());
    s.ball.vx = -500; s.ball.vy = 0; s.ball.x = 5;
    for (let i = 0; i < 30 && !pongOver(s); i++) pongStep(s, 0.016, rng());
    expect(s.scores["b"]).toBe(1);
  });

  it("la raquette rebondit la balle", () => {
    const s = pongInit(["a", "b"], rng());
    s.ball = { x: 40, y: 250, vx: -300, vy: 0, r: 9 };
    s.paddles["a"].y = 205; // raquette centrée sur la balle (x=20, w=14)
    pongStep(s, 0.016, rng());
    expect(s.ball.vx).toBeGreaterThan(0);
  });

  it("atteint la victoire à 5 points et désigne le gagnant", () => {
    const s = pongInit(["a", "b"], rng());
    s.scores["a"] = 4;
    s.ball = { x: s.w + 30, y: 250, vx: 300, vy: 0, r: 9 };
    pongStep(s, 0.016, rng());
    expect(s.scores["a"]).toBe(5);
    expect(pongOver(s)).toBe(true);
    expect(pongWinner(s)).toEqual(["a"]);
  });

  it("le bot suit la balle", () => {
    const s = pongInit(["a", "b"], rng());
    s.ball.y = 10;
    const input = pongBotInput(s, "a", 10, rng());
    expect(input.dir).toBe("up");
  });
});

describe("Snake Race", () => {
  it("manger fait grandir le serpent", () => {
    const s = snakeInit(["a", "b"], rng());
    s.food = [{ x: s.snakes["a"].body[0].x + 1, y: s.snakes["a"].body[0].y }];
    const len = s.snakes["a"].body.length;
    snakeStep(s, rng());
    expect(s.snakes["a"].body.length).toBeGreaterThan(len);
  });

  it("toucher un mur tue le serpent et l'autre gagne", () => {
    const s = snakeInit(["a", "b"], rng());
    s.snakes["a"].body = [{ x: 0, y: 0 }];
    s.snakes["a"].dir = "left";
    snakeStep(s, rng());
    expect(s.snakes["a"].alive).toBe(false);
    expect(snakeOver(s)).toBe(true);
  });

  it("le bot choisit une direction sûre", () => {
    const s = snakeInit(["a", "b"], rng());
    const input = snakeBotInput(s, "a", rng(), 10);
    expect(["up", "down", "left", "right"]).toContain(input.dir);
  });
});

describe("Bomber Arena", () => {
  it("une bombe explose après son timer et casse les blocs", () => {
    const s = bomberInit(["a"], rng());
    s.grid[1][2] = 2;
    bomberInput(s, "a", { action: "bomb", dir: "none" }, 0.016);
    expect(s.bombs.length).toBe(1);
    bomberStep(s, 3, rng(), 1000); // fait tout exploser
    expect(s.bombs.length).toBe(0);
    expect(s.grid[1][2]).toBe(0);
    expect(s.explosions.length).toBeGreaterThan(0);
  });

  it("un joueur touché par l'explosion meurt et la partie se termine", () => {
    const s = bomberInit(["a", "b"], rng());
    s.players["a"].x = 1; s.players["a"].y = 1;
    s.players["b"].x = 3; s.players["b"].y = 1;
    s.bombs.push({ x: 2, y: 1, owner: "b", timer: 1 });
    s.players["b"].range = 3;
    bomberStep(s, 0.01, rng(), 1000);
    expect(s.players["a"].alive).toBe(false);
    expect(bomberOver(s)).toBe(true);
  });
});

describe("Runner 3D", () => {
  it("esquiver à gauche change de voie", () => {
    const s = runner3dInit("a", rng());
    runner3dInput(s, "a", { dir: "left" });
    expect(s.lane).toBe(-1);
    runner3dInput(s, "a", { dir: "left" });
    expect(s.lane).toBe(-1); // bloqué à -1
    runner3dInput(s, "a", { dir: "right" });
    runner3dInput(s, "a", { dir: "right" });
    expect(s.lane).toBe(1);
  });

  it("un obstacle sur ma voie me tue, ailleurs non", () => {
    const s = runner3dInit("a", rng());
    s.obstacles = [{ lane: 0, z: s.z + 5 }];
    runner3dStep(s, 0.1, rng());
    expect(runner3dOver(s)).toBe(true);

    const s2 = runner3dInit("a", rng());
    s2.lane = -1;
    s2.obstacles = [{ lane: 0, z: s2.z + 5 }];
    runner3dStep(s2, 0.1, rng());
    expect(runner3dOver(s2)).toBe(false);
    expect(s2.score).toBeGreaterThan(0);
  });

  it("le bot esquive un obstacle", () => {
    const s = runner3dInit("a", rng());
    s.lane = 0;
    s.obstacles = [{ lane: 0, z: s.z + 50 }];
    const input = runner3dBotInput(s, "a", rng(), 10);
    expect(["left", "right"]).toContain(input.dir);
  });
});
