/** 10 jeux de mots et de langage. */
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
  ANAGRAMS,
  CHAIN_STARTERS,
  FORBIDDEN_TOPICS,
  HANGMAN_WORDS,
  LONGEST_WORD_LETTERS,
  MYSTERY_DEFS,
  RHYME_STEMS,
  STORY_TRIPLES,
  SYNONYMS,
} from "../data/wordsBank";

function scoreEvent(state: GameState, event: GameEvent): void {
  if (event.type === "score") {
    const { playerId, delta } = event.payload as { playerId: string; delta: number };
    const s = state.scores.find((x) => x.playerId === playerId);
    if (s) s.points += delta;
  }
}

function usedIdx(state: GameState): Set<number> {
  const u = new Set<number>();
  for (const h of state.history) {
    const i = h.data["itemIndex"] as number;
    if (typeof i === "number") u.add(i);
  }
  return u;
}
function nextIdx(state: GameState, n: number, rng: Rng): number {
  const u = usedIdx(state);
  const avail = Array.from({ length: n }, (_, i) => i).filter((i) => !u.has(i));
  return pick(avail.length ? avail : Array.from({ length: n }, (_, i) => i), rng);
}

function baseRound(state: GameState, rng: Rng, n: number, rounds: number, durationSec: number, extra: Record<string, unknown>): RoundState {
  const itemIndex = nextIdx(state, n, rng);
  const players = state.players;
  const target = players[(state.history.length + 1) % players.length]?.id ?? players[0].id;
  return {
    roundNumber: state.round?.roundNumber ?? 1,
    phase: "play",
    currentPlayerId: target,
    data: { totalRounds: rounds, itemIndex, ...extra },
    startedAt: Date.now(),
    endsAt: Date.now() + durationSec * 1000,
  };
}

