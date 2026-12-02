/** Jeux arcade 2D/3D temps réel de Junto, branchés sur le moteur (catégorie "arcade"). */
import {
  ActionVerdict,
  GameAction,
  GameDefinition,
  GameEvent,
  GameState,
  Player,
  RoundState,
  Rng,
  uuidFromRng,
} from "../../game-engine/types";
import {
  ArcadeInput,
  ArcadeState,
  arcadeBotInput,
  arcadeInit,
  arcadeInput,
  arcadeOver,
  arcadeWinner,
} from "./logic";

function makeArcadeGame(def: {
  id: string;
  name: string;
  description: string;
  kind: "pong" | "snake" | "bomber" | "runner3d";
  minPlayers: number;
  maxPlayers: number;
}): GameDefinition {
  return {
    id: def.id,
    name: def.name,
    category: "arcade" as never,
    description: def.description,
    minPlayers: def.minPlayers,
    maxPlayers: def.maxPlayers,
    inputType: "timed",
    defaultRounds: 1,
    roundDurationSec: 0, // temps réel, pas de limite de manche
    createRound(state, roundNumber, rng): RoundState {
      const ids = state.players.map((p) => p.id);
      const arcade = arcadeInit(def.kind, ids, rng);
      return {
        roundNumber,
        phase: "play",
        data: { totalRounds: 1, arcade: JSON.parse(JSON.stringify(arcade)) },
        startedAt: Date.now(),
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (action.type !== "input") return { ok: false, reason: "invalid_payload" };
      const arcade = round.data["arcade"] as ArcadeState;
      const input = (action.payload["input"] ?? { dir: "none" }) as ArcadeInput;
      arcadeInput(arcade, action.playerId, input, 1 / 60);
      return { ok: true, effects: [{ type: "input_applied", payload: { playerId: action.playerId } }] };
    },
    applyEvent(state, event, _rng): void {
      if (event.type === "score") {
        const { playerId, delta } = event.payload as { playerId: string; delta: number };
        const s = state.scores.find((x) => x.playerId === playerId);
        if (s) s.points += delta;
      }
    },
    botPlay(state, bot, rng): GameAction | null {
      const round = state.round;
      if (!round) return null;
      const arcade = round.data["arcade"] as ArcadeState;
      const input = arcadeBotInput(arcade, bot.id, rng, bot.botDifficulty ?? 5);
      return {
        id: uuidFromRng(rng),
        playerId: bot.id,
        type: "input",
        payload: { input },
        round: round.roundNumber,
        ts: Date.now(),
      };
    },
    botMaySkip: () => false,
  };
}

export const ARCADE_GAMES: GameDefinition[] = [
  makeArcadeGame({
    id: "arcade-pong-duel",
    name: "Pong Duel",
    description: "Pong temps réel 1v1 : contrôle ta raquette, marque 5 points. Parfait en multijoueur (chaque joueur pilote sa raquette).",
    kind: "pong",
    minPlayers: 2,
    maxPlayers: 2,
  }),
  makeArcadeGame({
    id: "arcade-snake-race",
    name: "Snake Race",
    description: "Course de serpents en 2D : mange, grandis, évite les murs et l'autre serpent.",
    kind: "snake",
    minPlayers: 2,
    maxPlayers: 2,
  }),
  makeArcadeGame({
    id: "arcade-bomber-arena",
    name: "Bomber Arena",
    description: "Arène 2D : pose des bombes, casse les blocs, récupère des bonus, élimine les autres.",
    kind: "bomber",
    minPlayers: 1,
    maxPlayers: 4,
  }),
  makeArcadeGame({
    id: "arcade-runner-3d",
    name: "Runner 3D",
    description: "Course 3D en perspective : 3 voies, esquive les obstacles qui arrivent. Le plus loin gagne.",
    kind: "runner3d",
    minPlayers: 1,
    maxPlayers: 1,
  }),
];

/** Fait avancer la simulation arcade d'un état de manche (appelé par la boucle de rendu). */
export function arcadeTick(state: GameState, rng: Rng, dt: number, now = Date.now()): { over: boolean; winners: string[] } {
  const round = state.round;
  if (!round) return { over: false, winners: [] };
  // variantes paramétrées (logic2) si présentes
  if (round.data["arcade2"]) {
    const { tickVariant } = require("./variants") as typeof import("./variants");
    const r = tickVariant(state, rng, dt, now);
    return { over: r.over, winners: r.over ? state.winnerIds : [] };
  }
  // variantes archétypes 3 (racer3d, simon2d, mines)
  if (round.data["arcade3"]) {
    const { tickVariant3 } = require("./variants3") as typeof import("./variants3");
    const r = tickVariant3(state, rng, dt, now);
    return { over: r.over, winners: r.over ? state.winnerIds : [] };
  }
  const arcade = round.data["arcade"] as ArcadeState;
  // import tardif pour éviter la boucle circulaire
  const { arcadeStep } = require("./logic") as typeof import("./logic");
  arcadeStep(arcade, dt, rng, now);
  const over = arcadeOver(arcade);
  let winners: string[] = [];
  if (over) {
    winners = arcadeWinner(arcade);
    round.phase = "over";
    state.status = "finished";
    state.winnerIds = winners;
    for (const w of winners) {
      const s = state.scores.find((x) => x.playerId === w);
      if (s) s.points += 20;
    }
  }
  return { over, winners };
}
