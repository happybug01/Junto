/** Générateur de 60 jeux arcade 2D/3D paramétrés (6 archétypes × 10 difficultés). */
import {
  ActionVerdict,
  GameAction,
  GameDefinition,
  GameState,
  Player,
  RoundState,
  Rng,
  uuidFromRng,
} from "../../game-engine/types";
import { ArcadeInput } from "./logic";
import {
  GameParams,
  THEMES,
  botInput2,
  init2,
  input2,
  over2,
  paramsFor,
  score2,
  step2,
  ArcadeState2,
} from "./logic2";

const ARCHETYPES: {
  kind: string;
  baseName: string;
  desc: string;
  names: string[]; // 10 noms par archétype
  minP: number;
  maxP: number;
}[] = [
  {
    kind: "shooter",
    baseName: "Space Shooter",
    desc: "Vaisseau 2D, tirs, ennemis en vagues — détruis-les avant qu'ils ne te touchent (3 vies).",
    names: ["Shooter Débutant", "Pilotage Spatial", "Escadrille", "Nébuleuse", "Invasion", "Bataille Stellaire", "Laser Rush", "Empire à abattre", "Mode Survie", "Boss Final"],
    minP: 1,
    maxP: 1,
  },
  {
    kind: "breakout",
    baseName: "Casse-Briques",
    desc: "Raquette + balle : casse toutes les briques (certaines ont 2 PV). 3 vies.",
    names: ["Briques Faciles", "Mur de Briques", "Rebond Précis", "Double PV", "Grille Large", "Vitesse Folle", "Briques Mobiles", "Mur Infini", "Expert", "Légende"],
    minP: 1,
    maxP: 1,
  },
  {
    kind: "flappy",
    baseName: "Flappy",
    desc: "Oiseau 2D avec gravité : appuie pour sauter entre les tuyaux. Score = tuyaux passés.",
    names: ["Premier Vol", "Tuyaux Larges", "Vol Stationnaire", "Étroit", "Vent Contraire", "Nuit", "Rapide", "Très Rapide", "Expert", "Impossible"],
    minP: 1,
    maxP: 1,
  },
  {
    kind: "dodger",
    baseName: "Dodger",
    desc: "Esquive les projectiles qui tombent en 2D libre. Score = temps survécu.",
    names: ["Pluie Douce", "Averse", "Grêle", "Déluge", "Éclairs", "Tempête", "Ouragan", "Apocalypse", "Vitesse", "Marathon"],
    minP: 1,
    maxP: 1,
  },
  {
    kind: "whack",
    baseName: "Tape-Taupes",
    desc: "Des cibles surgissent sur une grille 3x3 : tape-les avant qu'elles ne disparaissent (30 s).",
    names: ["Taupes Calmes", "Taupes Rapides", "Gopher Rush", "Multitude", "Flash", "Éclair", "Fou", "Fou Furieux", "Ninja", "Légende"],
    minP: 1,
    maxP: 1,
  },
  {
    kind: "stacker",
    baseName: "Stacker",
    desc: "Des blocs tombent : déplace-les et complète des lignes (6x12). Partie terminée si ça déborde.",
    names: ["Chute Lente", "Tetris-like", "Chute Normale", "Rapide", "Très Rapide", "Pression", "Chaos", "Expert", "Speedrun", "Impossible"],
    minP: 1,
    maxP: 1,
  },
];

export interface ArcadeVariant extends GameDefinition {
  arcadeKind: string;
  params: GameParams;
}

function makeVariant(kind: string, name: string, desc: string, difficulty: number, theme: number, seed: number, minP: number, maxP: number): ArcadeVariant {
  const params = paramsFor(difficulty, seed, theme);
  return {
    id: `arcade2-${kind}-d${difficulty}`,
    name,
    category: "arcade" as never,
    description: `${desc} — niveau ${difficulty}/10.`,
    minPlayers: minP,
    maxPlayers: maxP,
    inputType: "timed",
    defaultRounds: 1,
    roundDurationSec: 0,
    arcadeKind: kind,
    params,
    createRound(_state, roundNumber, rng): RoundState {
      const arcade = init2(kind, params, rng);
      return {
        roundNumber,
        phase: "play",
        data: { totalRounds: 1, arcade2: JSON.parse(JSON.stringify(arcade)), params },
        startedAt: Date.now(),
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (action.type !== "input") return { ok: false, reason: "invalid_payload" };
      const arcade = round.data["arcade2"] as ArcadeState2;
      input2(arcade, (action.payload["input"] ?? { dir: "none" }) as ArcadeInput & { cell?: number }, 1 / 60, Date.now());
      return { ok: true, effects: [{ type: "input_applied", payload: { playerId: action.playerId } }] };
    },
    applyEvent(state, event): void {
      if (event.type === "score") {
        const { playerId, delta } = event.payload as { playerId: string; delta: number };
        const s = state.scores.find((x) => x.playerId === playerId);
        if (s) s.points += delta;
      }
    },
    botPlay(state, bot, rng): GameAction | null {
      const round = state.round;
      if (!round) return null;
      const arcade = round.data["arcade2"] as ArcadeState2;
      const input = botInput2(arcade, rng, Date.now(), bot.botDifficulty ?? 5);
      return { id: uuidFromRng(rng), playerId: bot.id, type: "input", payload: { input }, round: round.roundNumber, ts: Date.now() };
    },
    botMaySkip: () => false,
  };
}

/** 6 archétypes × 10 niveaux = 60 jeux arcade 2D/3D supplémentaires. */
export const ARCADE_VARIANTS: ArcadeVariant[] = ARCHETYPES.flatMap((a, ai) =>
  a.names.map((name, i) => {
    const difficulty = i + 1;
    return makeVariant(a.kind, `${a.baseName} — ${name}`, a.desc, difficulty, ai % THEMES.length, 1000 + ai * 100 + i, a.minP, a.maxP);
  })
);

/** Fait avancer une manche de variante (appelé par la boucle de rendu). */
export function tickVariant(state: GameState, rng: Rng, dt: number, now = Date.now()): { over: boolean; score: number } {
  const round = state.round;
  if (!round) return { over: false, score: 0 };
  const arcade = round.data["arcade2"] as ArcadeState2;
  if (!arcade) return { over: false, score: 0 };
  step2(arcade, dt, rng, now);
  const over = over2(arcade);
  const score = score2(arcade);
  if (over) {
    round.phase = "over";
    state.status = "finished";
    state.winnerIds = [state.players[0].id];
    const s = state.scores.find((x) => x.playerId === state.players[0].id);
    if (s) s.points += score;
  }
  return { over, score };
}
