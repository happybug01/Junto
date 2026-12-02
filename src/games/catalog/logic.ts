/** 11 jeux de logique, puzzles et petits problèmes. */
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
import { fail, norm, pick, shuffle } from "../kit";
import {
  ANALOGIES,
  CALC_MENTAL,
  CAESAR_CODES,
  FIND_ODD,
  GREATEST_LEAST,
  LOGIC_RIDDLES,
  MATCHSTICK,
  NUMBER_SEQUENCES,
  SYMBOL_SEQUENCES,
  TWO_TRUTHS,
} from "../data/logicBank";

function scoreEvent(state: GameState, event: GameEvent): void {
  if (event.type === "score") {
    const { playerId, delta } = event.payload as { playerId: string; delta: number };
    const s = state.scores.find((x) => x.playerId === playerId);
    if (s) s.points += delta;
  }
}

function usedIndices(state: GameState): Set<number> {
  const used = new Set<number>();
  for (const h of state.history) {
    const i = h.data["itemIndex"] as number;
    if (typeof i === "number") used.add(i);
  }
  return used;
}

function nextIndex(state: GameState, n: number, rng: Rng): number {
  const used = usedIndices(state);
  const avail = Array.from({ length: n }, (_, i) => i).filter((i) => !used.has(i));
  const pool = avail.length ? avail : Array.from({ length: n }, (_, i) => i);
  return pick(pool, rng);
}

interface ChoiceBankItem {
  prompt: string;
  choices: string[];
  correctIndex: number;
  points?: number;
}

/** Fabrique locale : jeu QCM à partir d'une banque d'items. */
function makeChoiceGame(def: {
  id: string;
  name: string;
  description: string;
  build: (itemIndex: number) => ChoiceBankItem;
  bankSize: number;
  rounds?: number;
  durationSec?: number;
}): GameDefinition {
  const rounds = def.rounds ?? Math.min(10, def.bankSize);
  return {
    id: def.id,
    name: def.name,
    category: "logic",
    description: def.description,
    minPlayers: 1,
    maxPlayers: 8,
    inputType: "choice",
    defaultRounds: rounds,
    roundDurationSec: def.durationSec ?? 30,
    createRound(state, roundNumber, rng): RoundState {
      const itemIndex = nextIndex(state, def.bankSize, rng);
      const item = def.build(itemIndex);
      const order = shuffle(item.choices.map((_, i) => i), rng);
      return {
        roundNumber,
        phase: "question",
        data: {
          totalRounds: rounds,
          itemIndex,
          prompt: item.prompt,
          choices: order.map((i) => item.choices[i]),
          correct: order.indexOf(item.correctIndex),
          points: item.points ?? 10,
          answered: [] as string[],
        },
        startedAt: Date.now(),
        endsAt: Date.now() + (def.durationSec ?? 30) * 1000,
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (action.type !== "answer") return fail("invalid_payload");
      const choice = action.payload["choice"];
      if (typeof choice !== "number") return fail("invalid_payload");
      const answered = round.data["answered"] as string[];
      if (answered.includes(action.playerId)) return fail("invalid_payload");
      answered.push(action.playerId);
      const correct = choice === (round.data["correct"] as number);
      const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, correct } }];
      if (correct) effects.push({ type: "score", payload: { playerId: action.playerId, delta: round.data["points"] as number } });
      const humans = state.players.filter((p) => p.role === "human");
      if (answered.length >= humans.length) effects.push({ type: "round_end", payload: {} });
      else effects.push({ type: "round_end", payload: {} }); // un seul répondant suffit en solo
      return { ok: true, effects };
    },
    applyEvent: scoreEvent,
    botPlay(state, bot, rng): GameAction | null {
      const round = state.round;
      if (!round) return null;
      const answered = round.data["answered"] as string[];
      if (answered.includes(bot.id)) return null;
      const diff = bot.botDifficulty ?? 5;
      const correct = round.data["correct"] as number;
      const n = (round.data["choices"] as string[]).length;
      const choice = rng() < pCorrect(diff) ? correct : Math.floor(rng() * n);
      return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { choice }, round: round.roundNumber, ts: Date.now() };
    },
    botMaySkip: () => false,
  };
}

