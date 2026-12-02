/** 3 jeux de réflexes, rapidité et prise de décision. */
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
import { pCorrect } from "../../game-engine/botLevels";
import { fail, pick } from "../kit";
import { COLOR_PALETTE, SYMBOL_SET } from "../data/memoryBank";

function scoreEvent(state: GameState, event: GameEvent): void {
  if (event.type === "score") {
    const { playerId, delta } = event.payload as { playerId: string; delta: number };
    const s = state.scores.find((x) => x.playerId === playerId);
    if (s) s.points += delta;
  }
}

/** 1. Tape quand c'est vert : attend le signal vert puis action « tape » le plus vite possible. */
export const tapWhenGreen: GameDefinition = {
  id: "reflex-tape-vert",
  name: "Tape quand c'est vert",
  category: "reflex",
  description: "Attends que l'écran devienne VERT, puis tape le plus vite possible. Taper sur une autre couleur = pénalité.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "timed",
  defaultRounds: 8,
  roundDurationSec: 15,
  createRound(state, roundNumber, rng): RoundState {
    const colors = ["🔴", "🟡", "🔵"];
    const shown = pick(colors, rng);
    const isGreen = roundNumber % 2 === 1; // une manche sur deux est verte
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "wait",
      currentPlayerId: target,
      data: { totalRounds: 8, shown: isGreen ? "🟢" : shown, isGreen, tapped: false, startAt: Date.now() + 1500 + Math.floor(rng() * 2500) },
      startedAt: Date.now(),
      endsAt: Date.now() + 15_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    if (action.type !== "tap") return fail("invalid_payload");
    if (round.data["tapped"] === true) return fail("round_over");
    round.data["tapped"] = true;
    const isGreen = round.data["isGreen"] as boolean;
    const now = Date.now();
    const startAt = round.data["startAt"] as number;
    const effects: GameEvent[] = [{ type: "tapped", payload: { playerId: action.playerId, at: now } }];
    if (isGreen && now >= startAt) {
      const reaction = now - startAt;
      const pts = Math.max(5, 20 - Math.floor(reaction / 100));
      effects.push({ type: "score", payload: { playerId: action.playerId, delta: pts } });
    } else if (!isGreen) {
      effects.push({ type: "score", payload: { playerId: action.playerId, delta: -5 } });
    }
    effects.push({ type: "round_end", payload: {} });
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id || round.data["tapped"] === true) return null;
    const diff = bot.botDifficulty ?? 5;
    // le bot ne tape que si c'est vert, avec une probabilité liée à la difficulté
    if (!(round.data["isGreen"] as boolean)) return null;
    if (rng() > pCorrect(diff)) return null;
    return { id: uuidFromRng(rng), playerId: bot.id, type: "tap", payload: {}, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => true,
};

/** 2. Attrape le symbole : un symbole apparaît à un moment aléatoire, tape vite. */
export const catchSymbol: GameDefinition = {
  id: "reflex-attrape-symbole",
  name: "Attrape le symbole",
  category: "reflex",
  description: "Dès que le symbole cible apparaît, envoie « attrape » le plus vite possible.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "timed",
  defaultRounds: 8,
  roundDurationSec: 12,
  createRound(state, roundNumber, rng): RoundState {
    const target = pick(SYMBOL_SET, rng);
    const decoys = SYMBOL_SET.filter((s) => s !== target);
    const shown = pick([...decoys, ...decoys, target], rng);
    const players = state.players;
    const cur = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "wait",
      currentPlayerId: cur,
      data: { totalRounds: 8, target, shown, caught: false, appearAt: Date.now() + 1200 + Math.floor(rng() * 2000) },
      startedAt: Date.now(),
      endsAt: Date.now() + 12_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    if (action.type !== "catch") return fail("invalid_payload");
    if (round.data["caught"] === true) return fail("round_over");
    round.data["caught"] = true;
    const now = Date.now();
    const appearAt = round.data["appearAt"] as number;
    const shown = round.data["shown"] as string;
    const target = round.data["target"] as string;
    const effects: GameEvent[] = [{ type: "caught", payload: { playerId: action.playerId } }];
    if (shown === target && now >= appearAt) {
      const reaction = now - appearAt;
      effects.push({ type: "score", payload: { playerId: action.playerId, delta: Math.max(5, 20 - Math.floor(reaction / 100)) } });
    } else {
      effects.push({ type: "score", payload: { playerId: action.playerId, delta: -3 } });
    }
    effects.push({ type: "round_end", payload: {} });
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id || round.data["caught"] === true) return null;
    const diff = bot.botDifficulty ?? 5;
    if (rng() > pCorrect(diff)) return null;
    return { id: uuidFromRng(rng), playerId: bot.id, type: "catch", payload: {}, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => true,
};

/** 3. Inhibition : tape sur tout sauf sur le rouge. */
export const noRed: GameDefinition = {
  id: "reflex-pas-de-rouge",
  name: "Pas de rouge !",
  category: "reflex",
  description: "Tape (« vu ») sur chaque couleur affichée... sauf sur le rouge !",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "timed",
  defaultRounds: 10,
  roundDurationSec: 12,
  createRound(state, roundNumber, rng): RoundState {
    const isRed = rng() < 0.3;
    const shown = isRed ? "🔴" : pick(COLOR_PALETTE.filter((c) => c !== "🔴"), rng);
    const players = state.players;
    const cur = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "wait",
      currentPlayerId: cur,
      data: { totalRounds: 10, shown, isRed, answered: false },
      startedAt: Date.now(),
      endsAt: Date.now() + 12_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    if (action.type !== "vu") return fail("invalid_payload");
    if (round.data["answered"] === true) return fail("round_over");
    round.data["answered"] = true;
    const isRed = round.data["isRed"] as boolean;
    const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId } }];
    // taper sur rouge = erreur ; ne pas taper sur les autres = erreur aussi (dans cette version réactive)
    if (!isRed) effects.push({ type: "score", payload: { playerId: action.playerId, delta: 10 } });
    else effects.push({ type: "score", payload: { playerId: action.playerId, delta: -8 } });
    effects.push({ type: "round_end", payload: {} });
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id || round.data["answered"] === true) return null;
    const diff = bot.botDifficulty ?? 5;
    // difficulté haute = moins d'erreur d'inhibition
    const shouldTap = !(round.data["isRed"] as boolean);
    if (shouldTap && rng() < pCorrect(diff)) {
      return { id: uuidFromRng(rng), playerId: bot.id, type: "vu", payload: {}, round: round.roundNumber, ts: Date.now() };
    }
    if (!shouldTap && rng() > pCorrect(diff)) {
      // le bot résiste à taper sur le rouge
      return null;
    }
    return { id: uuidFromRng(rng), playerId: bot.id, type: "vu", payload: {}, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => true,
};

export const REFLEX_GAMES: GameDefinition[] = [tapWhenGreen, catchSymbol, noRed];
