/** Banque de données pour les jeux de logique (contenu original). */

export const NUMBER_SEQUENCES: { seq: number[]; next: number; rule: string }[] = [
  { seq: [2, 4, 8, 16], next: 32, rule: "×2" },
  { seq: [1, 1, 2, 3, 5], next: 8, rule: "Fibonacci" },
  { seq: [3, 6, 9, 12], next: 15, rule: "+3" },
  { seq: [100, 50, 25, 12], next: 6, rule: "÷2 (arrondi)" },
  { seq: [1, 4, 9, 16], next: 25, rule: "carrés" },
  { seq: [5, 10, 20, 40], next: 80, rule: "×2" },
  { seq: [7, 11, 15, 19], next: 23, rule: "+4" },
  { seq: [64, 32, 16, 8], next: 4, rule: "÷2" },
  { seq: [2, 3, 5, 7, 11], next: 13, rule: "nombres premiers" },
  { seq: [10, 9, 7, 4], next: 0, rule: "−1, −2, −3, −4" },
];

export const ANALOGIES: { a: string; b: string; c: string; choices: string[]; answer: number; rule: string }[] = [
  { a: "chat", b: "miauler", c: "chien", choices: ["aboyer", "ronronner", "manger", "dormir"], answer: 0, rule: "cri de l'animal" },
  { a: "doigt", b: "main", c: "orteil", choices: ["pied", "bras", "tête", "jambe"], answer: 0, rule: "partie du corps" },
  { a: "livre", b: "lire", c: "musique", choices: ["danser", "écouter", "chanter", "jouer"], answer: 1, rule: "action associée" },
  { a: "oeil", b: "voir", c: "oreille", choices: ["entendre", "sentir", "parler", "toucher"], answer: 0, rule: "sens" },
  { a: "clé", b: "porte", c: "tournevis", choices: ["vis", "marteau", "clou", "planche"], answer: 0, rule: "outil → objet" },
  { a: "pluie", b: "mouillé", c: "feu", choices: ["brûlé", "chaud", "rouge", "fumée"], answer: 0, rule: "effet" },
  { a: "main", b: "bras", c: "pied", choices: ["jambe", "orteil", "ventre", "dos"], answer: 0, rule: "membre" },
];

export const CALC_MENTAL: { expr: string; answer: number }[] = [
  { expr: "12 × 8", answer: 96 },
  { expr: "144 ÷ 12", answer: 12 },
  { expr: "15 % de 200", answer: 30 },
  { expr: "7²", answer: 49 },
  { expr: "999 + 1", answer: 1000 },
  { expr: "25 × 4", answer: 100 },
  { expr: "1000 − 137", answer: 863 },
  { expr: "13 × 11", answer: 143 },
  { expr: "81 ÷ 9", answer: 9 },
  { expr: "2³ × 5", answer: 40 },
];

export const FIND_ODD: { items: string[]; odd: number; reason: string }[] = [
  { items: ["pomme", "poire", "banane", "raisin"], odd: 2, reason: "la banane est tropicale" },
  { items: ["chien", "chat", "lion", "table"], odd: 3, reason: "la table n'est pas un animal" },
  { items: ["carré", "rectangle", "cercle", "triangle"], odd: 1, reason: "le rectangle n'a pas de côtés égaux obligatoires" },
  { items: ["Paris", "Lyon", "Marseille", "Londres"], odd: 3, reason: "Londres n'est pas en France" },
  { items: ["do", "ré", "mi", "sol", "ut"], odd: 4, reason: "il y a 6 notes, pas 5 (piège : ut n'existe pas)" },
  { items: ["livre", "stylo", "cahier", "voiture"], odd: 3, reason: "la voiture n'est pas un fourniture scolaire" },
];

export const CAESAR_CODES: { coded: string; shift: number; plain: string }[] = [
  { coded: "ERQMRXU", shift: 2, plain: "BONJOUR" },
  { coded: "LQWHOOLJHQFH", shift: 3, plain: "INTELLIGENCE" },
  { coded: "DYDQWXUH", shift: 3, plain: "AVANTURE" },
  { coded: "FUL", shift: 3, plain: "CRI" },
  { coded: "VFLHQFH", shift: 3, plain: "SCIENCE" },
];

export const TWO_TRUTHS: { statements: [string, string, string]; lieIndex: number }[] = [
  { statements: ["J'ai visité 5 pays", "Je sais nager", "J'ai un serpent domestique"], lieIndex: 2 },
  { statements: ["Je joue de la guitare", "Je déteste le chocolat", "J'ai couru un marathon"], lieIndex: 1 },
  { statements: ["Je parle trois langues", "J'ai grandi à la campagne", "Je collectionne les timbres"], lieIndex: 2 },
];

export const GREATEST_LEAST: { items: { name: string; value: number }[]; mode: "max" | "min" }[] = [
  { items: [{ name: "Terre", value: 12742 }, { name: "Lune", value: 3474 }, { name: "Mars", value: 6779 }], mode: "min" },
  { items: [{ name: "Nil", value: 6650 }, { name: "Amazone", value: 6992 }, { name: "Yangtsé", value: 6300 }], mode: "max" },
  { items: [{ name: "France", value: 67 }, { name: "Espagne", value: 47 }, { name: "Italie", value: 59 }], mode: "max" },
];

export const SYMBOL_SEQUENCES: { seq: string[]; next: string; rule: string }[] = [
  { seq: ["●", "○", "●", "○"], next: "●", rule: "alternance" },
  { seq: ["▲", "▲", "▼", "▲", "▲"], next: "▼", rule: "motif AAB" },
  { seq: ["■", "■", "■", "□"], next: "■", rule: "motif AAAB" },
  { seq: ["★", "☆", "★", "☆", "★"], next: "☆", rule: "alternance étoile" },
];

export const MATCHSTICK: { puzzle: string; solution: string; hint: string }[] = [
  { puzzle: "Déplace 1 allumette pour corriger : 6 + 4 = 9", solution: "8 - 4 = 4 (ou 0+4=4)", hint: "Pense soustraction" },
  { puzzle: "Déplace 1 allumette : 9 - 3 = 5", solution: "8 - 3 = 5", hint: "Change le 9 en 8" },
  { puzzle: "Déplace 1 allumette : 1 + 7 = 2", solution: "1 + 1 = 2", hint: "Transforme le 7 en 1" },
];

export const LOGIC_RIDDLES: { q: string; accept: string[] }[] = [
  { q: "Je suis pris mais jamais volé, je suis donné mais jamais perdu. Qui suis-je ?", accept: ["photo", "une photo", "photographie", "sourire", "temps", "le temps"] },
  { q: "Plus on en a, moins on en voit. Qui suis-je ?", accept: ["obscurité", "obscurite", "le noir", "la nuit", "le brouillard"] },
  { q: "J'ai des villes, pas de maisons ; des forêts, pas d'arbres ; de l'eau, pas de poissons. Qui suis-je ?", accept: ["carte", "une carte", "globe", "planisphere"] },
  { q: "Qu'est-ce qui monte et ne redescend jamais ?", accept: ["âge", "age", "l'age", "l'âge", "l'age de la personne"] },
  { q: "Je suis léger comme une plume mais le plus fort homme ne peut me tenir longtemps. Qui suis-je ?", accept: ["souffle", "le souffle", "respiration", "air", "halène", "haleine"] },
];