/** Fabrique locale : jeu à réponse texte normalisée. */
function makeTextBankGame(def: {
  id: string;
  name: string;
  description: string;
  inputType?: GameDefinition["inputType"];
  build: (itemIndex: number) => { prompt: string; accept: string[]; points?: number };
  bankSize: number;
  rounds?: number;
  durationSec?: number;
  judgeByVote?: boolean;
}): GameDefinition {
  const rounds = def.rounds ?? Math.min(10, def.bankSize);
  return {
    id: def.id,
    name: def.name,
    category: "logic",
    description: def.description,
    minPlayers: def.judgeByVote ? 2 : 1,
    maxPlayers: 8,
    inputType: def.inputType ?? "text",
    defaultRounds: rounds,
    roundDurationSec: def.durationSec ?? 40,
    createRound(state, roundNumber, rng): RoundState {
      const itemIndex = nextIndex(state, def.bankSize, rng);
      const item = def.build(itemIndex);
      const players = state.players;
      const target = players[roundNumber % players.length]?.id ?? players[0].id;
      return {
        roundNumber,
        phase: "answer",
        currentPlayerId: target,
        data: {
          totalRounds: rounds,
          itemIndex,
          prompt: item.prompt,
          accept: item.accept,
          points: item.points ?? 10,
          answered: [] as string[],
          votes: {},
        },
        startedAt: Date.now(),
        endsAt: Date.now() + (def.durationSec ?? 40) * 1000,
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (action.type === "answer") {
        if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
        const text = String(action.payload["text"] ?? "").trim();
        if (!text || text.length > 200) return fail("invalid_payload");
        const answered = round.data["answered"] as string[];
        if (answered.includes(action.playerId)) return fail("invalid_payload");
        answered.push(action.playerId);
        round.data["lastAnswer"] = text;
        const accept = (round.data["accept"] as string[]).map(norm);
        const correct = !def.judgeByVote && accept.includes(norm(text));
        const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, text, correct: def.judgeByVote ? null : correct } }];
        if (correct) {
          effects.push({ type: "score", payload: { playerId: action.playerId, delta: round.data["points"] as number } });
          effects.push({ type: "round_end", payload: {} });
        } else if (def.judgeByVote) {
          // vote des autres
        } else {
          effects.push({ type: "round_end", payload: {} });
        }
        return { ok: true, effects };
      }
      if (action.type === "vote" && def.judgeByVote) {
        const votes = (round.data["votes"] as Record<string, string>) ?? {};
        votes[action.playerId] = action.payload["approve"] === true ? "yes" : "no";
        round.data["votes"] = votes;
        const others = state.players.filter((p) => p.role === "human" && p.id !== round.currentPlayerId);
        const yes = Object.values(votes).filter((v) => v === "yes").length;
        const effects: GameEvent[] = [{ type: "voted", payload: {} }];
        if (others.length > 0 && Object.keys(votes).length >= others.length) {
          if (yes > others.length / 2) effects.push({ type: "score", payload: { playerId: round.currentPlayerId!, delta: round.data["points"] as number } });
          effects.push({ type: "round_end", payload: {} });
        }
        return { ok: true, effects };
      }
      return fail("invalid_payload");
    },
    applyEvent: scoreEvent,
    botPlay(state, bot, rng): GameAction | null {
      const round = state.round;
      if (!round || round.currentPlayerId !== bot.id) return null;
      const answered = round.data["answered"] as string[];
      if (answered.includes(bot.id)) return null;
      const diff = bot.botDifficulty ?? 5;
      const accept = round.data["accept"] as string[];
      const text = !def.judgeByVote && rng() < pCorrect(diff) && accept.length > 0 ? accept[0] : "je ne sais pas";
      return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { text }, round: round.roundNumber, ts: Date.now() };
    },
    botMaySkip: () => false,
  };
}

