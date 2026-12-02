/**
 * Fabriques de jeux pour Junto : helpers pour construire rapidement
 * des GameDefinition cohérents sans répéter la mécanique moteur à chaque jeu.
 */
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
} from "../game-engine/types";
import { pCorrect } from "../game-engine/botLevels";

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(arr: T[], rng: Rng): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function points(state: GameState, id: string): number {
  return state.scores.find((s) => s.playerId === id)?.points ?? 0;
}

/** Verdict d'erreur. */
export function fail(reason: "invalid_payload" | "round_over" | "not_your_turn" | "game_over" | "stale_round"): ActionVerdict {
  return { ok: false, reason };
}

/**
 * Fabrique d'un jeu à choix multiples (QCM).
 * Données : liste de questions {q, choices[], answer(index), points}.
 */
export function makeQuizGame(def: {
  id: string;
  name: string;
  category: GameDefinition["category"];
  description: string;
  questions: { q: string; choices: string[]; answer: number; points?: number }[];
  maxPlayers?: number;
  roundDurationSec?: number;
}): GameDefinition {
  const { questions } = def;
  const totalRounds = Math.max(1, Math.min(10, questions.length));
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    description: def.description,
    minPlayers: 1,
    maxPlayers: def.maxPlayers ?? 8,
    inputType: "choice",
    defaultRounds: totalRounds,
    roundDurationSec: def.roundDurationSec ?? 30,
    createRound(state, roundNumber, rng): RoundState {
      const used = new Set<number>();
      for (const h of state.history) {
        const idx = h.data["questionIndex"] as number;
        if (typeof idx === "number") used.add(idx);
      }
      const available = questions
        .map((_, i) => i)
        .filter((i) => !used.has(i));
      const pool = available.length > 0 ? available : questions.map((_, i) => i);
      const questionIndex = pick(pool, rng);
      const q = questions[questionIndex];
      const order = shuffle(q.choices.map((_, i) => i), rng);
      return {
        roundNumber,
        phase: "question",
        data: {
          totalRounds,
          questionIndex,
          question: q.q,
          choices: order.map((i) => q.choices[i]),
          correctOriginalIndex: order.indexOf(q.answer),
          points: q.points ?? 10,
          answered: [] as string[],
        },
        startedAt: Date.now(),
        endsAt: Date.now() + (def.roundDurationSec ?? 30) * 1000,
      };
    },
    applyAction(state, action, _rng): ActionVerdict {
      const round = state.round!;
      if (action.type !== "answer") return fail("invalid_payload");
      const choice = action.payload["choice"];
      if (typeof choice !== "number" || choice < 0 || choice >= (round.data["choices"] as string[]).length) {
        return fail("invalid_payload");
      }
      const answered = round.data["answered"] as string[];
      if (answered.includes(action.playerId)) return fail("invalid_payload");
      answered.push(action.playerId);
      const correct = choice === (round.data["correctOriginalIndex"] as number);
      const effects: GameEvent[] = [
        { type: "answered", payload: { playerId: action.playerId, choice, correct } },
      ];
      if (correct) {
        effects.push({
          type: "score",
          payload: { playerId: action.playerId, delta: round.data["points"] as number },
        });
      }
      // Tous les joueurs humains connectés ont répondu -> fin de manche anticipée
      const humans = state.players.filter((p) => p.role === "human");
      if (answered.length >= humans.length) {
        effects.push({ type: "round_end", payload: {} });
      }
      return { ok: true, effects };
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
      const answered = round.data["answered"] as string[];
      if (answered.includes(bot.id)) return null;
      // La difficulté du bot = probabilité de trouver la bonne réponse.
      // Raté = on élimine la bonne réponse (un bot qui se trompe ne tombe pas juste par hasard).
      const correctIdx = round.data["correctOriginalIndex"] as number;
      const nChoices = (round.data["choices"] as string[]).length;
      let choice: number;
      if (rng() < pCorrect(bot.botDifficulty)) {
        choice = correctIdx;
      } else {
        const wrong = Array.from({ length: nChoices }, (_, i) => i).filter((i) => i !== correctIdx);
        choice = wrong[Math.floor(rng() * wrong.length)];
      }
      return {
        id: uuidFromRng(rng),
        playerId: bot.id,
        type: "answer",
        payload: { choice },
        round: round.roundNumber,
        ts: Date.now(),
      };
    },
    botMaySkip: () => false,
  };
}

