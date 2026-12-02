/**
 * Niveaux de difficulté des bots (1..10), partagés par tous les jeux.
 * 1 = vraiment très faible, 10 = très fort / quasi imbattable, avec
 * plusieurs paliers entre les deux.
 */

export interface BotLevel {
  level: number;
  name: string;
  /** libellé court pour l'UI */
  tag: string;
}

export const BOT_LEVELS: BotLevel[] = [
  { level: 1, name: "Nul", tag: "😵" },
  { level: 2, name: "Très faible", tag: "🐌" },
  { level: 3, name: "Faible", tag: "🙂" },
  { level: 4, name: "Facile", tag: "🙂" },
  { level: 5, name: "Moyen", tag: "😐" },
  { level: 6, name: "Correct", tag: "😏" },
  { level: 7, name: "Bon", tag: "😎" },
  { level: 8, name: "Fort", tag: "🔥" },
  { level: 9, name: "Très fort", tag: "⚡" },
  { level: 10, name: "Imbattable", tag: "👑" },
];

/** Ramène une difficulté quelconque dans [1, 10]. */
export function clampDifficulty(d: number | undefined | null): number {
  const n = Math.round(Number(d ?? 5));
  if (!Number.isFinite(n)) return 5;
  return Math.max(1, Math.min(10, n));
}

export function botLevel(d: number | undefined | null): BotLevel {
  return BOT_LEVELS[clampDifficulty(d) - 1];
}

export function botLevelName(d: number | undefined | null): string {
  return botLevel(d).name;
}

/**
 * Probabilité que le bot trouve la bonne réponse (QCM, texte, mémoire…).
 * Courbe non linéaire : niveau 1 ≈ 5 %, niveau 5 ≈ 36 %, niveau 10 ≈ 98 %.
 */
export function pCorrect(d: number | undefined | null): number {
  const x = clampDifficulty(d) / 10;
  return 0.02 + 0.96 * Math.pow(x, 1.5);
}

/**
 * Probabilité que le bot fasse une grosse bêtise (mauvais coup arcade,
 * mauvaise direction…) à une décision donnée. Niveau 1 ≈ 90 %, 10 = 0 %.
 */
export function blunderChance(d: number | undefined | null): number {
  return (10 - clampDifficulty(d)) / 10;
}

/** Fenêtre de réaction (distance d'anticipation) pour les bots arcade. */
export function reactWindow(d: number | undefined | null): number {
  return 50 + clampDifficulty(d) * 14; // 64 .. 190
}
