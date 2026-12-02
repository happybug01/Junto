/** 7 jeux de mémoire et d'observation. */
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
import { fail, pick, shuffle } from "../kit";
import { COLOR_PALETTE, MEMORY_DIGITS, OBSERVE_MOTIFS, SYMBOL_SET, makeColorSequence, makeSymbolSequence } from "../data/memoryBank";

function scoreEvent(state: GameState, event: GameEvent): void {
  if (event.type === "score") {
    const { playerId, delta } = event.payload as { playerId: string; delta: number };
    const s = state.scores.find((x) => x.playerId === playerId);
    if (s) s.points += delta;
  }
}

/** Fabrique : jeu de type « mémorise une séquence puis restitue-la ». */
function makeSequenceGame(def: {
  id: string;
  name: string;
  description: string;
  makeSeq: (rng: Rng, level: number) => string[];
  durationSec?: number;
}): GameDefinition {
  return {
    id: def.id,
    name: def.name,
    category: "memory",
    description: def.description,
    minPlayers: 1,
    maxPlayers: 8,
    inputType: "sequence",
    defaultRounds: 8,
    roundDurationSec: def.durationSec ?? 45,
    createRound(state, roundNumber, rng): RoundState {
      const level = Math.min(8, 3 + Math.floor(roundNumber / 2)); // difficulté croissante
      const seq = def.makeSeq(rng, level);
      const players = state.players;
      const target = players[roundNumber % players.length]?.id ?? players[0].id;
      return {
        roundNumber,
        phase: "watch",
        currentPlayerId: target,
        data: { totalRounds: 8, sequence: seq, input: [] as string[], revealed: false },
        startedAt: Date.now(),
        endsAt: Date.now() + (def.durationSec ?? 45) * 1000,
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
      if (action.type === "ready") {
        round.phase = "recall";
        return { ok: true, effects: [{ type: "recall_started", payload: {} }] };
      }
      if (action.type === "input") {
        const value = String(action.payload["value"] ?? "");
        const input = round.data["input"] as string[];
        const seq = round.data["sequence"] as string[];
        if (input.length >= seq.length) return fail("invalid_payload");
        input.push(value);
        round.data["input"] = input;
        if (value !== seq[input.length - 1]) {
          return { ok: true, effects: [{ type: "wrong", payload: { index: input.length - 1 } }, { type: "round_end", payload: {} }] };
        }
        if (input.length === seq.length) {
          return {
            ok: true,
            effects: [
              { type: "solved", payload: { playerId: action.playerId } },
              { type: "score", payload: { playerId: action.playerId, delta: seq.length * 3 } },
              { type: "round_end", payload: {} },
            ],
          };
        }
        return { ok: true, effects: [{ type: "ok_input", payload: { index: input.length - 1 } }] };
      }
      return fail("invalid_payload");
    },
    applyEvent: scoreEvent,
    botPlay(state, bot, rng): GameAction | null {
      const round = state.round;
      if (!round || round.currentPlayerId !== bot.id) return null;
      const diff = bot.botDifficulty ?? 5;
      if (round.phase === "watch") {
        return { id: uuidFromRng(rng), playerId: bot.id, type: "ready", payload: {}, round: round.roundNumber, ts: Date.now() };
      }
      const seq = round.data["sequence"] as string[];
      const input = round.data["input"] as string[];
      if (input.length >= seq.length) return null;
      // difficulté = probabilité de se souvenir du prochain symbole
      const value = rng() < pCorrect(diff) ? seq[input.length] : pick([...COLOR_PALETTE, ...SYMBOL_SET], rng);
      return { id: uuidFromRng(rng), playerId: bot.id, type: "input", payload: { value }, round: round.roundNumber, ts: Date.now() };
    },
    botMaySkip: () => false,
  };
}

/** 1. Simon couleurs. */
export const simonColors = makeSequenceGame({
  id: "memory-simon",
  name: "Simon couleurs",
  description: "Mémorise la séquence de couleurs puis restitue-la dans l'ordre.",
  makeSeq: (rng, level) => makeColorSequence(rng, level),
});

/** 2. Séquence de symboles. */
export const symbolSequenceMem = makeSequenceGame({
  id: "memory-suite-symboles",
  name: "Suite de symboles",
  description: "Mémorise puis rejoue la séquence de symboles.",
  makeSeq: (rng, level) => makeSymbolSequence(rng, level),
});

/** 3. Chiffres mémorisés. */
export const memoryDigits: GameDefinition = {
  id: "memory-chiffres",
  name: "Chiffres flash",
  category: "memory",
  description: "Des chiffres apparaissent brièvement : réponds à la question.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 25,
  createRound(state, roundNumber, rng): RoundState {
    const d = MEMORY_DIGITS[roundNumber % MEMORY_DIGITS.length];
    const digits = d.digits.split(" ");
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    const answers = [digits[2], digits[digits.length - 1], digits[0]];
    return {
      roundNumber,
      phase: "watch",
      currentPlayerId: target,
      data: { totalRounds: 6, digits, question: d.question, accept: [answers[roundNumber % 3]], answered: false },
      startedAt: Date.now(),
      endsAt: Date.now() + 25_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    if (action.type === "ready") {
      round.phase = "answer";
      return { ok: true, effects: [{ type: "recall_started", payload: {} }] };
    }
    if (action.type === "answer") {
      const text = String(action.payload["text"] ?? "").trim();
      const accept = round.data["accept"] as string[];
      const ok = accept.includes(text);
      const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, correct: ok } }];
      if (ok) effects.push({ type: "score", payload: { playerId: action.playerId, delta: 10 } });
      effects.push({ type: "round_end", payload: {} });
      return { ok: true, effects };
    }
    return fail("invalid_payload");
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    if (round.phase === "watch") return { id: uuidFromRng(rng), playerId: bot.id, type: "ready", payload: {}, round: round.roundNumber, ts: Date.now() };
    const diff = bot.botDifficulty ?? 5;
    const accept = round.data["accept"] as string[];
    return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { text: rng() < pCorrect(diff) ? accept[0] : "0" }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 4. Ordre d'apparition : quel élément est apparu en premier ? */
export const orderOfAppearance: GameDefinition = {
  id: "memory-ordre-apparition",
  name: "Ordre d'apparition",
  category: "memory",
  description: "Plusieurs éléments défilent : lequel est apparu en premier ?",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "choice",
  defaultRounds: 6,
  roundDurationSec: 25,
  createRound(state, roundNumber, rng): RoundState {
    const pool = shuffle([...SYMBOL_SET], rng).slice(0, 4);
    const shown = shuffle(pool, rng); // ordre d'affichage
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "watch",
      currentPlayerId: target,
      data: { totalRounds: 6, shown, choices: pool, correct: pool.indexOf(shown[0]) },
      startedAt: Date.now(),
      endsAt: Date.now() + 25_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    if (action.type === "ready") {
      round.phase = "answer";
      return { ok: true, effects: [{ type: "recall_started", payload: {} }] };
    }
    if (action.type === "answer") {
      const choice = action.payload["choice"];
      if (typeof choice !== "number") return fail("invalid_payload");
      const ok = choice === (round.data["correct"] as number);
      const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, correct: ok } }];
      if (ok) effects.push({ type: "score", payload: { playerId: action.playerId, delta: 10 } });
      effects.push({ type: "round_end", payload: {} });
      return { ok: true, effects };
    }
    return fail("invalid_payload");
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    if (round.phase === "watch") return { id: uuidFromRng(rng), playerId: bot.id, type: "ready", payload: {}, round: round.roundNumber, ts: Date.now() };
    const diff = bot.botDifficulty ?? 5;
    const n = (round.data["choices"] as string[]).length;
    const choice = rng() < pCorrect(diff) ? (round.data["correct"] as number) : Math.floor(rng() * n);
    return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { choice }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 5. Motif de grille : reproduis la grille observée. */
