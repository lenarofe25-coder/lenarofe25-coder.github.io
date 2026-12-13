import { mcq, tf, type CompactNotion } from '../../content/types';

export const MATHS_COLLEGE: Record<string, CompactNotion> = {
  relatifs: {
    def: 'Un nombre relatif est un nombre muni d’un signe : positif (+) ou négatif (−). Sa distance à zéro est sa valeur sans le signe.',
    points: [
      'Addition de deux nombres de même signe : on additionne les distances à zéro et on garde le signe.',
      'Addition de signes contraires : on soustrait les distances à zéro et on prend le signe de celui qui en a la plus grande.',
      'Soustraire un nombre revient à ajouter son opposé : a − b = a + (−b).',
      'Produit ou quotient : deux signes identiques donnent +, deux signes différents donnent −.',
    ],
    ex: '(−7) + 4 = −3 ; (−7) − (−4) = −7 + 4 = −3 ; (−3) × (−5) = 15.',
    trap: 'Entre deux nombres négatifs, le plus grand est celui qui a la plus petite distance à zéro : −2 > −9.',
    cards: [
      ['Comment soustrait-on un nombre relatif ?', 'On ajoute son opposé : a − b = a + (−b).'],
      ['Signe d’un produit de deux nombres négatifs ?', 'Positif : (−) × (−) = (+).'],
      ['Qui est le plus grand : −2 ou −9 ?', '−2, car il est plus proche de zéro.'],
    ],
    quiz: [
      mcq('Combien vaut (−8) + 3 ?', ['−5', '5', '−11', '11'], 'Signes contraires : 8 − 3 = 5, et on garde le signe de −8, qui a la plus grande distance à zéro.'),
      mcq('Combien vaut (−6) × (−4) ?', ['24', '−24', '−10', '10'], 'Deux facteurs négatifs : le produit est positif, et 6 × 4 = 24.'),
      tf('5 − (−3) = 2', false, 'Soustraire −3 revient à ajouter 3 : 5 − (−3) = 5 + 3 = 8.'),
    ],
    exo: {
      q: 'Calculer A = −4 − (−9) + (−2) × 3.',
      steps: ['Priorité à la multiplication : (−2) × 3 = −6.', 'Soustraire −9 revient à ajouter 9 : −4 + 9 = 5.', 'Puis 5 + (−6) = −1.'],
      a: 'A = −1',
    },
  },
  arithmetique: {
    def: 'L’arithmétique étudie les nombres entiers : diviseurs, multiples et nombres premiers. Un nombre premier a exactement deux diviseurs, 1 et lui-même.',
    points: [
      'a est un multiple de b quand a = b × k avec k entier ; b est alors un diviseur de a.',
      'Critères de divisibilité : par 2 (chiffre des unités pair), par 3 (somme des chiffres divisible par 3), par 5 (finit par 0 ou 5), par 9 (somme des chiffres divisible par 9).',
      'Tout entier supérieur à 1 se décompose de façon unique en produit de facteurs premiers.',
      'Cette décomposition sert à simplifier des fractions et à trouver des diviseurs communs.',
    ],
    ex: '84 = 2 × 42 = 2 × 2 × 21 = 2² × 3 × 7.',
    trap: '1 n’est pas un nombre premier : il n’a qu’un seul diviseur.',
    cards: [
      ['Définition d’un nombre premier ?', 'Un entier qui a exactement deux diviseurs : 1 et lui-même.'],
      ['Critère de divisibilité par 3 ?', 'La somme de ses chiffres est divisible par 3.'],
      ['Décomposition de 60 en facteurs premiers ?', '60 = 2² × 3 × 5.'],
    ],
    quiz: [
      mcq('Lequel de ces nombres est premier ?', ['29', '27', '21', '1'], '29 n’est divisible que par 1 et 29. 27 = 3 × 9, 21 = 3 × 7, et 1 n’a qu’un diviseur.'),
      mcq('Quelle est la décomposition de 90 ?', ['2 × 3² × 5', '2 × 45', '9 × 10', '2² × 3 × 5'], '90 = 2 × 45 = 2 × 3 × 15 = 2 × 3 × 3 × 5 = 2 × 3² × 5 ; les autres écritures ne sont pas en facteurs premiers ou sont fausses.'),
      tf('471 est divisible par 3.', true, '4 + 7 + 1 = 12, qui est divisible par 3, donc 471 l’est aussi (471 = 3 × 157).'),
    ],
    exo: {
      q: 'Décomposer 126 en produit de facteurs premiers, puis simplifier la fraction 126/84.',
      steps: ['126 = 2 × 63 = 2 × 3 × 21 = 2 × 3² × 7.', '84 = 2² × 3 × 7.', 'Facteurs communs : 2 × 3 × 7 = 42. Donc 126/84 = (42 × 3)/(42 × 2).'],
      a: '126 = 2 × 3² × 7 et 126/84 = 3/2',
    },
  },
  fractions: {
    def: 'Une fraction a/b (b ≠ 0) représente le quotient de a par b. On ne change pas sa valeur en multipliant ou divisant numérateur et dénominateur par un même nombre non nul.',
    points: [
      'Additionner ou soustraire : mettre au même dénominateur, puis ajouter les numérateurs.',
      'Multiplier : numérateur × numérateur et dénominateur × dénominateur.',
      'Diviser par une fraction revient à multiplier par son inverse.',
      'Simplifier : diviser numérateur et dénominateur par leur plus grand diviseur commun.',
    ],
    ex: '2/3 + 1/4 = 8/12 + 3/12 = 11/12 ; (3/5) ÷ (9/10) = 3/5 × 10/9 = 30/45 = 2/3.',
    trap: 'On n’additionne jamais les dénominateurs : 1/2 + 1/3 ≠ 2/5.',
    cards: [
      ['Comment divise-t-on par une fraction ?', 'On multiplie par son inverse : a/b ÷ c/d = a/b × d/c.'],
      ['Première étape pour additionner deux fractions ?', 'Les mettre au même dénominateur.'],
      ['Que vaut 3/4 × 8/9 simplifié ?', '24/36 = 2/3.'],
    ],
    quiz: [
      mcq('Combien vaut 1/2 + 1/3 ?', ['5/6', '2/5', '2/6', '1/6'], 'Dénominateur commun 6 : 3/6 + 2/6 = 5/6.'),
      mcq('Combien vaut 2/3 ÷ 4/5 ?', ['5/6', '8/15', '10/12', '6/5'], '2/3 × 5/4 = 10/12 = 5/6.'),
      tf('14/21 est égale à 2/3.', true, '14 = 7 × 2 et 21 = 7 × 3 : on simplifie par 7.'),
    ],
    exo: {
      q: 'Calculer B = 5/6 − 1/4 × 2/3 et donner le résultat simplifié.',
      steps: ['Priorité au produit : 1/4 × 2/3 = 2/12 = 1/6.', 'B = 5/6 − 1/6 = 4/6.', 'On simplifie par 2.'],
      a: 'B = 2/3',
    },
  },
  puissances: {
    def: 'Pour un entier n ≥ 1, aⁿ est le produit de n facteurs égaux à a. Par convention a⁰ = 1 et a⁻ⁿ = 1/aⁿ (a ≠ 0).',
    points: [
      'aᵐ × aⁿ = aᵐ⁺ⁿ et aᵐ / aⁿ = aᵐ⁻ⁿ.',
      '(aᵐ)ⁿ = aᵐˣⁿ et (ab)ⁿ = aⁿbⁿ.',
      'Notation scientifique : a × 10ⁿ avec 1 ≤ a < 10.',
      '10⁻³ = 0,001 : l’exposant négatif compte les rangs après la virgule.',
    ],
    ex: '0,00052 = 5,2 × 10⁻⁴ ; 10³ × 10⁵ = 10⁸.',
    trap: '(−3)² = 9 mais −3² = −9 : sans parenthèses, la puissance ne porte que sur 3.',
    cards: [
      ['aᵐ × aⁿ = ?', 'aᵐ⁺ⁿ'],
      ['Forme de l’écriture scientifique ?', 'a × 10ⁿ avec 1 ≤ a < 10 et n entier.'],
      ['Que vaut 10⁻² ?', '0,01'],
    ],
    quiz: [
      mcq('Écriture scientifique de 45 000 ?', ['4,5 × 10⁴', '45 × 10³', '4,5 × 10³', '0,45 × 10⁵'], 'Il faut 1 ≤ a < 10 : 45 000 = 4,5 × 10 000 = 4,5 × 10⁴.'),
      mcq('Combien vaut 2³ × 2⁴ ?', ['2⁷', '2¹²', '4⁷', '2¹'], 'Même base : on ajoute les exposants, 3 + 4 = 7.'),
      tf('−2⁴ = 16', false, 'La puissance porte sur 2 seulement : −2⁴ = −(2⁴) = −16. C’est (−2)⁴ qui vaut 16.'),
    ],
    exo: {
      q: 'Donner l’écriture scientifique de C = (3 × 10⁵) × (4 × 10⁻²).',
      steps: ['On regroupe : C = (3 × 4) × (10⁵ × 10⁻²).', '3 × 4 = 12 et 10⁵ × 10⁻² = 10³, donc C = 12 × 10³.', '12 n’est pas entre 1 et 10 : 12 = 1,2 × 10¹, donc C = 1,2 × 10⁴.'],
      a: 'C = 1,2 × 10⁴',
    },
  },
  proportionnalite: {
    def: 'Deux grandeurs sont proportionnelles quand on passe de l’une à l’autre en multipliant toujours par le même nombre, le coefficient de proportionnalité.',
    points: [
      'Dans un tableau de proportionnalité, les quotients y/x sont tous égaux.',
      'Quatrième proportionnelle : si a/b = c/x alors x = b × c / a (produit en croix).',
      'Appliquer t % : multiplier par t/100. Augmenter de t % : multiplier par 1 + t/100.',
      'Une situation de proportionnalité se représente par des points alignés avec l’origine.',
    ],
    ex: '3 kg coûtent 7,20 € : 5 kg coûtent 7,20 × 5 / 3 = 12 €.',
    trap: 'Une baisse de 20 % puis une hausse de 20 % ne ramènent pas au prix initial : 100 × 0,8 × 1,2 = 96.',
    cards: [
      ['Par quoi multiplie-t-on pour augmenter de 15 % ?', 'Par 1,15.'],
      ['Comment reconnaître la proportionnalité sur un graphique ?', 'Points alignés sur une droite passant par l’origine.'],
      ['Produit en croix : si 4/6 = 10/x, x = ?', 'x = 6 × 10 / 4 = 15.'],
    ],
    quiz: [
      mcq('Un article à 80 € baisse de 25 %. Nouveau prix ?', ['60 €', '55 €', '75 €', '20 €'], 'Baisser de 25 % revient à multiplier par 0,75 : 80 × 0,75 = 60 €.'),
      mcq('5 cahiers coûtent 9 €. Combien coûtent 8 cahiers ?', ['14,40 €', '12 €', '16 €', '13,50 €'], 'Prix d’un cahier : 9 / 5 = 1,80 €, donc 8 × 1,80 = 14,40 €.'),
      tf('L’âge et la taille d’un enfant sont proportionnels.', false, 'La taille n’est pas multipliée par 2 quand l’âge double : ce n’est pas une situation de proportionnalité.'),
    ],
    exo: {
      q: 'Un prix de 50 € augmente de 10 % puis baisse de 10 %. Quel est le prix final ? Quel pourcentage global ?',
      steps: ['Hausse : 50 × 1,10 = 55 €.', 'Baisse : 55 × 0,90 = 49,50 €.', 'Coefficient global : 1,10 × 0,90 = 0,99, soit une baisse de 1 %.'],
      a: '49,50 €, soit −1 %',
    },
  },
  litteral: {
    def: 'Le calcul littéral manipule des expressions contenant des lettres. Développer transforme un produit en somme ; factoriser transforme une somme en produit.',
    points: [
      'Simple distributivité : k(a + b) = ka + kb.',
      'Double distributivité : (a + b)(c + d) = ac + ad + bc + bd.',
      'Identités remarquables : (a + b)² = a² + 2ab + b² ; (a − b)² = a² − 2ab + b² ; (a + b)(a − b) = a² − b².',
      'Factoriser : repérer un facteur commun ou reconnaître une identité remarquable.',
    ],
    ex: '(x + 3)² = x² + 6x + 9 ; x² − 25 = (x − 5)(x + 5).',
    trap: '(a + b)² ≠ a² + b² : il ne faut pas oublier le double produit 2ab.',
    cards: [
      ['(a − b)² = ?', 'a² − 2ab + b²'],
      ['Factoriser x² − 49', '(x − 7)(x + 7)'],
      ['Développer 3(2x − 5)', '6x − 15'],
    ],
    quiz: [
      mcq('Développer (x + 4)²', ['x² + 8x + 16', 'x² + 16', 'x² + 4x + 16', '2x + 8'], 'Identité (a + b)² = a² + 2ab + b² avec a = x et b = 4 : 2 × x × 4 = 8x.'),
      mcq('Factoriser 6x² + 9x', ['3x(2x + 3)', '3(2x² + 3)', 'x(6x + 9x)', '6x(x + 9)'], 'Le facteur commun est 3x : 6x² = 3x × 2x et 9x = 3x × 3.'),
      tf('(2x − 1)(2x + 1) = 4x² − 1', true, 'C’est (a − b)(a + b) = a² − b² avec a = 2x et b = 1.'),
    ],
    exo: {
      q: 'Développer et réduire D = (2x + 3)(x − 4) − x(x − 1).',
      steps: ['(2x + 3)(x − 4) = 2x² − 8x + 3x − 12 = 2x² − 5x − 12.', 'x(x − 1) = x² − x.', 'D = 2x² − 5x − 12 − x² + x : attention au signe moins devant la parenthèse.'],
      a: 'D = x² − 4x − 12',
    },
  },
  equations: {
    def: 'Résoudre une équation, c’est trouver toutes les valeurs de l’inconnue qui rendent l’égalité vraie. On peut ajouter, soustraire, multiplier ou diviser (par un nombre non nul) les deux membres.',
    points: [
      'Équation du premier degré : isoler x en regroupant les x d’un côté et les nombres de l’autre.',
      'Équation produit nul : A × B = 0 si et seulement si A = 0 ou B = 0.',
      'Inéquation : multiplier ou diviser par un nombre négatif change le sens de l’inégalité.',
      'Mettre en équation : choisir l’inconnue, traduire l’énoncé, résoudre, puis vérifier et conclure.',
    ],
    ex: '3x − 5 = x + 7 ⇔ 2x = 12 ⇔ x = 6.',
    trap: 'Dans −2x > 6, on divise par −2 et le sens change : x < −3.',
    cards: [
      ['Que dit la règle du produit nul ?', 'Un produit est nul si et seulement si l’un au moins des facteurs est nul.'],
      ['Que se passe-t-il quand on divise une inéquation par un négatif ?', 'Le sens de l’inégalité change.'],
      ['Solutions de (x − 2)(x + 5) = 0 ?', 'x = 2 ou x = −5.'],
    ],
    quiz: [
      mcq('Solution de 4x + 3 = 2x − 9 ?', ['−6', '6', '−3', '3'], '4x − 2x = −9 − 3, donc 2x = −12 et x = −6.'),
      mcq('Solutions de (2x − 6)(x + 1) = 0 ?', ['3 et −1', '6 et −1', '3 et 1', '−3 et 1'], '2x − 6 = 0 donne x = 3 ; x + 1 = 0 donne x = −1.'),
      tf('−3x ≤ 12 équivaut à x ≤ −4.', false, 'En divisant par −3, le sens change : x ≥ −4.'),
    ],
    exo: {
      q: 'Un rectangle a un périmètre de 46 cm et sa longueur mesure 5 cm de plus que sa largeur. Trouver ses dimensions.',
      steps: ['Soit x la largeur ; la longueur vaut x + 5.', 'Périmètre : 2(x + x + 5) = 46, donc 4x + 10 = 46.', '4x = 36, d’où x = 9 ; longueur 14. Vérification : 2(9 + 14) = 46.'],
      a: 'Largeur 9 cm, longueur 14 cm',
    },
  },
  fonctions: {
    def: 'Une fonction f associe à chaque nombre x un unique nombre f(x), appelé image de x. Si f(x) = y, x est un antécédent de y.',
    points: [
      'Fonction linéaire : f(x) = ax, représentée par une droite passant par l’origine (proportionnalité).',
      'Fonction affine : f(x) = ax + b ; a est le coefficient directeur, b l’ordonnée à l’origine.',
      'Un nombre a une seule image, mais peut avoir plusieurs antécédents (ou aucun).',
      'Coefficient directeur entre deux points : a = (f(x₂) − f(x₁)) / (x₂ − x₁).',
    ],
    ex: 'f(x) = 2x − 3 : l’image de 4 est 5 ; l’antécédent de 7 est 5, car 2x − 3 = 7 donne x = 5.',
    trap: 'Ne pas confondre image (on calcule f(x)) et antécédent (on résout f(x) = y).',
    cards: [
      ['Forme d’une fonction affine ?', 'f(x) = ax + b'],
      ['Que représente b dans ax + b ?', 'L’ordonnée à l’origine : f(0) = b.'],
      ['Image de 3 par f(x) = x² − 1 ?', 'f(3) = 8'],
    ],
    quiz: [
      mcq('f(x) = −3x + 2. Image de −1 ?', ['5', '−1', '−5', '1'], 'f(−1) = −3 × (−1) + 2 = 3 + 2 = 5.'),
      mcq('Coefficient directeur de la droite passant par (1 ; 3) et (4 ; 9) ?', ['2', '3', '6', '1/2'], 'a = (9 − 3) / (4 − 1) = 6 / 3 = 2.'),
      tf('Une fonction linéaire est une fonction affine particulière.', true, 'C’est le cas b = 0 : f(x) = ax + 0.'),
    ],
    exo: {
      q: 'Déterminer la fonction affine f telle que f(2) = 1 et f(5) = 7.',
      steps: ['a = (7 − 1) / (5 − 2) = 6 / 3 = 2.', 'f(x) = 2x + b et f(2) = 1 donne 4 + b = 1, donc b = −3.', 'Vérification : f(5) = 10 − 3 = 7.'],
      a: 'f(x) = 2x − 3',
    },
  },
  pythagore: {
    def: 'Dans un triangle rectangle, le carré de l’hypoténuse est égal à la somme des carrés des deux autres côtés : BC² = AB² + AC² si le triangle est rectangle en A.',
    points: [
      'L’hypoténuse est le côté opposé à l’angle droit, et le plus long.',
      'Le théorème calcule une longueur quand on connaît les deux autres.',
      'Réciproque : si BC² = AB² + AC², alors le triangle est rectangle en A.',
      'Contraposée : si l’égalité est fausse, le triangle n’est pas rectangle.',
    ],
    ex: 'Côtés de l’angle droit 6 et 8 : hypoténuse² = 36 + 64 = 100, hypoténuse = 10.',
    trap: 'Pour calculer un petit côté, on soustrait : AB² = BC² − AC².',
    cards: [
      ['Énoncé du théorème de Pythagore ?', 'Triangle rectangle en A : BC² = AB² + AC².'],
      ['À quoi sert la réciproque ?', 'À prouver qu’un triangle est rectangle.'],
      ['Hypoténuse si les côtés de l’angle droit valent 5 et 12 ?', '√(25 + 144) = √169 = 13.'],
    ],
    quiz: [
      mcq('Triangle rectangle d’hypoténuse 10 et d’un côté 6. L’autre côté ?', ['8', '4', '√136', '16'], '10² − 6² = 100 − 36 = 64, donc le côté vaut 8.'),
      mcq('Un triangle de côtés 7, 24 et 25 est-il rectangle ?', ['Oui, car 7² + 24² = 25²', 'Non, car 7 + 24 ≠ 25', 'On ne peut pas savoir', 'Oui, car 25 est le plus grand'], '49 + 576 = 625 = 25² : d’après la réciproque, il est rectangle.'),
      tf('Le théorème de Pythagore s’applique à tous les triangles.', false, 'Seulement aux triangles rectangles.'),
    ],
    exo: {
      q: 'Une échelle de 5 m est posée contre un mur ; son pied est à 1,4 m du mur. À quelle hauteur touche-t-elle le mur ?',
      steps: ['Le mur et le sol forment un angle droit ; l’échelle est l’hypoténuse.', 'h² = 5² − 1,4² = 25 − 1,96 = 23,04.', 'h = √23,04 = 4,8.'],
      a: '4,8 m',
    },
  },
  thales: {
    def: 'Si deux droites sécantes en A sont coupées par deux droites parallèles (BC) et (MN), avec M sur (AB) et N sur (AC), alors AM/AB = AN/AC = MN/BC.',
    points: [
      'Les longueurs d’un même triangle se placent sur la même ligne de l’égalité.',
      'Le théorème calcule des longueurs dans une configuration de Thalès.',
      'Réciproque : si AM/AB = AN/AC et les points sont dans le même ordre, alors (MN) ∥ (BC).',
      'Il existe une configuration « en papillon » où les triangles sont opposés par le sommet.',
    ],
    ex: 'AM = 3, AB = 9, BC = 12 et (MN) ∥ (BC) : MN = 12 × 3 / 9 = 4.',
    trap: 'L’égalité des rapports ne vaut que si les droites sont parallèles : il faut le justifier.',
    cards: [
      ['Condition indispensable pour appliquer Thalès ?', 'Deux droites parallèles coupant deux sécantes.'],
      ['À quoi sert la réciproque de Thalès ?', 'À prouver que deux droites sont parallèles.'],
      ['Rapports égaux de Thalès ?', 'AM/AB = AN/AC = MN/BC'],
    ],
    quiz: [
      mcq('(MN) ∥ (BC), AM = 2, AB = 5, AC = 10. AN = ?', ['4', '25', '2,5', '7'], 'AN/AC = AM/AB donc AN = 10 × 2 / 5 = 4.'),
      mcq('Que montre la réciproque de Thalès ?', ['Un parallélisme', 'Un angle droit', 'Une égalité d’aires', 'Un alignement'], 'Elle permet de conclure que deux droites sont parallèles.'),
      tf('Les rapports de Thalès restent vrais si les droites ne sont pas parallèles.', false, 'Le parallélisme est l’hypothèse indispensable du théorème.'),
    ],
    exo: {
      q: 'A, M, B alignés et A, N, C alignés dans le même ordre. AM = 4, AB = 10, AN = 6, AC = 15. (MN) et (BC) sont-elles parallèles ?',
      steps: ['AM/AB = 4/10 = 0,4.', 'AN/AC = 6/15 = 0,4.', 'Rapports égaux et points dans le même ordre : la réciproque s’applique.'],
      a: 'Oui, (MN) ∥ (BC)',
    },
  },
  trigo: {
    def: 'Dans un triangle rectangle, pour un angle aigu : cos = adjacent/hypoténuse, sin = opposé/hypoténuse, tan = opposé/adjacent (moyen mnémotechnique : SOH-CAH-TOA).',
    points: [
      'Le côté adjacent touche l’angle sans être l’hypoténuse ; l’opposé lui fait face.',
      'Avec un angle et une longueur, on calcule une autre longueur.',
      'Avec deux longueurs, on retrouve l’angle grâce aux touches cos⁻¹, sin⁻¹ ou tan⁻¹.',
      'Le cosinus et le sinus d’un angle aigu sont compris entre 0 et 1.',
    ],
    ex: 'Hypoténuse 10 et angle 30° : côté opposé = 10 × sin 30° = 5.',
    trap: 'La calculatrice doit être réglée en degrés.',
    cards: [
      ['cos d’un angle aigu ?', 'Côté adjacent / hypoténuse.'],
      ['tan d’un angle aigu ?', 'Côté opposé / côté adjacent.'],
      ['Moyen mnémotechnique ?', 'SOH-CAH-TOA'],
    ],
    quiz: [
      mcq('Triangle rectangle : adjacent 4, hypoténuse 8. Angle ?', ['60°', '30°', '45°', '90°'], 'cos = 4/8 = 0,5 et cos⁻¹(0,5) = 60°.'),
      mcq('Quelle formule donne le côté opposé à partir de l’adjacent ?', ['opposé = adjacent × tan', 'opposé = adjacent × cos', 'opposé = adjacent / sin', 'opposé = adjacent × sin'], 'tan = opposé / adjacent, donc opposé = adjacent × tan.'),
      tf('Le sinus d’un angle aigu peut valoir 1,2.', false, 'Le côté opposé est plus court que l’hypoténuse : le sinus est inférieur à 1.'),
    ],
    exo: {
      q: 'Une rampe de 6 m fait un angle de 10° avec le sol. Quelle hauteur atteint-elle ? (au cm près)',
      steps: ['La rampe est l’hypoténuse ; la hauteur est le côté opposé à l’angle.', 'h = 6 × sin 10°.', 'sin 10° ≈ 0,1736, donc h ≈ 1,04.'],
      a: 'Environ 1,04 m',
    },
  },
  stats: {
    def: 'Les statistiques résument une série de données par des indicateurs : la moyenne et la médiane (position), l’étendue (dispersion).',
    points: [
      'Moyenne : somme des valeurs divisée par l’effectif ; pondérée, chaque valeur est multipliée par son effectif.',
      'Médiane : valeur qui partage la série rangée par ordre croissant en deux groupes de même effectif.',
      'Étendue : plus grande valeur moins plus petite valeur.',
      'La médiane est moins sensible que la moyenne aux valeurs extrêmes.',
    ],
    ex: 'Série 3, 7, 8, 12, 20 : moyenne 10, médiane 8, étendue 17.',
    trap: 'Il faut ranger la série avant de chercher la médiane.',
    cards: [
      ['Définition de l’étendue ?', 'Valeur maximale − valeur minimale.'],
      ['Médiane d’une série d’effectif pair ?', 'La moyenne des deux valeurs centrales.'],
      ['Indicateur le moins sensible aux valeurs extrêmes ?', 'La médiane.'],
    ],
    quiz: [
      mcq('Médiane de 4, 9, 2, 7 ?', ['5,5', '7', '4', '5'], 'Rangée : 2, 4, 7, 9. Les deux valeurs centrales sont 4 et 7 : (4 + 7) / 2 = 5,5.'),
      mcq('Notes 12 (coefficient 2) et 15 (coefficient 1). Moyenne ?', ['13', '13,5', '14', '27'], '(12 × 2 + 15) / 3 = 39 / 3 = 13.'),
      tf('L’étendue de 5, 18, 11 est 13.', true, '18 − 5 = 13.'),
    ],
    exo: {
      q: 'Notes : 8, 14, 11, 17, 9, 13. Calculer la moyenne, la médiane et l’étendue.',
      steps: ['Somme = 72, effectif 6 : moyenne = 12.', 'Série rangée : 8, 9, 11, 13, 14, 17 ; valeurs centrales 11 et 13 : médiane 12.', 'Étendue : 17 − 8 = 9.'],
      a: 'Moyenne 12, médiane 12, étendue 9',
    },
  },
  probas: {
    def: 'Une probabilité mesure la chance qu’un événement se produise, entre 0 (impossible) et 1 (certain). En cas d’équiprobabilité : P(A) = nombre d’issues favorables / nombre d’issues possibles.',
    points: [
      'La somme des probabilités de toutes les issues vaut 1.',
      'L’événement contraire de A (non A) a pour probabilité 1 − P(A).',
      'Deux événements incompatibles ne peuvent pas se produire en même temps.',
      'Pour deux épreuves successives, un arbre permet de lister les issues.',
    ],
    ex: 'Dé équilibré : P(nombre pair) = 3/6 = 1/2.',
    trap: 'Une probabilité ne dépasse jamais 1 : un résultat de 1,2 signale une erreur.',
    cards: [
      ['Formule en cas d’équiprobabilité ?', 'P(A) = issues favorables / issues possibles.'],
      ['Probabilité de l’événement contraire ?', 'P(non A) = 1 − P(A).'],
      ['Probabilité de tirer un as dans un jeu de 32 cartes ?', '4/32 = 1/8.'],
    ],
    quiz: [
      mcq('Urne : 3 rouges, 5 bleues. P(rouge) ?', ['3/8', '3/5', '5/8', '1/3'], '3 issues favorables sur 8 boules au total.'),
      mcq('P(A) = 0,35. P(non A) ?', ['0,65', '0,35', '−0,35', '1,35'], 'P(non A) = 1 − 0,35 = 0,65.'),
      tf('Avec un dé équilibré, P(obtenir 7) = 0.', true, 'C’est un événement impossible.'),
    ],
    exo: {
      q: 'On lance deux pièces équilibrées. Quelle est la probabilité d’obtenir au moins un pile ?',
      steps: ['Issues : PP, PF, FP, FF, soit 4 issues équiprobables.', 'Contraire de « au moins un pile » : FF, de probabilité 1/4.', 'P = 1 − 1/4.'],
      a: '3/4',
    },
  },
};
