import { mulberry32 } from "../../../game-engine/types";
import { paramsFor } from "../logic2";
import {
  racer3dInit, racer3dStep, racer3dInput, racer3dOver, racer3dBotInput,
  simon2dInit, simon2dInput, simon2dStep, simon2dOver, simon2dBotInput,
  minesInit, minesInput, minesOver, minesBotInput,
} from "../logic3";
import { ARCADE_VARIANTS3, tickVariant3 } from "../variants3";
import { createGame } from "../../../game-engine/engine";

const rng = () => mulberry32(99);
const p = paramsFor(5, 7, 0);

describe("racer3d", () => {
  it("changer de voie fonctionne et est borné", () => {
    const s = racer3dInit(p, rng());
    racer3dInput(s, { dir: "left" });
    expect(s.lane).toBe(-1);
    racer3dInput(s, { dir: "left" });
    expect(s.lane).toBe(-1);
    racer3dInput(s, { dir: "right" }); racer3dInput(s, { dir: "right" });
    expect(s.lane).toBe(1);
  });
  it("une voiture sur ma voie = crash", () => {
    const s = racer3dInit(p, rng());
    s.cars = [{ lane: 0, z: s.z + 5, speed: 0 }];
    racer3dStep(s, 0.1, rng());
    expect(racer3dOver(s)).toBe(true);
  });
  it("dépasser une voiture rapporte 10 points", () => {
    const s = racer3dInit(p, rng());
    s.cars = [{ lane: 1, z: s.z + 30, speed: 200 }];
    for (let i = 0; i < 60 && !racer3dOver(s); i++) racer3dStep(s, 0.05, rng());
    expect(s.score).toBeGreaterThanOrEqual(10);
  });
  it("bot esquive", () => {
    const s = racer3dInit(p, rng());
    s.cars = [{ lane: 0, z: s.z + 60, speed: 0 }];
    expect(["left", "right"]).toContain(racer3dBotInput(s, rng()).dir);
  });
});

describe("simon2d", () => {
  it("bonne séquence fait grandir et passer en show", () => {
    const s = simon2dInit(p, rng());
    s.phase = "input";
    simon2dInput(s, { cell: s.sequence[0] }, Date.now());
    expect(s.sequence.length).toBe(2);
    expect(s.phase).toBe("show");
    expect(s.score).toBe(1);
  });
  it("mauvaise réponse termine la partie", () => {
    const s = simon2dInit(p, rng());
    s.phase = "input";
    const wrong = (s.sequence[0] + 1) % 4;
    simon2dInput(s, { cell: wrong }, Date.now());
    expect(simon2dOver(s)).toBe(true);
  });
  it("bot rejoue la bonne case", () => {
    const s = simon2dInit(p, rng());
    s.phase = "input";
    expect(simon2dBotInput(s, Date.now()).cell).toBe(s.sequence[0]);
  });
});

describe("mines (démineur)", () => {
  it("toucher une mine = perdu", () => {
    const s = minesInit(p, rng());
    let mineCell = -1;
    for (let y = 0; y < s.rows && mineCell < 0; y++)
      for (let x = 0; x < s.cols; x++) if (s.grid[y][x] === -1) { mineCell = y * s.cols + x; break; }
    minesInput(s, { cell: mineCell });
    expect(minesOver(s)).toBe(true);
    expect(s.won).toBe(false);
  });
  it("révéler toutes les cases sûres = gagné", () => {
    const s = minesInit(p, rng());
    for (let y = 0; y < s.rows; y++)
      for (let x = 0; x < s.cols; x++)
        if (s.grid[y][x] !== -1) minesInput(s, { cell: y * s.cols + x });
    expect(minesOver(s)).toBe(true);
    expect(s.won).toBe(true);
  });
  it("bot joue une case", () => {
    const s = minesInit(p, rng());
    expect(minesBotInput(s, rng()).cell).toBeGreaterThanOrEqual(0);
  });
});

describe("30 variantes archétypes 3", () => {
  it("ARCADE_VARIANTS3 = 30 jeux ids uniques", () => {
    expect(ARCADE_VARIANTS3.length).toBe(30);
    expect(new Set(ARCADE_VARIANTS3.map((g) => g.id)).size).toBe(30);
  });
  it("une variante racer3d démarre et tick", () => {
    const g = ARCADE_VARIANTS3.find((v) => v.id === "arcade3-racer3d-d3")!;
    const state = createGame({ game: g, players: [{ id: "p1", name: "J", avatar: "😀", role: "human", connected: true }], seed: 3 });
    const r = tickVariant3(state, rng(), 0.016, Date.now());
    expect(r.over).toBe(false);
    expect(state.round?.data["arcade3"]).toBeTruthy();
  });
});
