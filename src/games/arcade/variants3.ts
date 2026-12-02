/** 30 jeux arcade supplémentaires : racer3d, simon2d, mines × 10 niveaux chacun. */
import {
  ActionVerdict, GameAction, GameDefinition, GameState, RoundState, Rng, uuidFromRng,
} from "../../game-engine/types";
import { ArcadeInput } from "./logic";
import { GameParams, paramsFor } from "./logic2";
import { ArcadeState3, botInput3, init3, input3, over3, score3, step3 } from "./logic3";

const ARCHETYPES = [
  {
    kind: "racer3d",
    baseName: "Racer 3D",
    desc: "Course de voitures en 3D (projection perspective) : change de voie, dépasse, nitro (💣). Crash = fin.",
    names: ["Débutant", "Rue Calme", "Trafic", "Autoroute", "Nuit pluvieuse", "Tunnel", "Montagne", "Circuit", "Champion", "Légende"],
  },
  {
    kind: "simon2d",
    baseName: "Simon 2D",
    desc: "Reproduis la séquence de 4 pads colorés qui s'allonge à chaque tour et accélère. Une erreur = fin.",
    names: ["3 pads", "4 pads", "Mémoire Froide", "Réflexes", "Rapide", "Flash", "Machine", "Ordinateur", "Cyborg", "Impossible"],
  },
  {
    kind: "mines",
    baseName: "Démineur",
    desc: "Grille 2D avec mines cachées : révèle les cases sûres (les chiffres indiquent les mines proches). Touche une mine = perdu.",
    names: ["Champ libre", "6x6 facile", "Grille moyenne", "Plus de mines", "Piège", "Danger", "Expert", "Fourmi", "Sapeur", "Légende"],
  },
];

function makeVariant3(kind: string, name: string, desc: string, difficulty: number, theme: number, seed: number): GameDefinition & { arcadeKind: string } {
  const params = paramsFor(difficulty, seed, theme);
  return {
    id: `arcade3-${kind}-d${difficulty}`,
    name,
    category: "arcade" as never,
    description: `${desc} — niveau ${difficulty}/10.`,
    minPlayers: 1,
    maxPlayers: 1,
    inputType: "timed",
    defaultRounds: 1,
    roundDurationSec: 0,
    arcadeKind: kind,
    createRound(_state, roundNumber, rng): RoundState {
      return {
        roundNumber,
        phase: "play",
        data: { totalRounds: 1, arcade3: JSON.parse(JSON.stringify(init3(kind, params, rng))), params },
        startedAt: Date.now(),
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (action.type !== "input") return { ok: false, reason: "invalid_payload" };
      input3(round.data["arcade3"] as ArcadeState3, (action.payload["input"] ?? { dir: "none" }) as ArcadeInput & { cell?: number }, Date.now());
      return { ok: true, effects: [] };
    },
    applyEvent() {},
    botPlay(state, bot, rng): GameAction | null {
      const round = state.round;
      if (!round) return null;
      const input = botInput3(round.data["arcade3"] as ArcadeState3, rng, Date.now(), bot.botDifficulty ?? 5);
      return { id: uuidFromRng(rng), playerId: bot.id, type: "input", payload: { input }, round: round.roundNumber, ts: Date.now() };
    },
    botMaySkip: () => false,
  };
}

export const ARCADE_VARIANTS3: (GameDefinition & { arcadeKind: string })[] = ARCHETYPES.flatMap((a, ai) =>
  a.names.map((name, i) => makeVariant3(a.kind, `${a.baseName} — ${name}`, a.desc, i + 1, ai % 4, 5000 + ai * 100 + i))
);

export function tickVariant3(state: GameState, rng: Rng, dt: number, now = Date.now()): { over: boolean; score: number } {
  const round = state.round;
  if (!round) return { over: false, score: 0 };
  const arcade = round.data["arcade3"] as ArcadeState3;
  if (!arcade) return { over: false, score: 0 };
  step3(arcade, dt, rng, now);
  const over = over3(arcade);
  const score = score3(arcade);
  if (over) {
    round.phase = "over";
    state.status = "finished";
    state.winnerIds = [state.players[0].id];
    const s = state.scores.find((x) => x.playerId === state.players[0].id);
    if (s) s.points += score;
  }
  return { over, score };
}