// --- 1. Suite numérique ---
export const numSequence = makeChoiceGame({
  id: "logic-suite-numerique",
  name: "Suite numérique",
  description: "Trouve le nombre suivant de la suite.",
  bankSize: NUMBER_SEQUENCES.length,
  build(i) {
    const s = NUMBER_SEQUENCES[i];
    const distractors = [s.next + 1, s.next - 1, s.next * 2].filter((d) => d !== s.next && d >= 0);
    return {
      prompt: `Suite : ${s.seq.join(", ")}, ?  (règle : ${s.rule})`,
      choices: [String(s.next), ...distractors.map(String)].slice(0, 4),
      correctIndex: 0,
      points: 10,
    };
  },
});

// --- 2. Analogie ---
export const analogy = makeChoiceGame({
  id: "logic-analogie",
  name: "Analogie",
  description: "A est à B comme C est à... ?",
  bankSize: ANALOGIES.length,
  build(i) {
    const a = ANALOGIES[i];
    return {
      prompt: `${a.a.toUpperCase()} est à ${a.b.toUpperCase()} comme ${a.c.toUpperCase()} est à... ? (${a.rule})`,
      choices: a.choices,
      correctIndex: a.answer,
      points: 12,
    };
  },
});

// --- 3. Calcul mental ---
export const mentalCalc = makeTextBankGame({
  id: "logic-calcul-mental",
  name: "Calcul mental",
  description: "Donne le résultat exact.",
  bankSize: CALC_MENTAL.length,
  build(i) {
    const c = CALC_MENTAL[i];
    return { prompt: `Combien font ${c.expr} ?`, accept: [String(c.answer)] };
  },
  durationSec: 15,
});

// --- 4. L'intrus ---
export const findOdd = makeChoiceGame({
  id: "logic-intrus",
  name: "L'intrus",
  description: "Trouve l'élément qui n'appartient pas au groupe.",
  bankSize: FIND_ODD.length,
  build(i) {
    const f = FIND_ODD[i];
    return {
      prompt: `Lequel est l'intrus ? (${f.reason})`,
      choices: f.items,
      correctIndex: f.odd,
    };
  },
});

// --- 5. Code de César ---
export const caesarCode = makeTextBankGame({
  id: "logic-code-cesar",
  name: "Code de César",
  description: "Déchiffre le mot décalé.",
  bankSize: CAESAR_CODES.length,
  build(i) {
    const c = CAESAR_CODES[i];
    return { prompt: `Déchiffre « ${c.coded} » (décalage de ${c.shift} lettres vers l'arrière)`, accept: [c.plain.toLowerCase()] };
  },
});

// --- 6. Deux vérités, un mensonge ---
export const twoTruths = makeChoiceGame({
  id: "logic-2verites-1mensonge",
  name: "2 vérités 1 mensonge",
  description: "Devine laquelle des trois affirmations est le mensonge.",
  bankSize: TWO_TRUTHS.length,
  build(i) {
    const t = TWO_TRUTHS[i];
    return {
      prompt: `Deux affirmations sont vraies, une est fausse : 1) ${t.statements[0]} 2) ${t.statements[1]} 3) ${t.statements[2]}`,
      choices: ["Affirmation 1", "Affirmation 2", "Affirmation 3"],
      correctIndex: t.lieIndex,
    };
  },
});

// --- 7. Plus grand / plus petit ---
export const greatestLeast = makeChoiceGame({
  id: "logic-plus-grand-plus-petit",
  name: "Plus grand, plus petit",
  description: "Choisis le plus grand (ou le plus petit) selon l'énoncé.",
  bankSize: GREATEST_LEAST.length,
  build(i) {
    const g = GREATEST_LEAST[i];
    const names = g.items.map((x) => x.name);
    const correctVal = g.mode === "max" ? Math.max(...g.items.map((x) => x.value)) : Math.min(...g.items.map((x) => x.value));
    const correctIdx = g.items.findIndex((x) => x.value === correctVal);
    return {
      prompt: `${g.mode === "max" ? "Le PLUS GRAND" : "Le PLUS PETIT"} : ${g.items.map((x) => `${x.name} (${x.value})`).join(", ")}`,
      choices: names,
      correctIndex: correctIdx,
      points: 10,
    };
  },
});