/**
 * Fabrique d'un jeu à réponse texte avec validation automatique par
 * correspondance exacte (insensible à la casse/espaces) ou par vote des pairs.
 */
export function makeTextGame(def: {
  id: string;
  name: string;
  category: GameDefinition["category"];
  description: string;
  inputType?: GameDefinition["inputType"];
  prompts: { prompt: string; accept: string[]; points?: number }[];
  maxPlayers?: number;
  roundDurationSec?: number;
  /** "auto" = validation exacte, "vote" = les autres joueurs votent. */
  judge: "auto" | "vote";
}): GameDefinition {
  const { prompts } = def;
  const totalRounds = Math.max(1, Math.min(10, prompts.length));
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    description: def.description,
    minPlayers: def.judge === "vote" ? 2 : 1,
    maxPlayers: def.maxPlayers ?? 8,
    inputType: def.inputType ?? "text",
    defaultRounds: totalRounds,
    roundDurationSec: def.roundDurationSec ?? 45,
    createRound(state, roundNumber, rng): RoundState {
      const used = new Set<number>();
      for (const h of state.history) {
        const idx = h.data["promptIndex"] as number;
        if (typeof idx === "number") used.add(idx);
      }
      const available = prompts.map((_, i) => i).filter((i) => !used.has(i));
      const pool = available.length > 0 ? available : prompts.map((_, i) => i);
      const promptIndex = pick(pool, rng);
      const p = prompts[promptIndex];
      const askedTo = shuffle(
        state.players.filter((pl) => pl.role === "human" || pl.role === "bot").map((pl) => pl.id),
        rng
      )[0];
      return {
        roundNumber,
        phase: "answer",
        currentPlayerId: askedTo,
        data: {
          totalRounds,
          promptIndex,
          prompt: p.prompt,
          accept: p.accept,
          points: p.points ?? 10,
          answered: [] as string[],
          votes: {} as Record<string, string[]>,
        },
        startedAt: Date.now(),
        endsAt: Date.now() + (def.roundDurationSec ?? 45) * 1000,
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (action.type === "answer") {
        if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
        const text = String(action.payload["text"] ?? "").trim();
        if (!text || text.length > 280) return fail("invalid_payload");
        const answered = round.data["answered"] as string[];
        if (answered.includes(action.playerId)) return fail("invalid_payload");
        answered.push(action.playerId);
        const accept = (round.data["accept"] as string[]).map((a) => norm(a));
        const correct = def.judge === "auto" && accept.includes(norm(text));
        const effects: GameEvent[] = [
          { type: "answered", payload: { playerId: action.playerId, text, correct: def.judge === "auto" ? correct : null } },
        ];
        if (correct) {
          effects.push({ type: "score", payload: { playerId: action.playerId, delta: round.data["points"] as number } });
          effects.push({ type: "round_end", payload: {} });
        } else if (def.judge === "vote") {
          effects.push({ type: "awaiting_votes", payload: { text } });
        } else {
          effects.push({ type: "round_end", payload: {} });
        }
        return { ok: true, effects };
      }
      if (action.type === "vote" && def.judge === "vote") {
        const text = round.data["lastAnswer"] as string | undefined;
        if (!text) return fail("invalid_payload");
        if (action.playerId === round.currentPlayerId) return fail("invalid_payload");
        const votes = round.data["votes"] as Record<string, string[]>;
        votes[action.playerId] = [String(action.payload["approve"] === true ? "yes" : "no")];
        const humans = state.players.filter((p) => p.role === "human" && p.id !== round.currentPlayerId);
        const yes = Object.values(votes).filter((v) => v[0] === "yes").length;
        const effects: GameEvent[] = [{ type: "voted", payload: { playerId: action.playerId, approve: action.payload["approve"] === true } }];
        if (humans.length > 0 && Object.keys(votes).length >= humans.length) {
          if (yes > humans.length / 2) {
            effects.push({ type: "score", payload: { playerId: round.currentPlayerId!, delta: round.data["points"] as number } });
          }
          effects.push({ type: "round_end", payload: {} });
        }
        return { ok: true, effects };
      }
      return fail("invalid_payload");
    },
    applyEvent(state, event): void {
      if (event.type === "answered" && event.payload["text"]) {
        state.round!.data["lastAnswer"] = event.payload["text"];
      }
      if (event.type === "score") {
        const { playerId, delta } = event.payload as { playerId: string; delta: number };
        const s = state.scores.find((x) => x.playerId === playerId);
        if (s) s.points += delta;
      }
    },
    botPlay(state, bot, rng): GameAction | null {
      const round = state.round;
      if (!round || round.currentPlayerId !== bot.id) return null;
      const answered = round.data["answered"] as string[];
      if (answered.includes(bot.id)) return null;
      const accept = round.data["accept"] as string[];
      // Difficulté = probabilité de donner une réponse acceptée en mode auto
      const text =
        def.judge === "auto" && rng() < pCorrect(bot.botDifficulty)
          ? accept[Math.floor(rng() * accept.length)]
          : `réponse du bot ${bot.name}`;
      return {
        id: uuidFromRng(rng),
        playerId: bot.id,
        type: "answer",
        payload: { text },
        round: round.roundNumber,
        ts: Date.now(),
      };
    },
    botMaySkip: () => false,
  };
}

