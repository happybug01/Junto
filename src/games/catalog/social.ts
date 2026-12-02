/** 7 jeux sociaux (party games entre amis, contenu safe et consentable). */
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
import { makeDareGame, makeTextGame, pick, shuffle } from "../kit";
import { COLLECTIVE_TASKS, COMPLICE_WORDS, DARES, FLASH_QUESTIONS, TRUTHS, WHO_QUESTIONS } from "../data/socialBank";

function scoreEvent(state: GameState, event: GameEvent): void {
  if (event.type === "score") {
    const { playerId, delta } = event.payload as { playerId: string; delta: number };
    const s = state.scores.find((x) => x.playerId === playerId);
    if (s) s.points += delta;
  }
}

/** 1. Roulette des défis : un défi apparaît, le joueur actif choisit faire/passer. */
export const dareRoulette: GameDefinition = makeDareGame({
  id: "social-defi-roulette",
  name: "Roulette des défis",
  description: "Un défi tombe à chaque tour : relève-le pour marquer des points, ou passe ton tour.",
  dares: DARES,
  pointsPerDare: 10,
});

/** 2. Vérité ou Action : le joueur choisit vérité (texte) ou action (défi), jugé au vote. */
export const truthOrDare: GameDefinition = {
  ...makeTextGame({
    id: "social-verite-action",
    name: "Vérité ou Action",
    category: "social",
    description: "Choisis une vérité à avouer ou une action à relever ; les autres votent.",
    prompts: TRUTHS.map((t) => ({ ...t, accept: [] })),
    judge: "vote",
    roundDurationSec: 60,
  }),
  // Surcharge : le joueur choisit d'abord vérité ou action
  applyAction(state, action, rng): ActionVerdict {
    const round = state.round!;
    if (action.type === "pick_mode") {
      if (round.currentPlayerId !== action.playerId) return { ok: false, reason: "not_your_turn" };
      const mode = action.payload["mode"];
      if (mode !== "truth" && mode !== "dare") return { ok: false, reason: "invalid_payload" };
      round.data["mode"] = mode;
      if (mode === "dare") {
        const dare = pick(DARES, rng);
        round.data["prompt"] = `Défi : ${dare}`;
        round.data["accept"] = [];
      } else {
        const t = pick(TRUTHS, rng);
        round.data["prompt"] = t.prompt;
        round.data["accept"] = [];
      }
      return { ok: true, effects: [{ type: "mode_picked", payload: { mode } }] };
    }
    if (action.type === "answer") {
      if (round.currentPlayerId !== action.playerId) return { ok: false, reason: "not_your_turn" };
      const text = String(action.payload["text"] ?? "").trim();
      if (!text || text.length > 280) return { ok: false, reason: "invalid_payload" };
      round.data["lastAnswer"] = text;
      return {
        ok: true,
        effects: [
          { type: "answered", payload: { playerId: action.playerId, text } },
          { type: "awaiting_votes", payload: {} },
        ],
      };
    }
    if (action.type === "vote") {
      if (action.playerId === round.currentPlayerId) return { ok: false, reason: "invalid_payload" };
      const votes = (round.data["votes"] as Record<string, string[]>) ?? {};
      votes[action.playerId] = [action.payload["approve"] === true ? "yes" : "no"];
      round.data["votes"] = votes;
      const others = state.players.filter((p) => p.role === "human" && p.id !== round.currentPlayerId);
      const yes = Object.values(votes).filter((v) => v[0] === "yes").length;
      const effects: GameEvent[] = [{ type: "voted", payload: { playerId: action.playerId } }];
      if (others.length > 0 && Object.keys(votes).length >= others.length) {
        if (yes > others.length / 2) {
          effects.push({ type: "score", payload: { playerId: round.currentPlayerId!, delta: 10 } });
        }
        effects.push({ type: "round_end", payload: {} });
      }
      return { ok: true, effects };
    }
    return { ok: false, reason: "invalid_payload" };
  },
  applyEvent: scoreEvent,
  createRound(state, roundNumber, rng): RoundState {
    const players = state.players.filter((p) => p.role === "human" || p.role === "bot");
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "pick",
      currentPlayerId: target,
      data: { totalRounds: 10, votes: {}, mode: null },
      startedAt: Date.now(),
      endsAt: Date.now() + 90_000,
    };
  },
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    if (round.phase === "pick" && !round.data["mode"]) {
      return { id: uuidFromRng(rng), playerId: bot.id, type: "pick_mode", payload: { mode: rng() < 0.5 ? "truth" : "dare" }, round: round.roundNumber, ts: Date.now() };
    }
    if (round.phase === "answer" || round.data["mode"]) {
      return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { text: "Ma réponse de bot !" }, round: round.roundNumber, ts: Date.now() };
    }
    return null;
  },
  botMaySkip: () => true,
};

