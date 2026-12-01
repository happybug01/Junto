/** 12 jeux de quiz / culture générale (un par thème). */
import { GameDefinition } from "../../game-engine/types";
import { makeQuizGame } from "../kit";
import { QUIZ_BANKS } from "../data/quizBank";

const THEMES: { id: string; name: string; bank: keyof typeof QUIZ_BANKS; desc: string }[] = [
  { id: "quiz-geo", name: "Géographie du monde", bank: "geo", desc: "Capitales, fleuves, déserts et pays." },
  { id: "quiz-sciences", name: "Sciences", bank: "sciences", desc: "Chimie, biologie, physique et espace." },
  { id: "quiz-histoire", name: "Histoire", bank: "histoire", desc: "Grandes dates et personnages historiques." },
  { id: "quiz-sport", name: "Sport", bank: "sport", desc: "Football, échecs, tennis et records." },
  { id: "quiz-cine", name: "Cinéma", bank: "cine", desc: "Films cultes, réalisateurs et Oscars." },
  { id: "quiz-musique", name: "Musique", bank: "musique", desc: "Instruments, groupes et théorie musicale." },
  { id: "quiz-techno", name: "Tech & Web", bank: "techno", desc: "Internet, langages et informatique." },
  { id: "quiz-animaux", name: "Animaux", bank: "animaux", desc: "Faune du monde entier." },
  { id: "quiz-litterature", name: "Littérature", bank: "litterature", desc: "Auteurs et œuvres célèbres." },
  { id: "quiz-art", name: "Art & peinture", bank: "art", desc: "Peintres, musées et couleurs." },
  { id: "quiz-gastronomie", name: "Gastronomie", bank: "gastronomie", desc: "Plats et spécialités du monde." },
  { id: "quiz-espace", name: "Espace & astronomie", bank: "espace", desc: "Planètes, Lune et astronautes." },
];

export const QUIZ_GAMES: GameDefinition[] = THEMES.map((t) =>
  makeQuizGame({
    id: t.id,
    name: t.name,
    category: "quiz",
    description: t.desc,
    questions: QUIZ_BANKS[t.bank],
    roundDurationSec: 30,
  })
);