export const gridPattern: GameDefinition = {
  id: "memory-motif-grille",
  name: "Motif de grille",
  category: "memory",
  description: "Observe la grille 3x3 puis indique quelle case est colorée (ou reproduis le motif).",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "observe",
  defaultRounds: 6,
  roundDurationSec: 25,
  createRound(state, roundNumber, rng): RoundState {
    const size = 9;
    const grid = Array(size).fill("⬜");
    const cells = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng).slice(0, 3 + (roundNumber % 3));
    for (const c of cells) grid[c] = "🟥";
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "watch",
      currentPlayerId: target,
      data: { totalRounds: 6, grid, cells, answered: false },
      startedAt: Date.now(),
      endsAt: Date.now() + 25_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    if (action.type === "ready") {
      round.phase = "answer";
      return { ok: true, effects: [{ type: "recall_started", payload: {} }] };
    }
    if (action.type === "cells") {
      const given = (action.payload["cells"] as number[] ?? []).slice().sort((a, b) => a - b);
      const cells = (round.data["cells"] as number[]).slice().sort((a, b) => a - b);
      const ok = JSON.stringify(given) === JSON.stringify(cells);
      const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, correct: ok } }];
      if (ok) effects.push({ type: "score", payload: { playerId: action.playerId, delta: 5 + cells.length * 3 } });
      effects.push({ type: "round_end", payload: {} });
      return { ok: true, effects };
    }
    return fail("invalid_payload");
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    if (round.phase === "watch") return { id: uuidFromRng(rng), playerId: bot.id, type: "ready", payload: {}, round: round.roundNumber, ts: Date.now() };
    const diff = bot.botDifficulty ?? 5;
    const cells = round.data["cells"] as number[];
    const answer = rng() < pCorrect(diff) ? cells : shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng).slice(0, cells.length);
    return { id: uuidFromRng(rng), playerId: bot.id, type: "cells", payload: { cells: answer }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 6. Nombre caché : un nombre s'affiche brièvement, réponds à sa somme ou son chiffre. */
export const hiddenNumber: GameDefinition = {
  id: "memory-nombre-cache",
  name: "Nombre caché",
  category: "memory",
  description: "Un nombre apparaît un instant : quelle est la somme de ses chiffres ?",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 20,
  createRound(state, roundNumber, rng): RoundState {
    const digits = Array.from({ length: 4 + (roundNumber % 3) }, () => Math.floor(rng() * 10));
    const sum = digits.reduce((a, b) => a + b, 0);
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "watch",
      currentPlayerId: target,
      data: { totalRounds: 6, number: digits.join(""), accept: [String(sum)] },
      startedAt: Date.now(),
      endsAt: Date.now() + 20_000,
    };
  },
  applyAction: memoryDigits.applyAction,
  applyEvent: scoreEvent,
  botPlay: memoryDigits.botPlay,
  botMaySkip: () => false,
};

/** 7. Repère l'intrus visuel : une case a changé par rapport au motif attendu. */
export const spotTheChange: GameDefinition = {
  id: "memory-repere-intrus",
  name: "Repère l'intrus",
  category: "memory",
  description: "Dans la grille, une case est différente : laquelle ?",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "choice",
  defaultRounds: 6,
  roundDurationSec: 25,
  createRound(state, roundNumber, rng): RoundState {
    const m = OBSERVE_MOTIFS[roundNumber % OBSERVE_MOTIFS.length];
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "watch",
      currentPlayerId: target,
      data: { totalRounds: 6, grid: m.grid, choices: m.grid.map((_, i) => `Case ${i + 1}`), correct: m.changedIndex },
      startedAt: Date.now(),
      endsAt: Date.now() + 25_000,
    };
  },
  applyAction: orderOfAppearance.applyAction,
  applyEvent: scoreEvent,
  botPlay: orderOfAppearance.botPlay,
  botMaySkip: () => false,
};

export const MEMORY_GAMES: GameDefinition[] = [
  simonColors,
  symbolSequenceMem,
  memoryDigits,
  orderOfAppearance,
  gridPattern,
  hiddenNumber,
  spotTheChange,
];
