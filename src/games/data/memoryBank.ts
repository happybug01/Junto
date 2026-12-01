/** Banque de données pour les jeux de mémoire/observation (contenu original). */

export const COLOR_PALETTE = ["🔴", "🟡", "🟢", "🔵", "🟣", "🟠"];

export const SYMBOL_SET = ["⭐", "❤️", "🔥", "💧", "🌙", "⚡", "🍀", "🎵"];

export function makeColorSequence(rng: () => number, length: number): string[] {
  const seq: string[] = [];
  for (let i = 0; i < length; i++) seq.push(COLOR_PALETTE[Math.floor(rng() * COLOR_PALETTE.length)]);
  return seq;
}

export function makeSymbolSequence(rng: () => number, length: number): string[] {
  const seq: string[] = [];
  for (let i = 0; i < length; i++) seq.push(SYMBOL_SET[Math.floor(rng() * SYMBOL_SET.length)]);
  return seq;
}

export const MEMORY_DIGITS: { digits: string; question: string }[] = [
  { digits: "4 7 2 9 1", question: "Quel est le 3e chiffre ?" },
  { digits: "8 3 5 0 6", question: "Quel est le dernier chiffre ?" },
  { digits: "1 9 4 7", question: "Quel est le premier chiffre ?" },
];

export const OBSERVE_MOTIFS: { grid: string[]; changedIndex: number; correct: string }[] = [
  {
    grid: ["🔴", "🔴", "🔴", "🔴", "🔵", "🔴", "🔴", "🔴", "🔴"],
    changedIndex: 4,
    correct: "🔵",
  },
  {
    grid: ["🍎", "🍎", "🍌", "🍎", "🍎", "🍎", "🍎", "🍎", "🍎"],
    changedIndex: 2,
    correct: "🍌",
  },
];
