/** Banque de questions QCM par thème (contenu original Nexus Multi). */

export interface QuizItem {
  q: string;
  choices: string[];
  answer: number; // index dans choices
  points?: number;
}

export const QUIZ_BANKS: Record<string, QuizItem[]> = {
  geo: [
    { q: "Quelle est la capitale de l'Australie ?", choices: ["Sydney", "Canberra", "Melbourne", "Perth"], answer: 1 },
    { q: "Quel fleuve traverse Paris ?", choices: ["Le Rhône", "La Loire", "La Seine", "La Garonne"], answer: 2 },
    { q: "Quel est le plus grand désert chaud du monde ?", choices: ["Gobi", "Kalahari", "Sahara", "Mojave"], answer: 2 },
    { q: "Dans quel pays se trouve le Machu Picchu ?", choices: ["Mexique", "Pérou", "Bolivie", "Chili"], answer: 1 },
    { q: "Combien de continents y a-t-il sur Terre ?", choices: ["5", "6", "7", "8"], answer: 2 },
    { q: "Quelle mer borde la côte est de l'Afrique ?", choices: ["Mer Rouge", "Mer Méditerranée", "Océan Indien", "Mer des Caraïbes"], answer: 2, points: 15 },
    { q: "Quelle est la capitale du Canada ?", choices: ["Toronto", "Vancouver", "Ottawa", "Montréal"], answer: 2 },
    { q: "Le Kilimandjaro se trouve dans quel pays ?", choices: ["Kenya", "Tanzanie", "Éthiopie", "Ouganda"], answer: 1 },
  ],
  sciences: [
    { q: "Quel est le symbole chimique de l'or ?", choices: ["Ag", "Au", "Or", "Fe"], answer: 1 },
    { q: "Combien de planètes dans le système solaire ?", choices: ["7", "8", "9", "10"], answer: 1 },
    { q: "La vitesse de la lumière est d'environ...", choices: ["300 000 km/s", "150 000 km/s", "1 000 000 km/s", "30 000 km/s"], answer: 0 },
    { q: "Quel organe pompe le sang dans le corps ?", choices: ["Le foie", "Les poumons", "Le cœur", "Les reins"], answer: 2 },
    { q: "L'eau bout à quelle température au niveau de la mer ?", choices: ["90 °C", "100 °C", "110 °C", "80 °C"], answer: 1 },
    { q: "Quel gaz les plantes absorbent-elles pour la photosynthèse ?", choices: ["Oxygène", "Azote", "Dioxyde de carbone", "Hydrogène"], answer: 2 },
    { q: "Combien d'os dans le corps humain adulte ?", choices: ["186", "206", "226", "256"], answer: 1, points: 15 },
    { q: "La planète la plus proche du Soleil est...", choices: ["Vénus", "Mars", "Mercure", "Terre"], answer: 2 },
  ],
  histoire: [
    { q: "En quelle année a eu lieu la Révolution française ?", choices: ["1789", "1776", "1804", "1848"], answer: 0 },
    { q: "Qui était le premier président des États-Unis ?", choices: ["Lincoln", "Jefferson", "Washington", "Adams"], answer: 2 },
    { q: "La Seconde Guerre mondiale s'est terminée en...", choices: ["1943", "1944", "1945", "1946"], answer: 2 },
    { q: "Les pyramides de Gizeh ont été construites pour...", choices: ["Des pharaons", "Des soldats", "Des marchands", "Des prêtres seuls"], answer: 0 },
    { q: "Le mur de Berlin est tombé en...", choices: ["1987", "1989", "1991", "1993"], answer: 1 },
    { q: "Qui a peint la Joconde ?", choices: ["Michel-Ange", "Raphaël", "Léonard de Vinci", "Van Gogh"], answer: 2 },
    { q: "L'Empire romain a été fondé traditionnellement en...", choices: ["27 av. J.-C.", "509 av. J.-C.", "44 av. J.-C.", "753 av. J.-C."], answer: 0, points: 15 },
  ],
  sport: [
    { q: "Combien de joueurs dans une équipe de football sur le terrain ?", choices: ["9", "10", "11", "12"], answer: 2 },
    { q: "Aux échecs, quelle pièce ne peut se déplacer qu'en diagonale ?", choices: ["La tour", "Le fou", "La dame", "Le cavalier"], answer: 1 },
    { q: "Un marathon mesure environ...", choices: ["32 km", "42 km", "52 km", "62 km"], answer: 1 },
    { q: "Au tennis, « 40-40 » s'appelle...", choices: ["Avantage", "Égalité", "Deux à partout", "Balle de match"], answer: 1, points: 15 },
    { q: "Combien de fois le Brésil a-t-il gagné la Coupe du monde de football ?", choices: ["3", "4", "5", "6"], answer: 2 },
    { q: "Dans quel sport utilise-t-on un « shuttlecock » ?", choices: ["Tennis", "Badminton", "Squash", "Ping-pong"], answer: 1 },
  ],
  cine: [
    { q: "Qui a réalisé « Les Dents de la mer » (1975) ?", choices: ["George Lucas", "Steven Spielberg", "Ridley Scott", "James Cameron"], answer: 1 },
    { q: "Dans « Titanic », le navire coule en...", choices: ["1910", "1912", "1914", "1918"], answer: 1 },
    { q: "Quel acteur joue Iron Man dans l'univers Marvel ?", choices: ["Chris Evans", "Robert Downey Jr.", "Chris Hemsworth", "Mark Ruffalo"], answer: 1 },
    { q: "Le film « Parasite » a remporté l'Oscar du meilleur film en...", choices: ["2018", "2019", "2020", "2021"], answer: 2 },
    { q: "Dans « Le Seigneur des Anneaux », qui porte l'anneau ?", choices: ["Gandalf", "Aragorn", "Frodon", "Sam"], answer: 2 },
    { q: "Quel studio a produit « Toy Story » ?", choices: ["DreamWorks", "Pixar", "Disney Animation", "Sony"], answer: 1, points: 15 },
  ],
  musique: [
    { q: "Combien de cordes a une guitare classique ?", choices: ["4", "5", "6", "7"], answer: 2 },
    { q: "Quel groupe a chanté « Bohemian Rhapsody » ?", choices: ["The Beatles", "Queen", "Led Zeppelin", "The Rolling Stones"], answer: 1 },
    { q: "Le piano a combien de touches ?", choices: ["76", "88", "98", "108"], answer: 1 },
    { q: "Qui a composé « La 9e symphonie » ?", choices: ["Mozart", "Bach", "Beethoven", "Chopin"], answer: 2 },
    { q: "Dans une portée, combien de lignes ?", choices: ["4", "5", "6", "7"], answer: 1, points: 15 },
  ],
  techno: [
    { q: "Que signifie « HTTP » ?", choices: ["HyperText Transfer Protocol", "High Transfer Text Protocol", "HyperText Transmission Process", "Host Transfer Text Protocol"], answer: 0 },
    { q: "Quel langage est principalement utilisé pour styliser le web ?", choices: ["HTML", "Python", "CSS", "SQL"], answer: 2 },
    { q: "Combien d'octets dans un kilooctet (kilo binaire) ?", choices: ["1000", "1024", "2048", "512"], answer: 1 },
    { q: "Quel est le système d'exploitation d'Apple pour ordinateur ?", choices: ["iOS", "macOS", "watchOS", "iPadOS"], answer: 1 },
    { q: "« Wi-Fi » est une marque déposée de...", choices: ["La Wi-Fi Alliance", "Apple", "Intel", "Cisco"], answer: 0, points: 15 },
  ],
  animaux: [
    { q: "Quel est le plus grand animal terrestre ?", choices: ["Éléphant d'Asie", "Rhinocéros", "Éléphant d'Afrique", "Hippopotame"], answer: 2 },
    { q: "Combien de pattes a une araignée ?", choices: ["6", "8", "10", "12"], answer: 1 },
    { q: "Le koala se nourrit principalement de...", choices: ["Bambou", "Feuilles d'eucalyptus", "Fruits", "Insectes"], answer: 1 },
    { q: "Quel animal est surnommé « le roi des animaux » ?", choices: ["Tigre", "Lion", "Léopard", "Jaguar"], answer: 1 },
    { q: "Les chauves-souris se dirigent grâce à...", choices: ["La vue", "L'ouïe et l'écholocation", "L'odorat", "Le toucher"], answer: 1, points: 15 },
  ],
  litterature: [
    { q: "Qui a écrit « Les Misérables » ?", choices: ["Émile Zola", "Victor Hugo", "Gustave Flaubert", "Molière"], answer: 1 },
    { q: "Dans « Harry Potter », comment s'appelle l'école ?", choices: ["Beauxbâtons", "Durmstrang", "Poudlard", "Hogwarts Russe"], answer: 2 },
    { q: "Qui a écrit « Roméo et Juliette » ?", choices: ["Charles Dickens", "William Shakespeare", "Oscar Wilde", "Jane Austen"], answer: 1 },
    { q: "« Le Petit Prince » a été écrit par...", choices: ["Antoine de Saint-Exupéry", "Jules Verne", "Victor Hugo", "Alphonse de Lamartine"], answer: 0 },
    { q: "Combien de syllabes dans un alexandrin classique ?", choices: ["10", "11", "12", "14"], answer: 2, points: 15 },
  ],
  art: [
    { q: "Qui a peint « La Nuit étoilée » ?", choices: ["Picasso", "Van Gogh", "Monet", "Dalí"], answer: 1 },
    { q: "Les trois couleurs primaires en peinture sont...", choices: ["Rouge, vert, bleu", "Rouge, jaune, bleu", "Orange, violet, vert", "Rouge, blanc, noir"], answer: 1 },
    { q: "Quel musée abrite la Joconde à Paris ?", choices: ["Musée d'Orsay", "Centre Pompidou", "Le Louvre", "Musée Rodin"], answer: 2 },
    { q: "Qui a sculpté « Le Penseur » ?", choices: ["Michel-Ange", "Rodin", "Bernini", "Maillol"], answer: 1, points: 15 },
  ],
  gastronomie: [
    { q: "De quel pays viennent les sushis ?", choices: ["Chine", "Corée", "Japon", "Thaïlande"], answer: 2 },
    { q: "Le fromage « camembert » vient de...", choices: ["Bretagne", "Normandie", "Auvergne", "Alsace"], answer: 1 },
    { q: "Quel ingrédient de base pour faire du pain ?", choices: ["Riz", "Farine", "Maïs", "Pommes de terre"], answer: 1 },
    { q: "La paella est un plat traditionnel de...", choices: ["Italie", "Portugal", "Espagne", "Mexique"], answer: 2, points: 15 },
  ],
  espace: [
    { q: "Combien de satellites naturels a la Terre ?", choices: ["0", "1", "2", "3"], answer: 1 },
    { q: "La planète rouge est...", choices: ["Vénus", "Mars", "Jupiter", "Mercure"], answer: 1 },
    { q: "Quel astronaute a été le premier sur la Lune ?", choices: ["Buzz Aldrin", "Neil Armstrong", "Youri Gagarine", "Michael Collins"], answer: 1 },
    { q: "Le Soleil est une...", choices: ["Planète", "Étoile", "Comète", "Nébuleuse"], answer: 1 },
    { q: "Notre galaxie s'appelle...", choices: ["Andromède", "La Voie lactée", "Centaure A", "Le Triangle"], answer: 1, points: 15 },
  ],
};
