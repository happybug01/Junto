/** Banque de données pour les jeux de mots (contenu original). */

export const ANAGRAMS: { scrambled: string; solution: string; hint: string }[] = [
  { scrambled: "CHNEI", solution: "CHIEN", hint: "Animal domestique qui aboie" },
  { scrambled: "CHTA", solution: "CHAT", hint: "Félin domestique" },
  { scrambled: "LOIN", solution: "LION", hint: "Roi des animaux" },
  { scrambled: "CHEVA", solution: "VACHE", hint: "Animal qui donne du lait" },
  { scrambled: "UAOISE", solution: "OISEAU", hint: "Animal à plumes" },
  { scrambled: "HAPRE", solution: "PHARE", hint: "Tour qui guide les bateaux" },
  { scrambled: "LOSEIL", solution: "SOLEIL", hint: "Étoile du jour" },
  { scrambled: "EUNAG", solution: "NUAGE", hint: "Blanc dans le ciel" },
];

export const HANGMAN_WORDS: { word: string; hint: string }[] = [
  { word: "MYSTERE", hint: "Ce que l'on cherche à découvrir" },
  { word: "AVENTURE", hint: "Voyage plein de surprises" },
  { word: "BIBLIOTHEQUE", hint: "Lieu de livres" },
  { word: "CROISSANT", hint: "Viennoiserie du matin" },
  { word: "DINOSAURE", hint: "Animal préhistorique" },
  { word: "ESCALIER", hint: "Pour monter les étages" },
  { word: "FROMAGE", hint: "Produit laitier fermenté" },
  { word: "GIRAFE", hint: "Animal au long cou" },
  { word: "HUITRE", hint: "Coquillage perlifère" },
  { word: "JARDIN", hint: "Espace vert fleuri" },
];

export const RHYME_STEMS: { stem: string; accept: string[] }[] = [
  { stem: "pain", accept: ["vin", "main", "lointain", "demain", "soudain", "frein", "chemin", "lapin", "sapin", "jardin", "sein", "bassin"] },
  { stem: "chat", accept: ["rat", "matou", "chapeau", "gâteau", "gateau", "raton", "plat", "patachon"] },
  { stem: "soleil", accept: ["réveil", "émerveillement", "éveil", "appareil"] },
  { stem: "mer", accept: ["terre", "guerre", "père", "frère", "mère", "amer", "hier"] },
  { stem: "livre", accept: ["suivre", "vivre", "cuivre", "ivre", "délivrer"] },
  { stem: "fleur", accept: ["couleur", "douleur", "sœur", "soeur", "peur", "heure", "chanteur"] },
];

export const CHAIN_STARTERS: string[] = ["chat", "soleil", "mer", "table", "chien", "livre", "route", "porte"];

export const MYSTERY_DEFS: { def: string; accept: string[] }[] = [
  { def: "Je tombe mais ne me fais jamais mal. Qui suis-je ?", accept: ["pluie", "la pluie", "neige", "la neige"] },
  { def: "J'ai des clés mais n'ouvre aucune porte. Qui suis-je ?", accept: ["piano", "clavier"] },
  { def: "Je cours sans jambes. Qui suis-je ?", accept: ["rivière", "riviere", "temps", "le temps", "fleuve"] },
  { def: "J'ai une ville mais pas de maisons, des routes mais pas de voitures. Qui suis-je ?", accept: ["carte", "une carte", "plan"] },
  { def: "Plus je sèche, plus je deviens mouillée. Qui suis-je ?", accept: ["serviette", "une serviette", "linge"] },
  { def: "Je parle toutes les langues sans les avoir apprises. Qui suis-je ?", accept: ["écho", "echo", "un echo"] },
];

export const SYNONYMS: { word: string; accept: string[] }[] = [
  { word: "rapide", accept: ["vite", "prompt", "hâtif", "hatif", "célère", "celere"] },
  { word: "heureux", accept: ["joyeux", "content", "ravi", "comblé", "comble"] },
  { word: "beau", accept: ["joli", "magnifique", "superbe", "belle"] },
  { word: "difficile", accept: ["dur", "compliqué", "complexe", "ardu"] },
  { word: "petit", accept: ["minuscule", "menu", "exigu", "réduit", "reduit"] },
  { word: "manger", accept: ["dévorer", "devorer", "déguster", "deguster", "savourer"] },
];

export const FORBIDDEN_TOPICS: { topic: string; forbidden: string[] }[] = [
  { topic: "Un café", forbidden: ["café", "expresso", "expresso", "arabica", "cappuccino", " latte"] },
  { topic: "La pluie", forbidden: ["pluie", "pleuvoir", "goutte", "averse", "orage"] },
  { topic: "Un chat", forbidden: ["chat", "félin", "felin", "matou", "minou", "miauler"] },
  { topic: "La musique", forbidden: ["musique", "chanson", "mélodie", "melodie", "note", "instrument", "chant"] },
  { topic: "Le football", forbidden: ["football", "foot", "ballon", "match", "but", "gardien"] },
];

export const STORY_TRIPLES: [string, string, string][] = [
  ["dragon", "pizza", "lundi"],
  ["robot", "montagne", "banane"],
  ["pirate", "téléphone", "glace"],
  ["astronaute", "forêt", "chaussure"],
  ["sorcier", "train", "tomate"],
  ["licorne", "ordinateur", "plage"],
];

export const LONGEST_WORD_LETTERS: string[][] = [
  ["A", "E", "I", "O", "U", "L", "N", "R", "S", "T"],
  ["A", "E", "R", "S", "T", "L", "N", "C", "M", "P"],
  ["A", "E", "I", "L", "R", "S", "T", "U", "N", "O"],
  ["A", "B", "E", "L", "R", "S", "T", "U", "V", "I"],
  ["A", "E", "G", "I", "L", "N", "O", "R", "S", "T"],
  ["C", "H", "A", "E", "I", "L", "O", "R", "S", "T"],
];
