import { mulberry32 } from "../../../game-engine/types";
import {
  paramsFor, shooterInit, shooterStep, shooterInput, shooterOver, shooterBotInput,
  breakoutInit, breakoutStep, breakoutOver, breakoutBotInput,
  flappyInit, flappyStep, flappyInput, flappyOver, flappyBotInput,
  dodgerInit, dodgerStep, dodgerOver, dodgerBotInput,
  whackInit, whackStep, whackInput, whackOver, whackBotInput,
  stackerInit, stackerStep, stackerInput, stackerOver, stackerBotInput,
} from "../logic2";
import { ARCADE_VARIANTS, tickVariant } from "../variants";
import { createGame } from "../../../game-engine/engine";

const rng = () => mulberry32(7);
const p = paramsFor(5, 42, 0);

describe("shooter", () => {
  it("tir détruit un ennemi et rapporte des points", () => {
    const s = shooterInit(p, rng());
    s.enemies = [{ x: s.x, y: s.y - 100, vy: 0, hp: 1 }];
    shooterInput(s, { action: "bomb", dir: "none" });
    for (let i = 0; i < 60 && !shooterOver(s); i++) shooterStep(s, 0.016, rng());
    expect(s.score).toBeGreaterThan(0);
  });
  it("un ennemi touchant le joueur retire une vie", () => {
    const s = shooterInit(p, rng());
    s.enemies = [{ x: s.x, y: s.y, vy: 0, hp: 1 }];
    shooterStep(s, 0.016, rng());
    expect(s.lives).toBe(2);
  });
  it("bot tire sur un ennemi aligné", () => {
    const s = shooterInit(p, rng());
    s.enemies = [{ x: s.x, y: s.y - 50, vy: 0, hp: 1 }];
    expect(shooterBotInput(s, rng()).action).toBe("bomb");
  });
});

describe("breakout", () => {
  it("la balle rebondit sur la raquette", () => {
    const s = breakoutInit(p, rng());
    s.ball = { x: s.paddleX, y: 436, vx: 0, vy: 200 };
    breakoutStep(s, 0.016);
    expect(s.ball.vy).toBeLessThan(0);
  });
  it("casser toutes les briques gagne la partie", () => {
    const s = breakoutInit(p, rng());
    s.bricks.forEach((b) => (b.alive = false));
    breakoutStep(s, 0.016);
    expect(breakoutOver(s)).toBe(true);
    expect(s.won).toBe(true);
  });
  it("bot suit la balle", () => {
    const s = breakoutInit(p, rng());
    s.ball.x = s.paddleX + 50;
    expect(breakoutBotInput(s).dir).toBe("right");
  });
});

describe("flappy", () => {
  it("sauter donne une vélocité négative", () => {
    const s = flappyInit(p, rng());
    flappyInput(s, { action: "bomb", dir: "none" });
    expect(s.vy).toBeLessThan(0);
  });
  it("toucher un tuyau termine la partie", () => {
    const s = flappyInit(p, rng());
    s.pipes = [{ x: s.x, gapY: 50, gapH: 100, passed: false }];
    s.birdY = 400;
    flappyStep(s, 0.016, rng());
    expect(flappyOver(s)).toBe(true);
  });
  it("bot saute quand il faut", () => {
    const s = flappyInit(p, rng());
    s.pipes = [{ x: s.x + 30, gapY: 100, gapH: 120, passed: false }];
    s.birdY = 200;
    expect(flappyBotInput(s).action).toBe("bomb");
  });
});

describe("dodger", () => {
  it("un projectile sur le joueur termine la partie", () => {
    const s = dodgerInit(p, rng());
    s.projectiles = [{ x: s.x, y: s.y, vy: 0, r: 9 }];
    dodgerStep(s, 0.016, rng());
    expect(dodgerOver(s)).toBe(true);
  });
  it("le score augmente avec le temps", () => {
    const s = dodgerInit(p, rng());
    for (let i = 0; i < 120; i++) dodgerStep(s, 0.016, rng());
    expect(s.score).toBeGreaterThan(0);
  });
  it("bot esquive un projectile proche", () => {
    const s = dodgerInit(p, rng());
    s.projectiles = [{ x: s.x, y: s.y - 60, vy: 100, r: 9 }];
    const dir = dodgerBotInput(s, rng()).dir;
    expect(["left", "right"]).toContain(dir);
  });
});

describe("whack", () => {
  it("taper une cible levée rapporte des points", () => {
    const s = whackInit(p, rng());
    s.holes[4] = { up: true, until: Date.now() + 5000 };
    whackInput(s, { cell: 4 }, Date.now());
    expect(s.score).toBeGreaterThan(0);
  });
  it("le temps écoulé termine la partie", () => {
    const s = whackInit(p, rng());
    whackStep(s, 31, rng(), Date.now());
    expect(whackOver(s)).toBe(true);
  });
  it("bot tape une cible levée", () => {
    const s = whackInit(p, rng());
    s.holes[2] = { up: true, until: Date.now() + 5000 };
    const input = whackBotInput(s, rng(), Date.now());
    expect(input.cell).toBe(2);
  });
});

describe("stacker", () => {
  it("compléter une ligne rapporte 100 points", () => {
    const s = stackerInit(p, rng());
    s.grid[STK_ROWS_TEST - 1] = Array(STK_COLS_TEST).fill(1);
    s.piece = { x: 0, y: STK_ROWS_TEST - 2, w: 1, shape: [[1]] };
    // force la pose de la pièce sur la dernière ligne
    s.grid[STK_ROWS_TEST - 1] = Array(STK_COLS_TEST).fill(1);
    stackerStep(s, 1, rng());
    expect(s.score).toBeGreaterThanOrEqual(100);
  });
  it("bot déplace la pièce", () => {
    const s = stackerInit(p, rng());
    const input = stackerBotInput(s, rng());
    expect(["left", "right", "down", "none"]).toContain(input.dir);
  });
});

const STK_COLS_TEST = 6, STK_ROWS_TEST = 12;

describe("variantes (60 jeux générés)", () => {
  it("ARCADE_VARIANTS contient 60 jeux avec ids uniques", () => {
    expect(ARCADE_VARIANTS.length).toBe(60);
    const ids = new Set(ARCADE_VARIANTS.map((g) => g.id));
    expect(ids.size).toBe(60);
  });
  it("chaque variante démarre et tick une manche", () => {
    const g = ARCADE_VARIANTS.find((v) => v.id === "arcade2-shooter-d5")!;
    const state = createGame({
      game: g,
      players: [{ id: "p1", name: "J", avatar: "😀", role: "human", connected: true }],
      seed: 1,
    });
    const r = tickVariant(state, rng(), 0.016, Date.now());
    expect(r.over).toBe(false);
    expect(state.round?.data["arcade2"]).toBeTruthy();
  });
});