// --- 8. Séquence de symboles ---
export const symbolSequence = makeChoiceGame({
  id: "logic-suite-symboles",
  name: "Suite de symboles",
  description: "Quel symbole vient ensuite ?",
  bankSize: SYMBOL_SEQUENCES.length,
  build(i) {
    const s = SYMBOL_SEQUENCES[i];
    return {
      prompt: `${s.seq.join(" ")} ?  (règle : ${s.rule})`,
      choices: [s.next, ...["●", "○", "▲", "▼", "■", "□", "★", "☆"].filter((x) => x !== s.next).slice(0, 3)],
      correctIndex: 0, // createRound mélange l'ordre et recalcule l'index correct
      points: 10,
    };
  },
});

// --- 9. Allumettes ---
export const matchstick = makeTextBankGame({
  id: "logic-allumettes",
  name: "Énigme des allumettes",
  description: "Déplace une allumette pour rendre l'équation juste. Décris le déplacement.",
  bankSize: MATCHSTICK.length,
  build(i) {
    const m = MATCHSTICK[i];
    return { prompt: `${m.puzzle} (indice : ${m.hint})`, accept: [norm(m.solution)] };
  },
  judgeByVote: true,
});

// --- 10. Énigme de logique ---
export const logicRiddle = makeTextBankGame({
  id: "logic-enigme",
  name: "Énigme logique",
  description: "Résous l'énigme classique.",
  bankSize: LOGIC_RIDDLES.length,
  build(i) {
    const r = LOGIC_RIDDLES[i];
    return { prompt: r.q, accept: r.accept };
  },
  judgeByVote: true,
});

// --- 11. Syllogisme ---
const SYLLOGISMS: { premises: string[]; conclusion: string; choices: string[]; answer: number }[] = [
  {
    premises: ["Tous les chats sont des animaux.", "Minou est un chat."],
    conclusion: "Donc Minou est un animal.",
    choices: ["Vrai", "Faux", "Impossible à dire"],
    answer: 0,
  },
  {
    premises: ["Tous les humains sont mortels.", "Socrate est un humain."],
    conclusion: "Donc Socrate est immortel.",
    choices: ["Vrai", "Faux", "Impossible à dire"],
    answer: 1,
  },
  {
    premises: ["Aucun poisson ne vole.", "Le thon est un poisson."],
    conclusion: "Donc le thon ne vole pas.",
    choices: ["Vrai", "Faux", "Impossible à dire"],
    answer: 0,
  },
  {
    premises: ["Tous les oiseaux pondent des œufs.", "La poule est un oiseau."],
    conclusion: "Donc la poule pond des œufs.",
    choices: ["Vrai", "Faux", "Impossible à dire"],
    answer: 0,
  },
  {
    premises: ["Certains chiens aboient.", "Rex est un chien."],
    conclusion: "Donc Rex aboie sûrement.",
    choices: ["Vrai", "Faux", "Impossible à dire"],
    answer: 2,
  },
];

export const syllogism = makeChoiceGame({
  id: "logic-syllogisme",
  name: "Syllogisme",
  description: "Le raisonnement est-il valide ?",
  bankSize: SYLLOGISMS.length,
  build(i) {
    const s = SYLLOGISMS[i];
    return {
      prompt: `${s.premises.join(" ")} ${s.conclusion}`,
      choices: s.choices,
      correctIndex: s.answer,
      points: 12,
    };
  },
});

export const LOGIC_GAMES: GameDefinition[] = [
  numSequence,
  analogy,
  mentalCalc,
  findOdd,
  caesarCode,
  twoTruths,
  greatestLeast,
  symbolSequence,
  matchstick,
  logicRiddle,
  syllogism,
];