/** 3. Question flash : réponse écrite rapide, jugée au vote. */
export const flashQuestion: GameDefinition = makeTextGame({
  id: "social-question-flash",
  name: "Question flash",
  category: "social",
  description: "Une question rapide, réponds en texte libre ; les autres votent si c'est bon.",
  prompts: FLASH_QUESTIONS,
  judge: "vote",
  roundDurationSec: 30,
});

/** 4. Défi express : action chronométrée, réussite = points. */
export const expressDare: GameDefinition = {
  id: "social-defi-express",
  name: "Défi express",
  category: "social",
  description: "Un défi tombe, tu as peu de temps pour le réussir (action « fait »).",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "timed",
  defaultRounds: 8,
  roundDurationSec: 20,
  createRound(state, roundNumber, rng): RoundState {
    const used = new Set<number>();
    for (const h of state.history) {
      const i = h.data["taskIndex"] as number;
      if (typeof i === "number") used.add(i);
    }
    const avail = COLLECTIVE_TASKS.map((_, i) => i).filter((i) => !used.has(i));
    const pool = avail.length ? avail : COLLECTIVE_TASKS.map((_, i) => i);
    const taskIndex = pick(pool, rng);
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "dare",
      currentPlayerId: target,
      data: { totalRounds: 8, taskIndex, task: COLLECTIVE_TASKS[taskIndex], done: false },
      startedAt: Date.now(),
      endsAt: Date.now() + 20_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return { ok: false, reason: "not_your_turn" };
    if (round.data["done"] === true) return { ok: false, reason: "round_over" };
    if (action.type === "done") {
      round.data["done"] = true;
      return { ok: true, effects: [{ type: "score", payload: { playerId: action.playerId, delta: 15 } }, { type: "round_end", payload: {} }] };
    }
    if (action.type === "skip") {
      round.data["done"] = true;
      return { ok: true, effects: [{ type: "round_end", payload: {} }] };
    }
    return { ok: false, reason: "invalid_payload" };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id || round.data["done"] === true) return null;
    const diff = bot.botDifficulty ?? 5;
    return { id: uuidFromRng(rng), playerId: bot.id, type: rng() < pCorrect(diff) ? "done" : "skip", payload: {}, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => true,
};

/** 5. Qui de nous : tout le monde vote pour le joueur qui correspond le mieux à la question. */
export const whoOfUs: GameDefinition = {
  id: "social-qui-de-nous",
  name: "Qui de nous",
  category: "social",
  description: "« Qui de nous est le plus... ? » — tout le monde vote pour un joueur.",
  minPlayers: 2,
  maxPlayers: 8,
  inputType: "choice",
  defaultRounds: 7,
  roundDurationSec: 30,
  createRound(state, roundNumber, rng): RoundState {
    const used = new Set<number>();
    for (const h of state.history) {
      const i = h.data["qIndex"] as number;
      if (typeof i === "number") used.add(i);
    }
    const avail = WHO_QUESTIONS.map((_, i) => i).filter((i) => !used.has(i));
    const pool = avail.length ? avail : WHO_QUESTIONS.map((_, i) => i);
    const qIndex = pick(pool, rng);
    const q = WHO_QUESTIONS[qIndex];
    return {
      roundNumber,
      phase: "vote",
      data: {
        totalRounds: 7,
        qIndex,
        question: q.q,
        choices: shuffle(state.players.map((p) => p.id), rng),
        votes: {} as Record<string, string>,
      },
      startedAt: Date.now(),
      endsAt: Date.now() + 30_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type !== "vote") return { ok: false, reason: "invalid_payload" };
    const target = String(action.payload["target"] ?? "");
    if (!(round.data["choices"] as string[]).includes(target)) return { ok: false, reason: "invalid_payload" };
    const votes = round.data["votes"] as Record<string, string>;
    if (votes[action.playerId]) return { ok: false, reason: "invalid_payload" };
    votes[action.playerId] = target;
    const voters = state.players.filter((p) => p.role === "human");
    const effects: GameEvent[] = [{ type: "voted", payload: { playerId: action.playerId, target } }];
    if (Object.keys(votes).length >= voters.length) {
      // Comptage : majorité gagne 10 points
      const count: Record<string, number> = {};
      for (const t of Object.values(votes)) count[t] = (count[t] ?? 0) + 1;
      const winner = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
      effects.push({ type: "score", payload: { playerId: winner, delta: 10 } });
      effects.push({ type: "round_end", payload: {} });
    }
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round) return null;
    const votes = round.data["votes"] as Record<string, string>;
    if (votes[bot.id]) return null;
    const choices = round.data["choices"] as string[];
    return { id: uuidFromRng(rng), playerId: bot.id, type: "vote", payload: { target: pick(choices, rng) }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 6. Duo complice : un indice est donné, le partenaire doit deviner le mot. */
export const accompliceDuo: GameDefinition = {
  id: "social-duo-complice",
  name: "Duo complice",
  category: "social",
  description: "Par paires : l'un donne un indice, l'autre tente de deviner le mot secret.",
  minPlayers: 2,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 8,
  roundDurationSec: 45,
  createRound(state, roundNumber, rng): RoundState {
    const used = new Set<number>();
    for (const h of state.history) {
      const i = h.data["wordIndex"] as number;
      if (typeof i === "number") used.add(i);
    }
    const avail = COMPLICE_WORDS.map((_, i) => i).filter((i) => !used.has(i));
    const pool = avail.length ? avail : COMPLICE_WORDS.map((_, i) => i);
    const wordIndex = pick(pool, rng);
    const w = COMPLICE_WORDS[wordIndex];
    const humans = state.players.filter((p) => p.role === "human" || p.role === "bot");
    // duo : joueur pair (donneur) et impair (devineur) alternent
    const pair = humans.length >= 2 ? [humans[(roundNumber * 2) % humans.length], humans[(roundNumber * 2 + 1) % humans.length]] : [humans[0], humans[0]];
    return {
      roundNumber,
      phase: "hint",
      currentPlayerId: pair[0]?.id,
      data: {
        totalRounds: 8,
        wordIndex,
        word: w.word,
        hint: w.hint,
        accept: w.accept,
        guesser: pair[1]?.id,
        phase2: false,
      },
      startedAt: Date.now(),
      endsAt: Date.now() + 45_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type === "hint") {
      if (round.currentPlayerId !== action.playerId) return { ok: false, reason: "not_your_turn" };
      const text = String(action.payload["text"] ?? "").trim();
      if (!text || text.length > 120) return { ok: false, reason: "invalid_payload" };
      round.data["givenHint"] = text;
      round.currentPlayerId = round.data["guesser"] as string;
      round.phase = "guess";
      return { ok: true, effects: [{ type: "hint_given", payload: { text } }] };
    }
    if (action.type === "guess") {
      if (round.currentPlayerId !== action.playerId) return { ok: false, reason: "not_your_turn" };
      const text = String(action.payload["text"] ?? "").trim().toLowerCase();
      if (!text) return { ok: false, reason: "invalid_payload" };
      const accept = (round.data["accept"] as string[]).map((a) => a.toLowerCase());
      const word = String(round.data["word"]).toLowerCase();
      const okGuess = accept.includes(text) || word === text;
      const effects: GameEvent[] = [{ type: "guessed", payload: { playerId: action.playerId, text, correct: okGuess } }];
      if (okGuess) {
        effects.push({ type: "score", payload: { playerId: action.playerId, delta: 10 } });
        effects.push({ type: "score", payload: { playerId: (state.round!.data["guesser"] as string) === action.playerId ? (round.currentPlayerId ?? action.playerId) : action.playerId, delta: 0 } });
        effects.push({ type: "round_end", payload: {} });
      } else {
        effects.push({ type: "round_end", payload: {} });
      }
      return { ok: true, effects };
    }
    return { ok: false, reason: "invalid_payload" };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    if (round.phase === "hint") {
      return { id: uuidFromRng(rng), playerId: bot.id, type: "hint", payload: { text: String(round.data["hint"]) }, round: round.roundNumber, ts: Date.now() };
    }
    const diff = bot.botDifficulty ?? 5;
    const accept = round.data["accept"] as string[];
    const text = rng() < pCorrect(diff) ? accept[0] : "???";
    return { id: uuidFromRng(rng), playerId: bot.id, type: "guess", payload: { text }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 7. Défi collectif : tout le monde doit réussir en même temps. */
export const collectiveDare: GameDefinition = {
  id: "social-defi-collectif",
  name: "Défi collectif",
  category: "social",
  description: "Un défi pour tout le monde : chaque joueur envoie « réussi » ; si tous réussissent, tout le monde marque.",
  minPlayers: 2,
  maxPlayers: 8,
  inputType: "timed",
  defaultRounds: 6,
  roundDurationSec: 25,
  createRound(state, roundNumber, rng): RoundState {
    const used = new Set<number>();
    for (const h of state.history) {
      const i = h.data["taskIndex"] as number;
      if (typeof i === "number") used.add(i);
    }
    const avail = COLLECTIVE_TASKS.map((_, i) => i).filter((i) => !used.has(i));
    const pool = avail.length ? avail : COLLECTIVE_TASKS.map((_, i) => i);
    const taskIndex = pick(pool, rng);
    return {
      roundNumber,
      phase: "go",
      data: { totalRounds: 6, taskIndex, task: COLLECTIVE_TASKS[taskIndex], done: [] as string[] },
      startedAt: Date.now(),
      endsAt: Date.now() + 25_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type !== "done") return { ok: false, reason: "invalid_payload" };
    const done = round.data["done"] as string[];
    if (done.includes(action.playerId)) return { ok: false, reason: "invalid_payload" };
    done.push(action.playerId);
    const humans = state.players.filter((p) => p.role === "human");
    const effects: GameEvent[] = [{ type: "player_done", payload: { playerId: action.playerId } }];
    if (done.length >= humans.length) {
      for (const p of humans) {
        effects.push({ type: "score", payload: { playerId: p.id, delta: 8 } });
      }
      effects.push({ type: "round_end", payload: {} });
    }
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round) return null;
    const done = round.data["done"] as string[];
    if (done.includes(bot.id)) return null;
    const diff = bot.botDifficulty ?? 5;
    if (rng() > pCorrect(diff)) return null; // bot lent parfois
    return { id: uuidFromRng(rng), playerId: bot.id, type: "done", payload: {}, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => true,
};

export const SOCIAL_GAMES: GameDefinition[] = [
  dareRoulette,
  truthOrDare,
  flashQuestion,
  expressDare,
  whoOfUs,
  accompliceDuo,
  collectiveDare,
];
