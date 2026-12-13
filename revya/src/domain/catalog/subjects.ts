import type { NotionSpec, SchoolStage, SubjectSpec } from '../types';

/**
 * Catalogue embarqué. Chaque notion déclare ses prérequis : c'est ce graphe qui permet
 * au moteur d'ordonner le programme et de remonter aux causes d'une difficulté.
 * Le contenu suit les programmes français ; d'autres systèmes pourront être ajoutés.
 */

const n = (
  key: string,
  title: string,
  summary: string,
  difficulty: 1 | 2 | 3,
  minutes: number,
  prereqs: string[] = [],
): NotionSpec => ({ key, title, summary, difficulty, minutes, prereqs });

export const SUBJECTS: SubjectSpec[] = [
  {
    key: 'maths-college',
    title: 'Mathématiques',
    stages: ['college'],
    levelLabel: 'Collège · cycle 4',
    description: 'Nombres, calcul littéral, fonctions, géométrie et données : le socle du brevet.',
    notions: [
      n('relatifs', 'Nombres relatifs', 'Comparer, additionner, soustraire, multiplier et diviser des nombres positifs et négatifs.', 1, 25),
      n('arithmetique', 'Arithmétique', 'Diviseurs, multiples, nombres premiers et décomposition en produit de facteurs premiers.', 1, 25),
      n('fractions', 'Fractions', 'Simplifier, comparer et calculer avec des fractions en respectant les priorités opératoires.', 2, 30, ['relatifs', 'arithmetique']),
      n('puissances', 'Puissances', 'Puissances de 10, notation scientifique et règles de calcul sur les exposants.', 2, 30, ['relatifs']),
      n('proportionnalite', 'Proportionnalité et pourcentages', 'Reconnaître une situation de proportionnalité, calculer une quatrième proportionnelle, appliquer un pourcentage.', 1, 25, ['fractions']),
      n('litteral', 'Calcul littéral', 'Réduire, développer et factoriser ; double distributivité et identités remarquables.', 2, 35, ['fractions']),
      n('equations', 'Équations et inéquations', 'Résoudre une équation du premier degré ou produit nul, et mettre un problème en équation.', 2, 35, ['litteral']),
      n('fonctions', 'Notion de fonction', 'Image, antécédent, tableau de valeurs, courbe ; fonctions linéaires et affines.', 3, 40, ['equations', 'proportionnalite']),
      n('pythagore', 'Théorème de Pythagore', 'Calculer une longueur dans un triangle rectangle et utiliser la réciproque pour le prouver.', 2, 30, ['puissances']),
      n('thales', 'Théorème de Thalès', 'Calculer des longueurs dans une configuration de Thalès et prouver un parallélisme par la réciproque.', 2, 35, ['proportionnalite']),
      n('trigo', 'Trigonométrie', 'Cosinus, sinus et tangente d’un angle aigu dans un triangle rectangle.', 3, 35, ['pythagore', 'thales']),
      n('stats', 'Statistiques', 'Moyenne, médiane et étendue ; lire et construire des diagrammes.', 1, 25),
      n('probas', 'Probabilités', 'Vocabulaire des événements et calcul de probabilités dans des situations d’équiprobabilité.', 2, 25, ['fractions']),
    ],
  },
  {
    key: 'maths-lycee',
    title: 'Mathématiques',
    stages: ['lycee'],
    levelLabel: 'Lycée · Seconde et spécialité de Première',
    description: 'Du calcul algébrique à la dérivation et à l’exponentielle, avec probabilités et géométrie.',
    notions: [
      n('nombres', 'Ensembles de nombres', 'Les ensembles ℕ, ℤ, 𝔻, ℚ et ℝ, les intervalles et la valeur absolue.', 1, 25),
      n('algebre', 'Calcul algébrique', 'Identités remarquables, factorisation, équations, inéquations et tableaux de signes.', 2, 35, ['nombres']),
      n('fonctions-ref', 'Fonctions de référence', 'Fonctions carré, inverse, racine carrée et cube : variations et courbes.', 2, 35, ['algebre']),
      n('vecteurs', 'Vecteurs', 'Translations, somme de vecteurs, coordonnées et colinéarité.', 2, 35),
      n('droites', 'Équations de droites', 'Équation réduite et cartésienne, coefficient directeur et systèmes linéaires.', 2, 35, ['vecteurs', 'algebre']),
      n('second-degre', 'Second degré', 'Forme canonique, discriminant, racines et signe d’un trinôme.', 3, 45, ['fonctions-ref']),
      n('suites', 'Suites numériques', 'Suites arithmétiques et géométriques, sens de variation et sommes de termes.', 2, 40, ['algebre']),
      n('derivation', 'Dérivation', 'Nombre dérivé, tangente, dérivées usuelles et lien entre signe de la dérivée et variations.', 3, 45, ['second-degre', 'droites']),
      n('exponentielle', 'Fonction exponentielle', 'Définition par f′ = f et f(0) = 1, propriétés algébriques et variations.', 3, 40, ['derivation', 'suites']),
      n('trigo-lycee', 'Trigonométrie', 'Cercle trigonométrique, radian, cosinus et sinus d’un nombre réel.', 2, 35, ['fonctions-ref']),
      n('produit-scalaire', 'Produit scalaire', 'Définitions, propriétés, calculs d’angles et de longueurs, orthogonalité.', 3, 40, ['vecteurs', 'trigo-lycee']),
      n('probas-cond', 'Probabilités conditionnelles', 'Arbres pondérés, probabilité conditionnelle, probabilités totales et indépendance.', 2, 35),
      n('variables-aleatoires', 'Variables aléatoires', 'Loi de probabilité, espérance, variance et écart type.', 3, 40, ['probas-cond']),
    ],
  },
  {
    key: 'physique-lycee',
    title: 'Physique-chimie',
    stages: ['lycee'],
    levelLabel: 'Lycée · Seconde et Première',
    description: 'Matière et transformations, mouvements et forces, énergie, ondes et circuits.',
    notions: [
      n('mesure', 'Mesures et incertitudes', 'Valeur mesurée, incertitude-type, écriture d’un résultat et chiffres significatifs.', 1, 25),
      n('matiere', 'Constitution de la matière', 'Corps purs et mélanges, atome, élément chimique et cortège électronique.', 1, 30),
      n('quantite', 'Quantité de matière', 'Mole, masse molaire, concentrations en masse et en quantité de matière.', 2, 35, ['matiere']),
      n('transformations', 'Transformations chimiques', 'Équation de réaction, avancement, tableau d’avancement et réactif limitant.', 3, 40, ['quantite']),
      n('mouvement', 'Description d’un mouvement', 'Référentiel, trajectoire, vecteurs position, vitesse et accélération.', 2, 35, ['mesure']),
      n('forces', 'Forces et lois de Newton', 'Modéliser une action, principe d’inertie et deuxième loi de Newton.', 3, 45, ['mouvement']),
      n('energie', 'Énergie mécanique', 'Énergies cinétique et potentielle de pesanteur, travail d’une force et conservation.', 3, 40, ['forces']),
      n('circuits', 'Circuits électriques', 'Tension, intensité, lois des mailles et des nœuds, loi d’Ohm et puissance.', 2, 35),
      n('ondes', 'Ondes et signaux', 'Ondes mécaniques, période, fréquence, longueur d’onde et célérité.', 2, 35, ['mesure']),
      n('optique', 'Optique', 'Lois de Snell-Descartes, lentilles minces convergentes et formation d’une image.', 2, 40, ['ondes']),
    ],
  },
  {
    key: 'philosophie',
    title: 'Philosophie',
    stages: ['lycee'],
    levelLabel: 'Terminale',
    description: 'Les méthodes de l’épreuve et les grandes notions du programme, avec leurs auteurs de référence.',
    notions: [
      n('dissertation', 'Méthode de la dissertation', 'Analyser un sujet, construire une problématique et organiser un plan argumenté.', 2, 40),
      n('explication', 'Méthode de l’explication de texte', 'Dégager la thèse, la structure et les enjeux d’un texte, puis l’expliquer pas à pas.', 2, 40),
      n('conscience', 'La conscience', 'Qu’est-ce qu’être conscient de soi ? Le cogito de Descartes et la conscience réflexive.', 2, 30, ['dissertation']),
      n('inconscient', 'L’inconscient', 'L’hypothèse freudienne de l’inconscient psychique et ses critiques (Alain, Sartre).', 2, 30, ['conscience']),
      n('langage', 'Le langage', 'Le langage ne fait-il que traduire la pensée ? Signe, communication et pensée.', 2, 30, ['conscience']),
      n('liberte', 'La liberté', 'Libre arbitre, déterminisme et liberté politique (Spinoza, Rousseau, Sartre).', 3, 35, ['conscience']),
      n('devoir', 'Le devoir', 'Agir par devoir ou conformément au devoir : la morale de Kant et ses limites.', 3, 35, ['liberte']),
      n('bonheur', 'Le bonheur', 'Plaisir, vertu ou idéal de l’imagination ? Épicure, les stoïciens, Kant.', 2, 30, ['dissertation']),
      n('verite', 'La vérité', 'Vérité, opinion et croyance ; vérité formelle et vérité matérielle ; le rôle du doute.', 2, 30, ['dissertation']),
      n('science', 'La science', 'Expérience, théorie et réfutabilité : ce qui fait la valeur d’une connaissance scientifique (Popper).', 3, 35, ['verite']),
      n('etat-justice', 'L’État et la justice', 'Contrat social, légitimité du pouvoir, égalité et équité.', 3, 35, ['liberte']),
      n('travail-technique', 'Le travail et la technique', 'Le travail aliène-t-il ou libère-t-il ? La technique comme puissance et comme risque.', 2, 30, ['dissertation']),
      n('art', 'L’art', 'Beauté, création et imitation : qu’est-ce qu’une œuvre d’art ? (Kant, Hegel).', 2, 30, ['dissertation']),
    ],
  },
  {
    key: 'anglais',
    title: 'Anglais',
    stages: ['college', 'lycee', 'superieur', 'pro', 'autre'],
    levelLabel: 'Grammaire · niveaux A2 à B2',
    description: 'Les temps, les modaux et les structures qui reviennent dans toutes les épreuves écrites.',
    notions: [
      n('present', 'Présent simple et présent en -ing', 'Valeurs, formation, marqueurs de temps et verbes d’état.', 1, 25),
      n('comparatives', 'Comparatifs et superlatifs', 'Adjectifs courts et longs, formes irrégulières et as… as.', 1, 20),
      n('relatives', 'Propositions relatives', 'Who, which, that, whose, where ; relatives déterminatives et explicatives.', 2, 30),
      n('linking', 'Mots de liaison', 'Organiser un texte : addition, contraste, cause et conséquence.', 1, 25),
      n('past', 'Prétérit et present perfect', 'Action datée ou bilan dans le présent ; since, for et ago.', 2, 35, ['present']),
      n('past-perfect', 'Past perfect', 'Exprimer l’antériorité dans le passé, à la forme simple et en -ing.', 2, 25, ['past']),
      n('future', 'Exprimer le futur', 'Will, be going to, présent en -ing et présent simple : les nuances.', 2, 30, ['present']),
      n('modals', 'Les modaux', 'Can, could, may, might, must, should : capacité, permission, obligation, probabilité.', 2, 35, ['present']),
      n('passive', 'La voix passive', 'Formation à tous les temps, complément d’agent et tournures en be said to.', 2, 30, ['past']),
      n('conditionals', 'Les conditionnels', 'Les trois types de phrases en if et la concordance des temps.', 3, 35, ['past-perfect', 'modals']),
      n('reported', 'Le discours indirect', 'Concordance des temps, verbes introducteurs et questions rapportées.', 3, 35, ['past-perfect']),
    ],
  },
  {
    key: 'reseaux',
    title: 'Réseaux informatiques',
    stages: ['superieur', 'pro', 'autre'],
    levelLabel: 'BTS SIO, BUT R&T, licence',
    description: 'Des modèles en couches à la sécurité : adressage, commutation, routage et services réseau.',
    notions: [
      n('osi', 'Modèles OSI et TCP/IP', 'Les couches, l’encapsulation et le rôle de chaque niveau.', 1, 30),
      n('ethernet', 'Ethernet et commutation', 'Adresses MAC, trames, table d’adresses d’un commutateur et domaines de collision.', 2, 30, ['osi']),
      n('ipv4', 'Adressage IPv4', 'Masques, notation CIDR, adresses privées et adresses particulières.', 2, 35, ['osi']),
      n('subnet', 'Découpage en sous-réseaux', 'Adresse de réseau et de diffusion, plage d’hôtes et masques de longueur variable (VLSM).', 3, 45, ['ipv4']),
      n('tcp-udp', 'TCP et UDP', 'Ports, ouverture de connexion en trois temps, fiabilité et cas d’usage.', 2, 30, ['osi']),
      n('dhcp-dns', 'DHCP et DNS', 'Attribution automatique d’adresses, résolution de noms et types d’enregistrements.', 2, 35, ['ipv4']),
      n('vlan', 'VLAN et 802.1Q', 'Segmenter un réseau local, ports d’accès et trunk, routage inter-VLAN.', 2, 35, ['ethernet', 'subnet']),
      n('routage', 'Routage', 'Table de routage, routes statiques, passerelle par défaut et principe d’OSPF.', 3, 45, ['subnet']),
      n('nat', 'NAT et PAT', 'Traduction d’adresses, accès Internet d’un réseau privé et redirection de ports.', 2, 30, ['routage', 'tcp-udp']),
      n('ipv6', 'IPv6', 'Format et types d’adresses, préfixes et autoconfiguration SLAAC.', 3, 35, ['subnet']),
      n('securite', 'Sécurité réseau', 'Pare-feu, listes de contrôle d’accès, DMZ et VPN.', 3, 40, ['nat', 'vlan']),
    ],
  },
  {
    key: 'python',
    title: 'Programmation Python',
    stages: ['lycee', 'superieur', 'pro', 'autre'],
    levelLabel: 'NSI, BTS, licence, autodidacte',
    description: 'Les bases du langage jusqu’à la programmation objet et la complexité des algorithmes.',
    notions: [
      n('types', 'Variables et types', 'int, float, str et bool ; affectation, conversions et opérations.', 1, 25),
      n('conditions', 'Conditions', 'if, elif, else ; opérateurs de comparaison et opérateurs logiques.', 1, 20, ['types']),
      n('boucles', 'Boucles', 'for, while et range ; parcours et accumulateurs.', 2, 30, ['conditions']),
      n('fonctions', 'Fonctions', 'Définition, paramètres, valeur de retour et portée des variables.', 2, 30, ['boucles']),
      n('listes', 'Listes et tuples', 'Indexation, tranches, méthodes et listes en compréhension.', 2, 35, ['boucles']),
      n('dicts', 'Dictionnaires', 'Clés et valeurs, parcours et cas d’usage.', 2, 30, ['listes']),
      n('exceptions', 'Exceptions', 'try, except, finally et lever ses propres erreurs.', 2, 25, ['fonctions']),
      n('fichiers', 'Fichiers', 'Lire et écrire du texte avec with, traiter un fichier CSV.', 2, 30, ['fonctions', 'listes']),
      n('poo', 'Programmation objet', 'Classes, attributs, méthodes, constructeur et héritage.', 3, 45, ['fonctions', 'dicts']),
      n('complexite', 'Algorithmes et complexité', 'Recherche, tris, notation O(n) et récursivité.', 3, 45, ['listes', 'fonctions']),
    ],
  },
];

export function getSubject(key: string): SubjectSpec | undefined {
  return SUBJECTS.find((s) => s.key === key);
}

/** Matières adaptées au niveau d'abord, puis les autres. */
export function subjectsForStage(stage: SchoolStage): { recommended: SubjectSpec[]; others: SubjectSpec[] } {
  const recommended = SUBJECTS.filter((s) => s.stages.includes(stage));
  const others = SUBJECTS.filter((s) => !s.stages.includes(stage));
  return { recommended, others };
}