export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Fabrique d'un jeu de type "défi social" : le joueur actif choisit de faire ou passer. */
export function makeDareGame(def: {
  id: string;
  name: string;
  description: string;
  dares: string[];
  pointsPerDare?: number;
  maxPlayers?: number;
}): GameDefinition {
  const { dares } = def;
  return {
    id: def.id,
    name: def.name,
    category: "social",
    description: def.description,
    minPlayers: 2,
    maxPlayers: def.maxPlayers ?? 8,
    inputType: "turn",
    defaultRounds: Math.min(10, dares.length),
    roundDurationSec: 60,
    createRound(state, roundNumber, rng): RoundState {
      const used = new Set<number>();
      for (const h of state.history) {
        const idx = h.data["dareIndex"] as number;
        if (typeof idx === "number") used.add(idx);
      }
      const available = dares.map((_, i) => i).filter((i) => !used.has(i));
      const pool = available.length > 0 ? available : dares.map((_, i) => i);
      const dareIndex = pick(pool, rng);
      const players = state.players.filter((p) => p.role === "human" || p.role === "bot");
      const target = players[roundNumber % players.length]?.id ?? players[0].id;
      return {
        roundNumber,
        phase: "dare",
        currentPlayerId: target,
        data: {
          totalRounds: Math.min(10, dares.length),
          dareIndex,
          dare: dares[dareIndex],
          done: false,
        },
        startedAt: Date.now(),
        endsAt: Date.now() + 60_000,
      };
    },
    applyAction(state, action): ActionVerdict {
      const round = state.round!;
      if (round.currentPlayerId !== action.playerId) return fail("not_your_turn");
      if (round.data["done"] === true) return fail("round_over");
      if (action.type === "do") {
        round.data["done"] = true;
        return {
          ok: true,
          effects: [
            { type: "dare_done", payload: { playerId: action.playerId } },
            { type: "score", payload: { playerId: action.playerId, delta: def.pointsPerDare ?? 10 } },
            { type: "round_end", payload: {} },
          ],
        };
      }
      if (action.type === "skip") {
        round.data["done"] = true;
        return { ok: true, effects: [{ type: "dare_skipped", payload: { playerId: action.playerId } }, { type: "round_end", payload: {} }] };
      }
      return fail("invalid_payload");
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
      if (!round || round.currentPlayerId !== bot.id) return null;
      if (round.data["done"] === true) return null;
      // Un bot de difficulté élevée ose plus souvent le défi
      const type = rng() < pCorrect(bot.botDifficulty) ? "do" : "skip";
      return { id: uuidFromRng(rng), playerId: bot.id, type, payload: {}, round: round.roundNumber, ts: Date.now() };
    },
    botMaySkip: () => true,
  };
}
