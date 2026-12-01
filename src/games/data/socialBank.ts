/** Banque de défis/questions sociales — contenu original, safe et consentable. */

export const DARES: string[] = [
  "Fais ta meilleure imitation d'un animal de ton choix.",
  "Raconte une anecdote drôle sur toi (30 secondes max).",
  "Chante le refrain d'une chanson sans la musique.",
  "Fais 10 secondes de danse sans musique.",
  "Complimente sincèrement deux joueurs de la partie.",
  "Raconte ton plat préféré et pourquoi.",
  "Fais semblant d'être un robot pendant 20 secondes.",
  "Raconte le titre du dernier film ou série que tu as vu.",
  "Invente un surnom pour toi-même et explique-le.",
  "Mime une scène de film célèbre sans parler.",
  "Dis trois choses positives sur la personne à ta gauche.",
  "Raconte ton plus beau souvenir de vacances.",
  "Fais le bruit d'un objet de la maison, les autres devinent.",
  "Raconte une superstition amusante.",
  "Invente une poignée de main secrète avec un autre joueur.",
  "Donne un conseil sincère à un joueur pour sa prochaine partie.",
];

export const TRUTHS: { prompt: string; accept: string[]; points?: number }[] = [
  { prompt: "Raconte ton plus gros fou rire.", accept: ["fou rire", "rire"], points: 5 },
  { prompt: "Quelle est ta plus grande peur ?", accept: ["peur"], points: 5 },
  { prompt: "Raconte un rêve étrange que tu as fait.", accept: ["rêve", "reve"], points: 5 },
  { prompt: "Quel est ton talent caché ?", accept: ["talent"], points: 5 },
  { prompt: "Raconte ta pire maladresse.", accept: ["maladresse", "gaffe"], points: 5 },
  { prompt: "Quel est ton plat réconfort ?", accept: ["plat", "réconfort", "reconfort"], points: 5 },
];

export const FLASH_QUESTIONS: { prompt: string; accept: string[]; points?: number }[] = [
  { prompt: "Donne un mot qui rime avec « chat ».", accept: ["rat", "matou", "chapeau", "gâteau", "gateau", "patachon", "raton", "plat"], points: 8 },
  { prompt: "Cite une capitale européenne.", accept: ["paris", "londres", "berlin", "madrid", "rome", "lisbonne", "vienne", "amsterdam", "bruxelles", "athenes", "athènes", "prague", "varsovie", "oslo", "stockholm", "copenhague", "helsinki", "dublin"], points: 8 },
  { prompt: "Donne un nombre entre 1 et 100.", accept: [], points: 5 }, // validé par vote
  { prompt: "Cite un fruit rouge.", accept: ["fraise", "cerise", "framboise", "pomme", "grenade", "pasteque", "pastèque", "tomate", "groseille", "cranberry", "airelle"], points: 8 },
  { prompt: "Donne un verbe du premier groupe.", accept: [], points: 5 },
  { prompt: "Cite un sport qui se joue avec une balle.", accept: ["football", "basket", "tennis", "volley", "handball", "rugby", "baseball", "golf", "ping-pong", "pingpong"], points: 8 },
];

export const WHO_QUESTIONS: { q: string; choices: string[]; answer: number }[] = [
  // choices = ids de joueurs, rempli dynamiquement ; answer ignoré, le vote désigne la cible
  { q: "Qui est le plus susceptible d'oublier ses clés ?", choices: [], answer: 0 },
  { q: "Qui serait le meilleur chef en survie ?", choices: [], answer: 0 },
  { q: "Qui raconte les meilleures blagues ?", choices: [], answer: 0 },
  { q: "Qui est le plus organisé ?", choices: [], answer: 0 },
  { q: "Qui chantonne tout le temps ?", choices: [], answer: 0 },
  { q: "Qui gagnerait à un concours de cuisine ?", choices: [], answer: 0 },
  { q: "Qui est le plus bavard ?", choices: [], answer: 0 },
  { q: "Qui ferait le meilleur détective ?", choices: [], answer: 0 },
];

export const COMPLICE_WORDS: { word: string; hint: string; accept: string[] }[] = [
  { word: "éléphant", hint: "Gros animal à trompe", accept: ["elephant", "éléphant"] },
  { word: "arc-en-ciel", hint: "Coloré, après la pluie", accept: ["arc en ciel", "arc-en-ciel", "arcc-en-ciel"] },
  { word: "pizza", hint: "Plat italien rond", accept: ["pizza"] },
  { word: "bibliothèque", hint: "Lieu plein de livres", accept: ["bibliotheque", "bibliothèque"] },
  { word: "parapluie", hint: "Utile quand il pleut", accept: ["parapluie"] },
  { word: "cascade", hint: "Chute d'eau", accept: ["cascade"] },
  { word: "astronaute", hint: "Va dans l'espace", accept: ["astronaute"] },
  { word: "chocolat", hint: "Gourmandise brune", accept: ["chocolat"] },
];

export const COLLECTIVE_TASKS: string[] = [
  "Tout le monde : dites « banane » en même temps.",
  "Tout le monde : montrez 3 doigts.",
  "Tout le monde : dites votre prénom à l'envers.",
  "Tout le monde : faites un cri de victoire.",
  "Tout le monde : citez un chiffre au hasard.",
  "Tout le monde : dites « je suis prêt ! ».",
];
