import { mcq, tf, type CompactNotion } from '../../content/types';

export const PHYSIQUE_LYCEE: Record<string, CompactNotion> = {
  mesure: {
    def: 'Une mesure associe à une grandeur une valeur, une unité et une incertitude. Le Système international (SI) fixe sept unités de base, dont le mètre, le kilogramme, la seconde, l’ampère, le kelvin, la mole et la candela.',
    points: [
      'Écriture scientifique : a × 10ⁿ avec 1 ≤ a < 10.',
      'Les chiffres significatifs traduisent la précision ; un résultat calculé n’en garde pas plus que la donnée la moins précise.',
      'Un résultat s’écrit x = (valeur ± incertitude) unité.',
      'Conversions : 1 km = 10³ m, 1 mL = 1 cm³, 1 h = 3 600 s.',
    ],
    ex: '0,00450 m = 4,50 × 10⁻³ m : trois chiffres significatifs.',
    trap: 'Les zéros placés à gauche ne sont pas significatifs, ceux à droite le sont : 0,050 en compte deux.',
    cards: [
      ['Unité SI de la masse ?', 'Le kilogramme (kg).'],
      ['Combien de chiffres significatifs dans 0,0320 ?', 'Trois (3, 2 et le dernier 0).'],
      ['1 mL en cm³ ?', '1 cm³'],
    ],
    quiz: [
      mcq('72 km/h en m/s ?', ['20 m/s', '7,2 m/s', '259,2 m/s', '2 m/s'], 'On divise par 3,6 : 72 / 3,6 = 20.'),
      mcq('Écriture scientifique de 52 000 ?', ['5,2 × 10⁴', '52 × 10³', '5,2 × 10³', '0,52 × 10⁵'], 'La mantisse doit être entre 1 et 10 : 5,2 × 10⁴.'),
      tf('Le gramme est l’unité SI de base de la masse.', false, 'C’est le kilogramme.'),
    ],
    exo: {
      q: 'Une voiture parcourt 150 km en 1 h 15 min. Donner sa vitesse moyenne en m/s avec trois chiffres significatifs.',
      steps: ['d = 150 km = 1,50 × 10⁵ m.', 't = 1 h 15 min = 4 500 s.', 'v = d / t = 150 000 / 4 500 ≈ 33,3 m/s.'],
      a: 'v ≈ 33,3 m/s',
    },
  },
  matiere: {
    def: 'La matière est faite d’atomes. Un atome comprend un noyau (protons et neutrons) entouré d’électrons ; il est électriquement neutre.',
    points: [
      'Notation ᴬ_Z X : Z protons, A nucléons, donc A − Z neutrons.',
      'Un élément chimique est défini par son numéro atomique Z.',
      'Un ion est un atome qui a gagné (anion) ou perdu (cation) des électrons.',
      'Corps pur ou mélange ; un mélange peut être homogène ou hétérogène.',
    ],
    ex: '²³Na (Z = 11) : 11 protons, 12 neutrons, 11 électrons ; Na⁺ n’a plus que 10 électrons.',
    trap: 'Un ion garde le même nombre de protons : seul le nombre d’électrons change.',
    cards: [
      ['Que représente Z ?', 'Le numéro atomique : le nombre de protons.'],
      ['Nombre de neutrons dans ᴬ_Z X ?', 'A − Z'],
      ['Qu’est-ce qu’un cation ?', 'Un ion positif : l’atome a perdu des électrons.'],
    ],
    quiz: [
      mcq('Combien d’électrons possède l’ion O²⁻ (Z = 8) ?', ['10', '8', '6', '16'], 'Il a gagné 2 électrons : 8 + 2 = 10.'),
      mcq('Le carbone 14 (Z = 6) contient…', ['8 neutrons', '6 neutrons', '14 neutrons', '20 neutrons'], 'A − Z = 14 − 6 = 8.'),
      tf('Deux isotopes ont le même nombre de protons.', true, 'Ils ne diffèrent que par leur nombre de neutrons.'),
    ],
    exo: {
      q: 'Donner la composition de l’ion ⁵⁶Fe³⁺ (Z = 26).',
      steps: ['Protons : Z = 26.', 'Neutrons : 56 − 26 = 30.', 'Électrons : l’ion a perdu 3 électrons, donc 26 − 3 = 23.'],
      a: '26 protons, 30 neutrons, 23 électrons',
    },
  },
  quantite: {
    def: 'La quantité de matière n, en moles (mol), compte les entités chimiques par paquets de N_A = 6,02 × 10²³ entités.',
    points: [
      'n = N / N_A (N : nombre d’entités).',
      'n = m / M (M : masse molaire en g/mol).',
      'Concentration en quantité de matière : c = n / V (mol/L).',
      'Concentration en masse : t = m / V (g/L), avec t = c × M.',
    ],
    ex: '18 g d’eau (M = 18 g/mol) correspondent à 1 mol, soit 6,02 × 10²³ molécules.',
    trap: 'Le volume doit être en litres pour obtenir une concentration en mol/L.',
    cards: [
      ['Relation entre n, m et M ?', 'n = m / M'],
      ['Valeur de la constante d’Avogadro ?', 'N_A ≈ 6,02 × 10²³ mol⁻¹'],
      ['Relation entre c, n et V ?', 'c = n / V'],
    ],
    quiz: [
      mcq('Quantité de matière dans 88 g de CO₂ (M = 44 g/mol) ?', ['2 mol', '0,5 mol', '44 mol', '132 mol'], 'n = 88 / 44 = 2 mol.'),
      mcq('0,1 mol dissous dans 250 mL. c = ?', ['0,4 mol/L', '0,025 mol/L', '25 mol/L', '2,5 mol/L'], 'c = 0,1 / 0,250 = 0,4 mol/L.'),
      tf('Une dilution conserve la quantité de soluté.', true, 'On ajoute du solvant : n reste identique, donc c₁V₁ = c₂V₂.'),
    ],
    exo: {
      q: 'On veut 100 mL d’une solution à 0,05 mol/L à partir d’une solution mère à 0,5 mol/L. Quel volume de solution mère prélever ?',
      steps: ['Conservation de la quantité : c₁V₁ = c₂V₂.', 'V₁ = c₂V₂ / c₁ = 0,05 × 100 / 0,5.', 'V₁ = 10 mL.'],
      a: '10 mL (facteur de dilution 10)',
    },
  },
  transformations: {
    def: 'Une transformation chimique fait disparaître des réactifs et apparaître des produits ; on la modélise par une équation de réaction équilibrée.',
    points: [
      'Une équation conserve les éléments et les charges.',
      'Le réactif limitant est celui qui disparaît en premier ; il fixe l’avancement maximal.',
      'Un tableau d’avancement suit les quantités en fonction de l’avancement x.',
      'Il existe aussi des transformations physiques (changements d’état) et nucléaires.',
    ],
    ex: 'CH₄ + 2 O₂ → CO₂ + 2 H₂O.',
    trap: 'On équilibre avec les coefficients, jamais en modifiant les formules chimiques.',
    cards: [
      ['Que conserve une équation de réaction ?', 'Les éléments chimiques et les charges.'],
      ['Définition du réactif limitant ?', 'Le réactif entièrement consommé en premier.'],
      ['Outil pour suivre les quantités ?', 'Le tableau d’avancement.'],
    ],
    quiz: [
      mcq('Coefficient devant O₂ dans … H₂ + … O₂ → 2 H₂O ?', ['1', '2', '1/2', '3'], '2 H₂ + O₂ → 2 H₂O : 2 atomes d’oxygène de chaque côté.'),
      mcq('2 mol de H₂ et 2 mol de O₂ pour 2 H₂ + O₂ → 2 H₂O. Réactif limitant ?', ['H₂', 'O₂', 'Aucun', 'Les deux'], 'x_max vaut 2/2 = 1 pour H₂ et 2/1 = 2 pour O₂ : H₂ s’épuise d’abord.'),
      tf('La fusion de la glace est une transformation chimique.', false, 'C’est un changement d’état : une transformation physique.'),
    ],
    exo: {
      q: '3 mol de CH₄ réagissent avec 4 mol de O₂ (CH₄ + 2 O₂ → CO₂ + 2 H₂O). Trouver x_max et le réactif limitant.',
      steps: ['CH₄ : 3 − x = 0 donne x = 3.', 'O₂ : 4 − 2x = 0 donne x = 2.', 'On garde la plus petite valeur : x_max = 2 mol.'],
      a: 'x_max = 2 mol, O₂ limitant',
    },
  },
  mouvement: {
    def: 'Le mouvement d’un objet se décrit par rapport à un référentiel ; on étudie sa trajectoire et l’évolution de son vecteur vitesse.',
    points: [
      'Vitesse moyenne : v = d / Δt.',
      'Mouvement rectiligne uniforme : trajectoire droite et vitesse constante.',
      'Vecteur vitesse : tangent à la trajectoire, dans le sens du mouvement.',
      'Le mouvement est relatif : il dépend du référentiel choisi.',
    ],
    ex: 'Un passager assis est immobile dans le référentiel du train, mais en mouvement dans celui de la Terre.',
    trap: 'Vitesse constante en valeur ne signifie pas mouvement uniforme rectiligne : un virage change la direction.',
    cards: [
      ['Qu’est-ce qu’un référentiel ?', 'L’objet de référence par rapport auquel on décrit le mouvement.'],
      ['Direction du vecteur vitesse ?', 'Tangente à la trajectoire.'],
      ['Mouvement rectiligne uniforme ?', 'Trajectoire droite et vitesse constante.'],
    ],
    quiz: [
      mcq('Un cycliste parcourt 30 km en 1 h 30. Vitesse moyenne ?', ['20 km/h', '45 km/h', '30 km/h', '15 km/h'], '30 / 1,5 = 20 km/h.'),
      mcq('Une voiture qui tourne à 50 km/h constants a un mouvement…', ['circulaire uniforme', 'rectiligne uniforme', 'rectiligne accéléré', 'immobile'], 'La valeur de la vitesse est constante mais sa direction change.'),
      tf('Un objet peut être immobile dans un référentiel et en mouvement dans un autre.', true, 'Le mouvement est relatif au référentiel.'),
    ],
    exo: {
      q: 'Sur une chronophotographie, la balle avance de 4 cm toutes les 0,04 s en ligne droite. Caractériser son mouvement.',
      steps: ['Les points sont alignés : trajectoire rectiligne.', 'Les écarts sont égaux : vitesse constante.', 'v = 0,04 m / 0,04 s = 1 m/s.'],
      a: 'Rectiligne uniforme, v = 1 m/s',
    },
  },
  forces: {
    def: 'Une force modélise une action mécanique ; on la représente par un vecteur (point d’application, direction, sens, valeur en newtons).',
    points: [
      'Poids : P = m × g avec g ≈ 9,8 N/kg sur Terre.',
      'Principe d’inertie : si les forces se compensent, l’objet est immobile ou en mouvement rectiligne uniforme, et réciproquement.',
      'Principe des actions réciproques : A sur B et B sur A sont opposées.',
      'Interaction gravitationnelle : F = G × m_A × m_B / d².',
    ],
    ex: 'Un sac de 5 kg a un poids de 5 × 9,8 = 49 N.',
    trap: 'La masse (kg) ne dépend pas du lieu ; le poids (N) en dépend.',
    cards: [
      ['Formule du poids ?', 'P = m × g'],
      ['Énoncé du principe d’inertie ?', 'Forces qui se compensent ⇔ immobile ou mouvement rectiligne uniforme.'],
      ['Unité d’une force ?', 'Le newton (N).'],
    ],
    quiz: [
      mcq('Poids d’une personne de 60 kg sur la Lune (g = 1,6 N/kg) ?', ['96 N', '60 N', '588 N', '37,5 N'], 'P = 60 × 1,6 = 96 N.'),
      mcq('Une voiture roule en ligne droite à vitesse constante. Les forces…', ['se compensent', 'sont nulles une à une', 'vont vers l’avant', 'sont impossibles à décrire'], 'Principe d’inertie : la somme des forces est nulle.'),
      tf('Si la distance entre deux corps double, la force gravitationnelle est divisée par 2.', false, 'Elle dépend de 1/d² : elle est divisée par 4.'),
    ],
    exo: {
      q: 'Un livre de 0,8 kg est posé sur une table. Faire le bilan des forces (g = 9,8 N/kg).',
      steps: ['Poids P vertical vers le bas : 0,8 × 9,8 ≈ 7,8 N.', 'Réaction de la table R verticale vers le haut.', 'Le livre est immobile : les forces se compensent, donc R = P.'],
      a: 'P = R ≈ 7,8 N, sens opposés',
    },
  },
  energie: {
    def: 'L’énergie se conserve et se transforme. L’énergie mécanique d’un objet est la somme de son énergie cinétique et de son énergie potentielle de pesanteur.',
    points: [
      'Énergie cinétique : Ec = ½ m v² (J, kg, m/s).',
      'Énergie potentielle de pesanteur : Epp = m g h.',
      'Sans frottements, Em = Ec + Epp se conserve.',
      'Puissance : P = E / Δt (W) ; 1 kWh = 3,6 × 10⁶ J.',
    ],
    ex: 'Une balle de 0,5 kg à 4 m/s : Ec = ½ × 0,5 × 16 = 4 J.',
    trap: 'Dans Ec, la vitesse est au carré : doubler la vitesse multiplie l’énergie par 4.',
    cards: [
      ['Formule de l’énergie cinétique ?', 'Ec = ½ m v²'],
      ['Formule de l’énergie potentielle de pesanteur ?', 'Epp = m g h'],
      ['1 kWh en joules ?', '3,6 × 10⁶ J'],
    ],
    quiz: [
      mcq('Un objet chute de 5 m sans frottement (g = 10 N/kg). Vitesse en bas ?', ['10 m/s', '50 m/s', '5 m/s', '100 m/s'], 'm g h = ½ m v² donc v = √(2gh) = √100 = 10 m/s.'),
      mcq('Une bouilloire de 2 000 W chauffe pendant 3 min. Énergie ?', ['360 kJ', '6 kJ', '6 000 kJ', '666 J'], 'E = 2 000 × 180 = 360 000 J.'),
      tf('Avec des frottements, l’énergie mécanique diminue.', true, 'Une partie est transférée sous forme thermique.'),
    ],
    exo: {
      q: 'Une voiture de 1 000 kg passe de 10 m/s à 20 m/s. Calculer la variation d’énergie cinétique.',
      steps: ['Ec₁ = ½ × 1 000 × 10² = 50 000 J.', 'Ec₂ = ½ × 1 000 × 20² = 200 000 J.', 'ΔEc = 200 000 − 50 000.'],
      a: 'ΔEc = 150 000 J = 150 kJ',
    },
  },
  circuits: {
    def: 'Un circuit électrique fait circuler un courant d’intensité I (ampères) sous l’effet d’une tension U (volts).',
    points: [
      'Loi d’Ohm : U = R × I pour un conducteur ohmique.',
      'En série, l’intensité est la même partout et les tensions s’additionnent.',
      'En dérivation, les tensions sont égales et les intensités s’additionnent (loi des nœuds).',
      'Puissance électrique : P = U × I.',
    ],
    ex: 'R = 100 Ω parcourue par 0,05 A : U = 100 × 0,05 = 5 V.',
    trap: 'L’ampèremètre se branche en série, le voltmètre en dérivation.',
    cards: [
      ['Loi d’Ohm ?', 'U = R × I'],
      ['Loi des nœuds ?', 'La somme des intensités qui arrivent égale celle des intensités qui repartent.'],
      ['Branchement d’un voltmètre ?', 'En dérivation.'],
    ],
    quiz: [
      mcq('Deux résistances de 20 Ω et 30 Ω en série. Résistance équivalente ?', ['50 Ω', '12 Ω', '10 Ω', '600 Ω'], 'En série, les résistances s’additionnent.'),
      mcq('Une lampe de 60 W sous 230 V. Intensité ?', ['≈ 0,26 A', '≈ 3,8 A', '13 800 A', '170 A'], 'I = P / U = 60 / 230 ≈ 0,26 A.'),
      tf('Dans un circuit en série, l’intensité est la même partout.', true, 'Il n’y a qu’une seule boucle.'),
    ],
    exo: {
      q: 'Une pile de 9 V alimente une résistance de 450 Ω. Calculer I puis P.',
      steps: ['Loi d’Ohm : I = U / R = 9 / 450.', 'I = 0,02 A = 20 mA.', 'P = U × I = 9 × 0,02 = 0,18 W.'],
      a: 'I = 20 mA, P = 0,18 W',
    },
  },
  ondes: {
    def: 'Une onde est la propagation d’une perturbation sans transport de matière. Une onde périodique a une période T, une fréquence f = 1/T et une longueur d’onde λ = v × T.',
    points: [
      'Le son est une onde mécanique : il a besoin d’un milieu (environ 340 m/s dans l’air).',
      'La lumière se propage même dans le vide, à c ≈ 3,0 × 10⁸ m/s.',
      'λ = v / f.',
      'Niveau sonore en décibels (dB) ; l’oreille humaine perçoit environ 20 Hz à 20 kHz.',
    ],
    ex: 'Un son de 440 Hz dans l’air : λ = 340 / 440 ≈ 0,77 m.',
    trap: 'La fréquence ne change pas quand l’onde change de milieu ; c’est la longueur d’onde qui varie.',
    cards: [
      ['Relation entre λ, v et f ?', 'λ = v / f'],
      ['Vitesse du son dans l’air ?', 'Environ 340 m/s.'],
      ['Le son se propage-t-il dans le vide ?', 'Non : il lui faut un milieu matériel.'],
    ],
    quiz: [
      mcq('Une onde a une période de 2 ms. Sa fréquence ?', ['500 Hz', '2 Hz', '0,5 Hz', '2 000 Hz'], 'f = 1 / 0,002 = 500 Hz.'),
      mcq('Un éclair est vu, le tonnerre entendu 3 s après. Distance de l’orage ?', ['≈ 1 km', '≈ 3 km', '≈ 340 m', '≈ 100 m'], 'd = 340 × 3 ≈ 1 020 m ; la lumière arrive quasi instantanément.'),
      tf('Une onde transporte de la matière.', false, 'Elle transporte de l’énergie, pas de matière.'),
    ],
    exo: {
      q: 'Un sonar émet un signal qui revient 0,4 s plus tard. Le son va à 1 500 m/s dans l’eau. Quelle est la profondeur ?',
      steps: ['Distance aller-retour : 1 500 × 0,4 = 600 m.', 'Le signal fait l’aller et le retour.', 'Profondeur = 600 / 2.'],
      a: '300 m',
    },
  },
  optique: {
    def: 'L’optique géométrique décrit la lumière par des rayons. Elle étudie la réflexion, la réfraction et la formation des images par les lentilles.',
    points: [
      'Réflexion : l’angle de réflexion est égal à l’angle d’incidence.',
      'Réfraction (Snell-Descartes) : n₁ sin i₁ = n₂ sin i₂.',
      'Une lentille convergente a un foyer image F′ ; sa distance focale est f′ = OF′.',
      'Grandissement : γ = A′B′ / AB = OA′ / OA.',
    ],
    ex: 'De l’air (n = 1) vers l’eau (n = 1,33), le rayon se rapproche de la normale.',
    trap: 'Les angles se mesurent par rapport à la normale, pas par rapport à la surface.',
    cards: [
      ['Loi de Snell-Descartes ?', 'n₁ sin i₁ = n₂ sin i₂'],
      ['Où convergent les rayons parallèles à l’axe dans une lentille convergente ?', 'Au foyer image F′.'],
      ['Grandissement ?', 'γ = A′B′ / AB'],
    ],
    quiz: [
      mcq('Rayon incident à 30° sur un miroir. Angle de réflexion ?', ['30°', '60°', '90°', '15°'], 'Loi de la réflexion : angles égaux.'),
      mcq('Passage du verre (n = 1,5) à l’air : le rayon…', ['s’écarte de la normale', 'se rapproche de la normale', 'n’est pas dévié', 'est toujours réfléchi'], 'n diminue, donc sin i₂ > sin i₁.'),
      tf('Un grandissement négatif signifie que l’image est renversée.', true, 'Le signe de γ indique le sens de l’image.'),
    ],
    exo: {
      q: 'Un rayon passe de l’air (n = 1,00) à l’eau (n = 1,33) avec i₁ = 45°. Calculer i₂.',
      steps: ['sin i₂ = n₁ sin i₁ / n₂ = 1,00 × sin 45° / 1,33.', 'sin 45° ≈ 0,707 : sin i₂ ≈ 0,532.', 'i₂ = arcsin(0,532).'],
      a: 'i₂ ≈ 32°',
    },
  },
};