/** 1. Mot le plus long : à partir de 10 lettres, trouver le plus long mot valide (jugé au vote). */
export const longestWord: GameDefinition = {
  id: "words-mot-plus-long",
  name: "Mot le plus long",
  category: "words",
  description: "Avec 10 lettres données, forme le mot le plus long ; les autres votent.",
  minPlayers: 2,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 45,
  createRound(state, roundNumber, rng) {
    const itemIndex = nextIdx(state, LONGEST_WORD_LETTERS.length, rng);
    const letters = LONGEST_WORD_LETTERS[itemIndex];
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "write",
      currentPlayerId: target,
      data: { totalRounds: 6, itemIndex, letters, votes: {} },
      startedAt: Date.now(),
      endsAt: Date.now() + 45_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type === "word") {
      if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
      const w = norm(String(action.payload["word"] ?? ""));
      if (!w || w.length > 20) return fail("invalid_payload");
      // vérifie que seules les lettres données sont utilisées
      const letters = (round.data["letters"] as string[]).map((l) => l.toLowerCase());
      const counts: Record<string, number> = {};
      for (const l of letters) counts[l] = (counts[l] ?? 0) + 1;
      for (const ch of w) {
        if (!counts[ch]) return { ok: false, reason: "invalid_payload" };
        counts[ch]--;
      }
      round.data["lastWord"] = w;
      round.data["lastLen"] = w.length;
      return { ok: true, effects: [{ type: "word_given", payload: { playerId: action.playerId, word: w } }, { type: "awaiting_votes", payload: {} }] };
    }
    if (action.type === "vote") {
      const votes = (round.data["votes"] as Record<string, string>) ?? {};
      votes[action.playerId] = action.payload["approve"] === true ? "yes" : "no";
      round.data["votes"] = votes;
      const others = state.players.filter((p) => p.role === "human" && p.id !== round.currentPlayerId);
      const yes = Object.values(votes).filter((v) => v === "yes").length;
      const effects: GameEvent[] = [{ type: "voted", payload: {} }];
      if (others.length > 0 && Object.keys(votes).length >= others.length) {
        if (yes > others.length / 2) {
          effects.push({ type: "score", payload: { playerId: round.currentPlayerId!, delta: (round.data["lastLen"] as number) * 2 } });
        }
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
    const letters = (round.data["letters"] as string[]).join("");
    return { id: uuidFromRng(rng), playerId: bot.id, type: "word", payload: { word: letters.slice(0, 3 + Math.floor(rng() * 5)) }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 2. Anagramme. */
export const anagram: GameDefinition = {
  id: "words-anagramme",
  name: "Anagramme",
  category: "words",
  description: "Remets les lettres dans le bon ordre.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 8,
  roundDurationSec: 30,
  createRound(state, roundNumber, rng) {
    const itemIndex = nextIdx(state, ANAGRAMS.length, rng);
    const a = ANAGRAMS[itemIndex];
    return baseRound(state, rng, ANAGRAMS.length, 8, 30, { scrambled: a.scrambled, hint: a.hint, accept: [norm(a.solution)] });
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type !== "answer") return fail("invalid_payload");
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    const text = norm(String(action.payload["text"] ?? ""));
    if (!text) return fail("invalid_payload");
    const ok = (round.data["accept"] as string[]).includes(text);
    const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, correct: ok } }];
    if (ok) effects.push({ type: "score", payload: { playerId: action.playerId, delta: 10 } });
    effects.push({ type: "round_end", payload: {} });
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    const diff = bot.botDifficulty ?? 5;
    const accept = round.data["accept"] as string[];
    const text = rng() < pCorrect(diff) ? accept[0] : "xxxx";
    return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { text }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 3. Pendu. */
export const hangman: GameDefinition = {
  id: "words-pendu",
  name: "Pendu",
  category: "words",
  description: "Devine le mot lettre par lettre (6 erreurs max).",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 8,
  roundDurationSec: 60,
  createRound(state, roundNumber, rng) {
    const itemIndex = nextIdx(state, HANGMAN_WORDS.length, rng);
    const h = HANGMAN_WORDS[itemIndex];
    return baseRound(state, rng, HANGMAN_WORDS.length, 8, 60, {
      word: h.word.toLowerCase(),
      hint: h.hint,
      found: [] as string[],
      errors: 0,
      maxErrors: 6,
    });
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    if (action.type === "letter") {
      const l = norm(String(action.payload["letter"] ?? "")).charAt(0);
      if (!/^[a-z]$/.test(l)) return fail("invalid_payload");
      const found = round.data["found"] as string[];
      if (found.includes(l)) return fail("invalid_payload");
      found.push(l);
      const word = round.data["word"] as string;
      const errors = (round.data["errors"] as number) + (word.includes(l) ? 0 : 1);
      round.data["errors"] = errors;
      const solved = [...word].every((c) => found.includes(c));
      const effects: GameEvent[] = [{ type: "letter_tried", payload: { letter: l, hit: word.includes(l) } }];
      if (solved) {
        effects.push({ type: "score", payload: { playerId: action.playerId, delta: 15 } });
        effects.push({ type: "round_end", payload: {} });
      } else if (errors >= (round.data["maxErrors"] as number)) {
        effects.push({ type: "round_end", payload: {} });
      }
      return { ok: true, effects };
    }
    if (action.type === "guess") {
      const text = norm(String(action.payload["text"] ?? ""));
      const word = round.data["word"] as string;
      const effects: GameEvent[] = [{ type: "guessed", payload: { correct: text === word } }];
      if (text === word) {
        effects.push({ type: "score", payload: { playerId: action.playerId, delta: 15 } });
      }
      effects.push({ type: "round_end", payload: {} });
      return { ok: true, effects };
    }
    return fail("invalid_payload");
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    const diff = bot.botDifficulty ?? 5;
    const word = round.data["word"] as string;
    const found = round.data["found"] as string[];
    if (diff >= 8 && rng() < 0.5) {
      return { id: uuidFromRng(rng), playerId: bot.id, type: "guess", payload: { text: word }, round: round.roundNumber, ts: Date.now() };
    }
    const remaining = [...new Set(word)].filter((c) => !found.includes(c));
    const letter = remaining.length ? remaining[Math.floor(rng() * remaining.length)] : "e";
    return { id: uuidFromRng(rng), playerId: bot.id, type: "letter", payload: { letter }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 4. Cadavre exquis : chacun écrit un morceau de phrase à l'aveugle. */
export const exquisiteCorpse: GameDefinition = {
  id: "words-cadavre-exquis",
  name: "Cadavre exquis",
  category: "words",
  description: "Chacun ajoute un mot à la phrase sans voir le mot précédent.",
  minPlayers: 2,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 30,
  createRound(state, roundNumber, rng) {
    const players = state.players;
    const order = shuffle(players.map((p) => p.id), rng);
    return {
      roundNumber,
      phase: "write",
      currentPlayerId: order[0],
      data: { totalRounds: 6, sentence: [] as string[], order, idx: 0 },
      startedAt: Date.now(),
      endsAt: Date.now() + 30_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type !== "word") return fail("invalid_payload");
    const order = round.data["order"] as string[];
    const idx = round.data["idx"] as number;
    if (action.playerId !== order[idx]) return fail("not_your_turn");
    const w = norm(String(action.payload["word"] ?? "")).replace(/ /g, "");
    if (!w || w.length > 30) return fail("invalid_payload");
    (round.data["sentence"] as string[]).push(w);
    round.data["idx"] = idx + 1;
    const effects: GameEvent[] = [{ type: "word_added", payload: { playerId: action.playerId, word: w } }];
    if (idx + 1 >= order.length) {
      for (const pid of order) effects.push({ type: "score", payload: { playerId: pid, delta: 5 } });
      effects.push({ type: "round_end", payload: {} });
    } else {
      round.currentPlayerId = order[idx + 1];
    }
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round) return null;
    const order = round.data["order"] as string[];
    const idx = round.data["idx"] as number;
    if (bot.id !== order[idx]) return null;
    const words = ["chat", "soleil", "vite", "rêve", "musique", "orage", "livre", "pizza"];
    return { id: uuidFromRng(rng), playerId: bot.id, type: "word", payload: { word: pick(words, rng) }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 5. Rime : trouve un mot qui rime. */
export const rhyme: GameDefinition = {
  id: "words-rime",
  name: "Rime",
  category: "words",
  description: "Donne un mot qui rime avec le mot donné.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 20,
  createRound(state, roundNumber, rng) {
    const itemIndex = nextIdx(state, RHYME_STEMS.length, rng);
    const r = RHYME_STEMS[itemIndex];
    return baseRound(state, rng, RHYME_STEMS.length, 6, 20, { stem: r.stem, accept: r.accept.map(norm) });
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type !== "answer") return fail("invalid_payload");
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    const text = norm(String(action.payload["text"] ?? ""));
    if (!text) return fail("invalid_payload");
    const ok = (round.data["accept"] as string[]).includes(text);
    const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, correct: ok } }];
    if (ok) effects.push({ type: "score", payload: { playerId: action.playerId, delta: 8 } });
    effects.push({ type: "round_end", payload: {} });
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    const diff = bot.botDifficulty ?? 5;
    const accept = round.data["accept"] as string[];
    const text = rng() < pCorrect(diff) && accept.length ? accept[Math.floor(rng() * accept.length)] : "xxxx";
    return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { text }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 6. Chaîne de mots : le mot doit commencer par la dernière lettre du précédent. */
export const wordChain: GameDefinition = {
  id: "words-chaine",
  name: "Chaîne de mots",
  category: "words",
  description: "Chaque mot doit commencer par la dernière lettre du mot précédent.",
  minPlayers: 2,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 8,
  roundDurationSec: 20,
  createRound(state, roundNumber, rng) {
    const starter = CHAIN_STARTERS[roundNumber % CHAIN_STARTERS.length];
    const players = state.players;
    return {
      roundNumber,
      phase: "play",
      currentPlayerId: players[0]?.id,
      data: { totalRounds: 8, lastWord: starter, lastLetter: starter[starter.length - 1].toLowerCase(), chain: [starter] as string[], idx: 0, order: shuffle(players.map((p) => p.id), rng) },
      startedAt: Date.now(),
      endsAt: Date.now() + 20_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type !== "word") return fail("invalid_payload");
    const order = round.data["order"] as string[];
    const idx = round.data["idx"] as number;
    if (action.playerId !== order[idx % order.length]) return fail("not_your_turn");
    const w = norm(String(action.payload["word"] ?? "")).replace(/ /g, "");
    if (!w || w.length < 2 || w.length > 30) return fail("invalid_payload");
    const lastLetter = round.data["lastLetter"] as string;
    if (w[0] !== lastLetter) return fail("invalid_payload");
    const chain = round.data["chain"] as string[];
    if (chain.includes(w)) return fail("invalid_payload");
    chain.push(w);
    round.data["lastLetter"] = w[w.length - 1];
    round.data["idx"] = idx + 1;
    round.currentPlayerId = order[(idx + 1) % order.length];
    const effects: GameEvent[] = [
      { type: "word_added", payload: { playerId: action.playerId, word: w } },
      { type: "score", payload: { playerId: action.playerId, delta: w.length } },
    ];
    if (chain.length >= 2 + order.length * 2) effects.push({ type: "round_end", payload: {} });
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round) return null;
    const order = round.data["order"] as string[];
    const idx = round.data["idx"] as number;
    if (bot.id !== order[idx % order.length]) return null;
    const lastLetter = round.data["lastLetter"] as string;
    const chain = round.data["chain"] as string[];
    const candidates = ["chat", "table", "elephant", "train", "route", "lac", "mer", "riz", "stylo", "nuage", "livre", "porte"].filter(
      (w) => w[0] === lastLetter && !chain.includes(w)
    );
    if (!candidates.length) return null;
    return { id: uuidFromRng(rng), playerId: bot.id, type: "word", payload: { word: pick(candidates, rng) }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => true,
};

/** 7. Mot mystère (devinette). */
export const mysteryWord: GameDefinition = {
  id: "words-mot-mystere",
  name: "Mot mystère",
  category: "words",
  description: "Une définition, un mot à trouver.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 30,
  createRound(state, roundNumber, rng) {
    const itemIndex = nextIdx(state, MYSTERY_DEFS.length, rng);
    const m = MYSTERY_DEFS[itemIndex];
    return baseRound(state, rng, MYSTERY_DEFS.length, 6, 30, { prompt: m.def, accept: m.accept.map(norm) });
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type !== "answer") return fail("invalid_payload");
    if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
    const text = norm(String(action.payload["text"] ?? ""));
    const ok = (round.data["accept"] as string[]).includes(text);
    const effects: GameEvent[] = [{ type: "answered", payload: { playerId: action.playerId, correct: ok } }];
    if (ok) effects.push({ type: "score", payload: { playerId: action.playerId, delta: 12 } });
    effects.push({ type: "round_end", payload: {} });
    return { ok: true, effects };
  },
  applyEvent: scoreEvent,
  botPlay(state, bot, rng): GameAction | null {
    const round = state.round;
    if (!round || round.currentPlayerId !== bot.id) return null;
    const diff = bot.botDifficulty ?? 5;
    const accept = round.data["accept"] as string[];
    const text = rng() < pCorrect(diff) && accept.length ? accept[0] : "xxxx";
    return { id: uuidFromRng(rng), playerId: bot.id, type: "answer", payload: { text }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 8. Synonyme. */
export const synonym: GameDefinition = {
  id: "words-synonyme",
  name: "Synonyme",
  category: "words",
  description: "Donne un synonyme du mot proposé.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 20,
  createRound(state, roundNumber, rng) {
    const itemIndex = nextIdx(state, SYNONYMS.length, rng);
    const s = SYNONYMS[itemIndex];
    return baseRound(state, rng, SYNONYMS.length, 6, 20, { word: s.word, accept: s.accept.map(norm) });
  },
  applyAction: rhyme.applyAction,
  applyEvent: scoreEvent,
  botPlay: rhyme.botPlay,
  botMaySkip: () => false,
};

/** 9. Mot interdit : décris le sujet sans prononcer le mot interdit (jugé au vote). */
export const forbiddenWord: GameDefinition = {
  id: "words-mot-interdit",
  name: "Mot interdit",
  category: "words",
  description: "Décris le sujet sans utiliser le mot interdit ; les autres votent.",
  minPlayers: 2,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 5,
  roundDurationSec: 45,
  createRound(state, roundNumber, rng) {
    const itemIndex = nextIdx(state, FORBIDDEN_TOPICS.length, rng);
    const t = FORBIDDEN_TOPICS[itemIndex];
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "describe",
      currentPlayerId: target,
      data: { totalRounds: 5, itemIndex, topic: t.topic, forbidden: t.forbidden.map(norm), votes: {} },
      startedAt: Date.now(),
      endsAt: Date.now() + 45_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type === "describe") {
      if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
      const text = String(action.payload["text"] ?? "").trim();
      if (!text || text.length > 280) return fail("invalid_payload");
      const forbidden = round.data["forbidden"] as string[];
      const hit = forbidden.some((f) => norm(text).includes(f));
      round.data["lastText"] = text;
      return {
        ok: true,
        effects: [
          { type: "described", payload: { playerId: action.playerId, text, broke: hit } },
          { type: "awaiting_votes", payload: {} },
        ],
      };
    }
    if (action.type === "vote") {
      const votes = (round.data["votes"] as Record<string, string>) ?? {};
      votes[action.playerId] = action.payload["approve"] === true ? "yes" : "no";
      round.data["votes"] = votes;
      const others = state.players.filter((p) => p.role === "human" && p.id !== round.currentPlayerId);
      const yes = Object.values(votes).filter((v) => v === "yes").length;
      const effects: GameEvent[] = [{ type: "voted", payload: {} }];
      if (others.length > 0 && Object.keys(votes).length >= others.length) {
        if (yes > others.length / 2) effects.push({ type: "score", payload: { playerId: round.currentPlayerId!, delta: 12 } });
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
    return { id: uuidFromRng(rng), playerId: bot.id, type: "describe", payload: { text: `Je décris : ${round.data["topic"]} sans dire le mot` }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

/** 10. Story à 3 mots : écris une mini-histoire avec 3 mots imposés. */
export const threeWordStory: GameDefinition = {
  id: "words-story-3-mots",
  name: "Story à 3 mots",
  category: "words",
  description: "Raconte une histoire absurde en utilisant les 3 mots imposés.",
  minPlayers: 1,
  maxPlayers: 8,
  inputType: "text",
  defaultRounds: 6,
  roundDurationSec: 60,
  createRound(state, roundNumber, rng) {
    const triple = STORY_TRIPLES[roundNumber % STORY_TRIPLES.length];
    const players = state.players;
    const target = players[roundNumber % players.length]?.id ?? players[0].id;
    return {
      roundNumber,
      phase: "write",
      currentPlayerId: target,
      data: { totalRounds: 6, words: triple, votes: {} },
      startedAt: Date.now(),
      endsAt: Date.now() + 60_000,
    };
  },
  applyAction(state, action): ActionVerdict {
    const round = state.round!;
    if (action.type === "story") {
      if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
      const text = String(action.payload["text"] ?? "").trim();
      if (text.length < 20 || text.length > 500) return fail("invalid_payload");
      const words = round.data["words"] as string[];
      const lower = norm(text);
      const allUsed = words.every((w) => lower.includes(norm(w)));
      round.data["lastStory"] = text;
      return {
        ok: true,
        effects: [
          { type: "story_given", payload: { playerId: action.playerId, text, allUsed } },
          { type: "awaiting_votes", payload: {} },
        ],
      };
    }
    if (action.type === "vote") {
      const votes = (round.data["votes"] as Record<string, string>) ?? {};
      votes[action.playerId] = action.payload["approve"] === true ? "yes" : "no";
      round.data["votes"] = votes;
      const others = state.players.filter((p) => p.role === "human" && p.id !== round.currentPlayerId);
      const yes = Object.values(votes).filter((v) => v === "yes").length;
      const effects: GameEvent[] = [{ type: "voted", payload: {} }];
      if (others.length > 0 && Object.keys(votes).length >= others.length) {
        if (yes > others.length / 2) effects.push({ type: "score", payload: { playerId: round.currentPlayerId!, delta: 12 } });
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
    const words = round.data["words"] as string[];
    return { id: uuidFromRng(rng), playerId: bot.id, type: "story", payload: { text: `Il était une fois un ${words[0]} qui mangeait une ${words[1]} le ${words[2]}.` }, round: round.roundNumber, ts: Date.now() };
  },
  botMaySkip: () => false,
};

export const WORDS_GAMES: GameDefinition[] = [
  longestWord,
  anagram,
  hangman,
  exquisiteCorpse,
  rhyme,
  wordChain,
  mysteryWord,
  synonym,
  forbiddenWord,
  threeWordStory,
];
