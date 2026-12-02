/** Agrégation du catalogue Junto : 50 jeux originaux et jouables. */
import { GameDefinition, GameCategory } from "../../game-engine/types";
import { QUIZ_GAMES } from "./quiz";
import { SOCIAL_GAMES } from "./social";
import { LOGIC_GAMES } from "./logic";
import { WORDS_GAMES } from "./words";
import { MEMORY_GAMES } from "./memory";
import { REFLEX_GAMES } from "./reflex";
import { ARCADE_GAMES } from "../arcade";
import { ARCADE_VARIANTS } from "../arcade/variants";
import { ARCADE_VARIANTS3 } from "../arcade/variants3";

export const CATALOG: GameDefinition[] = [
  ...ARCADE_GAMES, // 4 (vrais jeux 2D/3D temps réel)
  ...ARCADE_VARIANTS, // 60 variantes arcade 2D/3D paramétrées
  ...ARCADE_VARIANTS3, // 30 variantes (racer3d, simon2d, mines)
  ...SOCIAL_GAMES, // 7
  ...QUIZ_GAMES, // 12
  ...LOGIC_GAMES, // 11
  ...WORDS_GAMES, // 10
  ...MEMORY_GAMES, // 7
  ...REFLEX_GAMES, // 3
];

const byId = new Map(CATALOG.map((g) => [g.id, g]));

export function getGame(id: string): GameDefinition {
  const g = byId.get(id);
  if (!g) throw new Error(`Jeu inconnu: ${id}`);
  return g;
}

export function listGames(category?: GameCategory): GameDefinition[] {
  return category ? CATALOG.filter((g) => g.category === category) : CATALOG;
}

export const CATEGORY_LABELS: Record<GameCategory, string> = {
  arcade: "🕹️ Arcade 2D/3D",
  social: "Jeux sociaux",
  quiz: "Quiz & culture",
  logic: "Logique & puzzles",
  words: "Mots & langage",
  memory: "Mémoire & observation",
  reflex: "Réflexes & rapidité",
};

/** Vérifie l'intégrité du catalogue (appelé dans les tests). */
export function validateCatalog(): { count: number; perCategory: Record<string, number>; ids: string[] } {
  const ids = CATALOG.map((g) => g.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) throw new Error(`Ids de jeux en double: ${dupes.join(", ")}`);
  const perCategory: Record<string, number> = {};
  for (const g of CATALOG) perCategory[g.category] = (perCategory[g.category] ?? 0) + 1;
  for (const g of CATALOG) {
    if (!g.name || !g.description) throw new Error(`Jeu mal défini: ${g.id}`);
    if (g.minPlayers < 1 || g.maxPlayers > 8 || g.minPlayers > g.maxPlayers) {
      throw new Error(`Joueurs invalides pour ${g.id}`);
    }
    if (g.defaultRounds < 1) throw new Error(`Rounds invalides pour ${g.id}`);
  }
  return { count: CATALOG.length, perCategory, ids };
}
