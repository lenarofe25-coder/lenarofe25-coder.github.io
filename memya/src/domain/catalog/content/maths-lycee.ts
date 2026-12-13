import { mcq, tf, type CompactNotion } from '../../content/types';

export const MATHS_LYCEE: Record<string, CompactNotion> = {
  nombres: {
    def: 'Les ensembles de nombres s’emboîtent : ℕ (entiers naturels) ⊂ ℤ (entiers relatifs) ⊂ 𝔻 (décimaux) ⊂ ℚ (rationnels) ⊂ ℝ (réels).',
    points: [
      'Un décimal s’écrit a/10ⁿ ; un rationnel s’écrit p/q avec q ≠ 0.',
      '√2 et π sont des irrationnels : réels mais pas rationnels.',
      'Un intervalle [a ; b] contient a et b ; ]a ; b[ les exclut.',
      '|x − a| est la distance entre x et a ; |x − a| ≤ r ⇔ x ∈ [a − r ; a + r].',
    ],
    ex: '1/3 est rationnel mais pas décimal ; |x − 2| ≤ 3 ⇔ x ∈ [−1 ; 5].',
    trap: 'Une infinité n’est jamais incluse : on écrit [2 ; +∞[ et jamais [2 ; +∞].',
    cards: [
      ['Ordre d’inclusion des ensembles de nombres ?', 'ℕ ⊂ ℤ ⊂ 𝔻 ⊂ ℚ ⊂ ℝ'],
      ['Que signifie |x − a| ?', 'La distance entre x et a.'],
      ['1/3 est-il décimal ?', 'Non : rationnel, mais pas décimal.'],
    ],
    quiz: [
      mcq('À quel plus petit ensemble appartient −7/2 ?', ['𝔻', 'ℤ', 'ℚ', 'ℕ'], '−7/2 = −3,5 = −35/10 : c’est un décimal, mais pas un entier.'),
      mcq('|x − 1| < 4 équivaut à…', ['x ∈ ]−3 ; 5[', 'x ∈ [−3 ; 5]', 'x ∈ ]−4 ; 4[', 'x < 5'], 'La distance de x à 1 est inférieure strictement à 4 : 1 − 4 < x < 1 + 4.'),
      tf('√9 est un irrationnel.', false, '√9 = 3, un entier.'),
    ],
    exo: {
      q: 'Écrire avec une valeur absolue : x ∈ [2 ; 10].',
      steps: ['Centre de l’intervalle : (2 + 10) / 2 = 6.', 'Rayon : (10 − 2) / 2 = 4.', 'x ∈ [6 − 4 ; 6 + 4] ⇔ |x − 6| ≤ 4.'],
      a: '|x − 6| ≤ 4',
    },
  },
  algebre: {
    def: 'Le calcul algébrique transforme des expressions (développer, factoriser) pour résoudre équations et inéquations, souvent à l’aide d’un tableau de signes.',
    points: [
      'Identités remarquables : (a ± b)² = a² ± 2ab + b² et a² − b² = (a − b)(a + b).',
      'Pour une inéquation, on se ramène à « … ≥ 0 », on factorise, puis on étudie le signe.',
      'ax + b change de signe en x = −b/a ; il a le signe de a à droite de cette valeur.',
      'Un quotient est nul quand son numérateur est nul et son dénominateur non nul.',
    ],
    ex: '(x − 1)(x + 3) ≤ 0 ⇔ x ∈ [−3 ; 1].',
    trap: 'On ne divise pas par une expression dont on ignore le signe, comme x − 2 : on étudie le signe à la place.',
    cards: [
      ['Méthode pour résoudre A(x)B(x) ≥ 0 ?', 'Tableau de signes de chaque facteur, puis règle des signes.'],
      ['Signe de ax + b à droite de −b/a ?', 'Celui de a.'],
      ['Factoriser 4x² − 9', '(2x − 3)(2x + 3)'],
    ],
    quiz: [
      mcq('Solutions de x² < 9 ?', [']−3 ; 3[', ']−∞ ; 3[', ']−3 ; +∞[', '{−3 ; 3}'], 'x² − 9 = (x − 3)(x + 3) < 0 entre les racines −3 et 3.'),
      mcq('Quand (2 − x)/(x + 1) est-il nul ?', ['x = 2', 'x = −1', 'x = 2 ou x = −1', 'jamais'], 'Le numérateur s’annule en 2 ; en −1, c’est le dénominateur qui s’annule, et le quotient n’existe pas.'),
      tf('(x + 2)² = x² + 4', false, 'Il manque le double produit : (x + 2)² = x² + 4x + 4.'),
    ],
    exo: {
      q: 'Résoudre (3 − x)(2x + 4) > 0.',
      steps: ['3 − x s’annule en 3 ; positif avant, négatif après.', '2x + 4 s’annule en −2 ; négatif avant, positif après.', 'Le produit est positif quand les deux facteurs ont le même signe : entre −2 et 3.'],
      a: 'S = ]−2 ; 3[',
    },
  },
  'fonctions-ref': {
    def: 'Les fonctions de référence sont x², 1/x, √x et x³ ; on connaît leurs variations et l’allure de leurs courbes.',
    points: [
      'x² : décroissante sur ]−∞ ; 0], croissante sur [0 ; +∞[, courbe en parabole symétrique.',
      '1/x : définie sur ℝ*, décroissante sur ]−∞ ; 0[ et sur ]0 ; +∞[, courbe en hyperbole.',
      '√x : définie et croissante sur [0 ; +∞[.',
      'x³ : croissante sur ℝ, courbe symétrique par rapport à l’origine.',
    ],
    ex: 'Si 0 < a < b, alors a² < b², √a < √b et 1/a > 1/b.',
    trap: '1/x n’est pas décroissante sur ℝ* entier : −1 < 1 mais 1/(−1) < 1/1.',
    cards: [
      ['Variations de x ↦ x² ?', 'Décroissante sur ]−∞ ; 0], croissante sur [0 ; +∞[.'],
      ['Ensemble de définition de √x ?', '[0 ; +∞['],
      ['Allure de la courbe de 1/x ?', 'Une hyperbole, en deux morceaux.'],
    ],
    quiz: [
      mcq('Si 2 < x < 5, alors x² est dans…', [']4 ; 25[', ']2 ; 5[', ']−25 ; 25[', ']4 ; 10['], 'La fonction carré est croissante sur [0 ; +∞[ : elle conserve l’ordre.'),
      mcq('Laquelle est croissante sur ℝ ?', ['x³', 'x²', '1/x', '√x'], 'x² décroît sur les négatifs, 1/x et √x ne sont pas définies sur tout ℝ.'),
      tf('Si 0 < a < b, alors 1/a < 1/b.', false, 'La fonction inverse est décroissante sur ]0 ; +∞[ : 1/a > 1/b.'),
    ],
    exo: {
      q: 'Résoudre x² ≥ 16.',
      steps: ['x² = 16 pour x = −4 ou x = 4.', 'La parabole est au-dessus de la droite y = 16 à l’extérieur de [−4 ; 4].', 'On inclut les bornes car l’inégalité est large.'],
      a: 'S = ]−∞ ; −4] ∪ [4 ; +∞[',
    },
  },
  vecteurs: {
    def: 'Un vecteur est défini par une direction, un sens et une norme. Le vecteur AB⃗ représente la translation qui envoie A sur B.',
    points: [
      'Coordonnées : AB⃗(x_B − x_A ; y_B − y_A).',
      'Relation de Chasles : AB⃗ + BC⃗ = AC⃗.',
      'u⃗(x ; y) et v⃗(x′ ; y′) sont colinéaires si et seulement si xy′ − x′y = 0.',
      'ABDC est un parallélogramme si et seulement si AB⃗ = CD⃗.',
    ],
    ex: 'A(1 ; 2), B(4 ; −1) : AB⃗(3 ; −3).',
    trap: 'AB⃗ et BA⃗ sont opposés : BA⃗ = −AB⃗.',
    cards: [
      ['Coordonnées de AB⃗ ?', '(x_B − x_A ; y_B − y_A)'],
      ['Relation de Chasles ?', 'AB⃗ + BC⃗ = AC⃗'],
      ['Critère de colinéarité ?', 'xy′ − x′y = 0 (déterminant nul).'],
    ],
    quiz: [
      mcq('u⃗(2 ; −3) et v⃗(−4 ; k) sont colinéaires si k = …', ['6', '−6', '3/2', '−3/2'], '2k − (−4)(−3) = 0 donne 2k − 12 = 0, donc k = 6.'),
      mcq('AB⃗ + BC⃗ + CA⃗ = ?', ['0⃗', 'AC⃗', '2AB⃗', 'CB⃗'], 'Chasles : AB⃗ + BC⃗ = AC⃗, et AC⃗ + CA⃗ = AA⃗ = 0⃗.'),
      tf('Si AB⃗ = DC⃗, alors ABCD est un parallélogramme.', true, 'AB⃗ = DC⃗ ⇔ ABCD parallélogramme (dans cet ordre des sommets).'),
    ],
    exo: {
      q: 'A(1 ; 1), B(5 ; 3), C(7 ; 7). Trouver D pour que ABCD soit un parallélogramme.',
      steps: ['Il faut AB⃗ = DC⃗.', 'AB⃗(4 ; 2) et DC⃗(7 − x ; 7 − y).', '7 − x = 4 donne x = 3 ; 7 − y = 2 donne y = 5.'],
      a: 'D(3 ; 5)',
    },
  },
  droites: {
    def: 'Une droite non verticale a une équation réduite y = mx + p (m : coefficient directeur, p : ordonnée à l’origine). Toute droite a une équation cartésienne ax + by + c = 0.',
    points: [
      'm = (y_B − y_A) / (x_B − x_A) pour deux points A et B d’abscisses différentes.',
      'Un vecteur directeur de ax + by + c = 0 est u⃗(−b ; a).',
      'Deux droites sont parallèles si et seulement si elles ont le même coefficient directeur.',
      'Un système de deux équations linéaires se résout par substitution ou combinaison.',
    ],
    ex: 'Droite passant par (0 ; 1) et (2 ; 5) : m = 2, donc y = 2x + 1.',
    trap: 'Une droite verticale x = k n’a pas d’équation réduite de la forme y = mx + p.',
    cards: [
      ['Formule du coefficient directeur ?', 'm = (y_B − y_A) / (x_B − x_A)'],
      ['Vecteur directeur de ax + by + c = 0 ?', 'u⃗(−b ; a)'],
      ['Condition de parallélisme de deux droites non verticales ?', 'Même coefficient directeur.'],
    ],
    quiz: [
      mcq('Équation réduite de la droite passant par (1 ; 4) et (3 ; 8) ?', ['y = 2x + 2', 'y = 4x', 'y = 2x + 4', 'y = x + 3'], 'm = (8 − 4)/(3 − 1) = 2 ; 4 = 2 × 1 + p donne p = 2.'),
      mcq('Solution du système x + y = 7 ; x − y = 1 ?', ['(4 ; 3)', '(3 ; 4)', '(5 ; 2)', '(6 ; 1)'], 'En additionnant : 2x = 8 donc x = 4, puis y = 3.'),
      tf('Les droites y = 3x + 1 et y = 3x − 5 sont parallèles.', true, 'Même coefficient directeur, 3.'),
    ],
    exo: {
      q: 'Déterminer une équation cartésienne de la droite passant par A(2 ; −1) et de vecteur directeur u⃗(3 ; 2).',
      steps: ['M(x ; y) est sur la droite si AM⃗(x − 2 ; y + 1) est colinéaire à u⃗(3 ; 2).', 'Déterminant nul : 2(x − 2) − 3(y + 1) = 0.', 'On développe : 2x − 4 − 3y − 3 = 0.'],
      a: '2x − 3y − 7 = 0',
    },
  },
  'second-degre': {
    def: 'Un trinôme du second degré s’écrit ax² + bx + c (a ≠ 0). Son discriminant est Δ = b² − 4ac.',
    points: [
      'Si Δ > 0 : deux racines x = (−b ± √Δ) / (2a).',
      'Si Δ = 0 : une racine double x = −b / (2a). Si Δ < 0 : aucune racine réelle.',
      'Forme canonique : a(x − α)² + β avec α = −b/(2a) ; le sommet de la parabole est (α ; β).',
      'Le trinôme a le signe de a, sauf entre ses racines.',
    ],
    ex: 'x² − 5x + 6 : Δ = 25 − 24 = 1, racines 2 et 3.',
    trap: 'Bien prendre le signe de b : pour x² − 5x + 6, b = −5, donc −b = 5.',
    cards: [
      ['Formule du discriminant ?', 'Δ = b² − 4ac'],
      ['Racines si Δ > 0 ?', 'x = (−b ± √Δ) / (2a)'],
      ['Signe du trinôme hors des racines ?', 'Le signe de a.'],
    ],
    quiz: [
      mcq('Racines de x² + x − 6 ?', ['2 et −3', '−2 et 3', '1 et −6', 'aucune'], 'Δ = 1 + 24 = 25 ; x = (−1 ± 5)/2, soit 2 et −3.'),
      mcq('Combien de racines réelles pour 2x² + 3x + 5 ?', ['Aucune', 'Une', 'Deux', 'Une infinité'], 'Δ = 9 − 40 = −31 < 0.'),
      tf('Le sommet de la parabole de x² − 4x + 1 a pour abscisse 2.', true, 'α = −b/(2a) = 4/2 = 2.'),
    ],
    exo: {
      q: 'Résoudre −x² + 2x + 3 ≥ 0.',
      steps: ['Δ = 4 + 12 = 16 ; racines x = (−2 ± 4)/(−2), soit −1 et 3.', 'a = −1 < 0 : le trinôme est négatif à l’extérieur des racines, positif entre elles.', 'Inégalité large : on inclut les racines.'],
      a: 'S = [−1 ; 3]',
    },
  },
  suites: {
    def: 'Une suite (uₙ) associe un nombre à chaque entier n. Arithmétique : uₙ₊₁ = uₙ + r. Géométrique : uₙ₊₁ = q × uₙ.',
    points: [
      'Arithmétique : uₙ = u₀ + nr ; croissante si r > 0.',
      'Géométrique : uₙ = u₀ × qⁿ ; si u₀ > 0, croissante pour q > 1, décroissante pour 0 < q < 1.',
      '1 + 2 + … + n = n(n + 1)/2.',
      '1 + q + … + qⁿ = (1 − qⁿ⁺¹)/(1 − q) pour q ≠ 1.',
    ],
    ex: 'Un capital de 1 000 € placé à 3 % par an vaut 1 000 × 1,03ⁿ après n années.',
    trap: 'Une augmentation de t % par période donne une suite géométrique de raison 1 + t/100, pas t.',
    cards: [
      ['Terme général d’une suite arithmétique ?', 'uₙ = u₀ + nr'],
      ['Terme général d’une suite géométrique ?', 'uₙ = u₀ × qⁿ'],
      ['Somme 1 + 2 + … + n ?', 'n(n + 1)/2'],
    ],
    quiz: [
      mcq('u₀ = 5 et r = 3 (arithmétique). u₁₀ = ?', ['35', '30', '38', '15'], 'u₁₀ = 5 + 10 × 3 = 35.'),
      mcq('Une population baisse de 4 % par an. Raison de la suite ?', ['0,96', '−0,04', '0,04', '1,04'], 'Baisser de 4 % revient à multiplier par 1 − 0,04 = 0,96.'),
      tf('La suite uₙ = 2 × 0,5ⁿ est croissante.', false, 'u₀ = 2 > 0 et 0 < q = 0,5 < 1 : elle est décroissante.'),
    ],
    exo: {
      q: 'Calculer S = 1 + 3 + 9 + … + 3⁶.',
      steps: ['C’est la somme des termes d’une suite géométrique de raison 3, de 3⁰ à 3⁶ (7 termes).', 'S = (1 − 3⁷)/(1 − 3) = (1 − 2187)/(−2).', 'S = 2186/2.'],
      a: 'S = 1093',
    },
  },
  derivation: {
    def: 'Le nombre dérivé f′(a) est le coefficient directeur de la tangente à la courbe de f au point d’abscisse a : f′(a) = lim (f(a + h) − f(a))/h quand h → 0.',
    points: [
      'Tangente en a : y = f′(a)(x − a) + f(a).',
      'Dérivées usuelles : (xⁿ)′ = nxⁿ⁻¹, (1/x)′ = −1/x², (√x)′ = 1/(2√x).',
      '(u + v)′ = u′ + v′, (uv)′ = u′v + uv′, (u/v)′ = (u′v − uv′)/v².',
      'Si f′ > 0 sur un intervalle, f y est croissante ; si f′ < 0, décroissante.',
    ],
    ex: 'f(x) = x³ − 3x : f′(x) = 3x² − 3 = 3(x − 1)(x + 1).',
    trap: '(uv)′ ≠ u′v′ : il faut appliquer la formule du produit.',
    cards: [
      ['Équation de la tangente en a ?', 'y = f′(a)(x − a) + f(a)'],
      ['Dérivée de xⁿ ?', 'nxⁿ⁻¹'],
      ['Lien entre signe de f′ et variations ?', 'f′ > 0 ⇒ f croissante ; f′ < 0 ⇒ f décroissante.'],
    ],
    quiz: [
      mcq('Dérivée de f(x) = 4x³ − 2x + 7 ?', ['12x² − 2', '12x² − 2x', '4x² − 2', '12x³ − 2'], '(4x³)′ = 12x², (−2x)′ = −2, (7)′ = 0.'),
      mcq('Dérivée de x × √x ?', ['√x + x/(2√x)', '1/(2√x)', '√x', 'x/(2√x)'], 'Produit : u′v + uv′ = 1 × √x + x × 1/(2√x) (ce qui vaut aussi (3/2)√x).'),
      tf('Si f′(2) = 0, la tangente en 2 est horizontale.', true, 'Son coefficient directeur est nul.'),
    ],
    exo: {
      q: 'Étudier les variations de f(x) = x² − 6x + 1 sur ℝ.',
      steps: ['f′(x) = 2x − 6.', 'f′(x) < 0 pour x < 3 et f′(x) > 0 pour x > 3.', 'f décroît puis croît : minimum en x = 3, f(3) = 9 − 18 + 1 = −8.'],
      a: 'Décroissante sur ]−∞ ; 3], croissante sur [3 ; +∞[, minimum −8',
    },
  },
  exponentielle: {
    def: 'La fonction exponentielle est l’unique fonction f dérivable sur ℝ telle que f′ = f et f(0) = 1. On la note exp ou eˣ.',
    points: [
      'eˣ > 0 pour tout réel x, et (eˣ)′ = eˣ : elle est strictement croissante.',
      'eᵃ⁺ᵇ = eᵃ × eᵇ ; e⁻ᵃ = 1/eᵃ ; (eᵃ)ⁿ = eⁿᵃ.',
      'eᵃ = eᵇ ⇔ a = b et eᵃ < eᵇ ⇔ a < b.',
      '(e^(ax+b))′ = a × e^(ax+b).',
    ],
    ex: 'eˣ⁺² = e³ ⇔ x + 2 = 3 ⇔ x = 1.',
    trap: 'eᵃ + eᵇ ≠ eᵃ⁺ᵇ : seule la multiplication se transforme en addition des exposants.',
    cards: [
      ['Définition de exp ?', 'Unique fonction dérivable telle que f′ = f et f(0) = 1.'],
      ['eᵃ × eᵇ = ?', 'eᵃ⁺ᵇ'],
      ['Dérivée de e^(3x) ?', '3e^(3x)'],
    ],
    quiz: [
      mcq('Solution de e²ˣ = e⁶ ?', ['x = 3', 'x = 6', 'x = 4', 'x = 12'], 'exp est strictement croissante : 2x = 6, donc x = 3.'),
      mcq('Dérivée de f(x) = x eˣ ?', ['(x + 1)eˣ', 'eˣ', 'x eˣ', 'x eˣ⁻¹'], 'Produit : 1 × eˣ + x × eˣ = (x + 1)eˣ.'),
      tf('e⁻ˣ peut être négatif pour x grand.', false, 'L’exponentielle est strictement positive pour tout réel.'),
    ],
    exo: {
      q: 'Résoudre eˣ (x − 2) < 0.',
      steps: ['eˣ > 0 pour tout x : le signe du produit est celui de x − 2.', 'x − 2 < 0 ⇔ x < 2.', 'Conclusion directe.'],
      a: 'S = ]−∞ ; 2[',
    },
  },
  'trigo-lycee': {
    def: 'Sur le cercle trigonométrique (centre O, rayon 1), un réel x correspond à un point M ; cos x est son abscisse et sin x son ordonnée. Les angles se mesurent en radians : π rad = 180°.',
    points: [
      'cos²x + sin²x = 1 et −1 ≤ cos x, sin x ≤ 1.',
      'Périodicité : cos(x + 2π) = cos x et sin(x + 2π) = sin x.',
      'Valeurs remarquables : cos(π/3) = 1/2, sin(π/6) = 1/2, cos(π/4) = sin(π/4) = √2/2.',
      'cos(−x) = cos x (paire) et sin(−x) = −sin x (impaire).',
    ],
    ex: '90° = π/2 rad ; cos(π/2) = 0 et sin(π/2) = 1.',
    trap: 'La calculatrice doit être en radians quand l’angle est donné en radians.',
    cards: [
      ['Relation fondamentale ?', 'cos²x + sin²x = 1'],
      ['60° en radians ?', 'π/3'],
      ['cos(π/3) ?', '1/2'],
    ],
    quiz: [
      mcq('Combien vaut sin(π/6) ?', ['1/2', '√3/2', '√2/2', '1'], 'Valeur remarquable : sin(30°) = 1/2.'),
      mcq('cos x = 0,6 et x ∈ [0 ; π/2]. sin x = ?', ['0,8', '0,4', '0,64', '−0,8'], 'sin²x = 1 − 0,36 = 0,64 et sin x ≥ 0 sur cet intervalle.'),
      tf('cos(−x) = −cos x', false, 'Le cosinus est pair : cos(−x) = cos x.'),
    ],
    exo: {
      q: 'Convertir 135° en radians et donner cos(135°).',
      steps: ['135° = 135 × π/180 = 3π/4 rad.', '3π/4 = π − π/4 : le point est symétrique de celui de π/4 par rapport à l’axe des ordonnées.', 'cos(3π/4) = −cos(π/4) = −√2/2.'],
      a: '3π/4 rad et cos = −√2/2',
    },
  },
  'produit-scalaire': {
    def: 'Le produit scalaire de u⃗ et v⃗ est le nombre u⃗·v⃗ = ‖u⃗‖ × ‖v⃗‖ × cos(u⃗, v⃗). En repère orthonormé : u⃗·v⃗ = xx′ + yy′.',
    points: [
      'u⃗ et v⃗ sont orthogonaux si et seulement si u⃗·v⃗ = 0.',
      'u⃗·u⃗ = ‖u⃗‖².',
      'Formule de polarisation : u⃗·v⃗ = ½(‖u⃗ + v⃗‖² − ‖u⃗‖² − ‖v⃗‖²).',
      'Al-Kashi : BC² = AB² + AC² − 2 AB × AC × cos Â.',
    ],
    ex: 'u⃗(2 ; 3) et v⃗(3 ; −2) : u⃗·v⃗ = 6 − 6 = 0, ils sont orthogonaux.',
    trap: 'Le produit scalaire est un nombre, pas un vecteur.',
    cards: [
      ['Produit scalaire en coordonnées ?', 'xx′ + yy′'],
      ['Condition d’orthogonalité ?', 'u⃗·v⃗ = 0'],
      ['Formule d’Al-Kashi ?', 'BC² = AB² + AC² − 2 AB × AC × cos Â'],
    ],
    quiz: [
      mcq('u⃗(1 ; 4) · v⃗(−2 ; 3) = ?', ['10', '−2', '14', '5'], '1 × (−2) + 4 × 3 = −2 + 12 = 10.'),
      mcq('‖u⃗‖ = 2, ‖v⃗‖ = 5, angle 60°. u⃗·v⃗ = ?', ['5', '10', '5√3', '0'], '2 × 5 × cos 60° = 10 × 0,5 = 5.'),
      tf('u⃗(3 ; 1) et v⃗(−1 ; 3) sont orthogonaux.', true, '3 × (−1) + 1 × 3 = 0.'),
    ],
    exo: {
      q: 'AB = 5, AC = 8, angle BAC = 60°. Calculer BC.',
      steps: ['Al-Kashi : BC² = 25 + 64 − 2 × 5 × 8 × cos 60°.', 'cos 60° = 0,5 : BC² = 89 − 40 = 49.', 'BC = 7.'],
      a: 'BC = 7',
    },
  },
  'probas-cond': {
    def: 'La probabilité de B sachant A (P(A) ≠ 0) est P_A(B) = P(A ∩ B) / P(A).',
    points: [
      'Dans un arbre pondéré, la somme des branches issues d’un même nœud vaut 1.',
      'Probabilité d’un chemin : produit des probabilités le long du chemin.',
      'Probabilités totales : P(B) = P(A ∩ B) + P(Ā ∩ B).',
      'A et B sont indépendants si P(A ∩ B) = P(A) × P(B).',
    ],
    ex: 'P(A) = 0,3 et P_A(B) = 0,5 : P(A ∩ B) = 0,15.',
    trap: 'P_A(B) et P_B(A) sont en général différentes.',
    cards: [
      ['Formule de P_A(B) ?', 'P(A ∩ B) / P(A)'],
      ['Formule des probabilités totales (partition A, Ā) ?', 'P(B) = P(A ∩ B) + P(Ā ∩ B)'],
      ['Définition de l’indépendance ?', 'P(A ∩ B) = P(A) × P(B)'],
    ],
    quiz: [
      mcq('P(A) = 0,4, P_A(B) = 0,5, P_Ā(B) = 0,2. P(B) = ?', ['0,32', '0,7', '0,1', '0,28'], 'P(B) = 0,4 × 0,5 + 0,6 × 0,2 = 0,2 + 0,12 = 0,32.'),
      mcq('P(A) = 0,5, P(B) = 0,4, indépendants. P(A ∩ B) = ?', ['0,2', '0,9', '0,1', '0,45'], 'Indépendance : 0,5 × 0,4 = 0,2.'),
      tf('Les branches partant d’un même nœud ont une somme égale à 1.', true, 'Elles représentent une partition de l’univers.'),
    ],
    exo: {
      q: '2 % d’une population est malade. Un test détecte 95 % des malades et donne 3 % de faux positifs. Quelle est la probabilité d’être malade quand le test est positif ?',
      steps: ['P(M ∩ T) = 0,02 × 0,95 = 0,019.', 'P(T) = 0,019 + 0,98 × 0,03 = 0,019 + 0,0294 = 0,0484.', 'P_T(M) = 0,019 / 0,0484 ≈ 0,39.'],
      a: 'Environ 0,39 (39 %)',
    },
  },
  'variables-aleatoires': {
    def: 'Une variable aléatoire X associe un nombre à chaque issue d’une expérience. Sa loi donne P(X = xᵢ) pour chaque valeur possible.',
    points: [
      'Espérance : E(X) = Σ xᵢ P(X = xᵢ), la moyenne théorique.',
      'Variance : V(X) = Σ (xᵢ − E(X))² P(X = xᵢ) ; écart type σ = √V(X).',
      'Formule de König-Huygens : V(X) = E(X²) − E(X)².',
      'Un jeu est équitable quand l’espérance du gain est nulle.',
    ],
    ex: 'Gain de 10 € avec probabilité 0,2, sinon −2 € : E = 2 − 1,6 = 0,4 €.',
    trap: 'La somme des probabilités de la loi doit valoir 1 : c’est une vérification utile.',
    cards: [
      ['Formule de l’espérance ?', 'E(X) = Σ xᵢ P(X = xᵢ)'],
      ['Écart type ?', 'σ = √V(X)'],
      ['Quand un jeu est-il équitable ?', 'Quand E(gain) = 0.'],
    ],
    quiz: [
      mcq('X vaut 0, 1, 2 avec les probabilités 0,5 ; 0,3 ; 0,2. E(X) = ?', ['0,7', '1', '0,5', '1,2'], '0 × 0,5 + 1 × 0,3 + 2 × 0,2 = 0,7.'),
      mcq('E(X) = 2 et E(X²) = 5. V(X) = ?', ['1', '3', '9', '√3'], 'König-Huygens : 5 − 2² = 1.'),
      tf('Une variance peut être négative.', false, 'C’est une moyenne de carrés : elle est toujours positive ou nulle.'),
    ],
    exo: {
      q: 'Mise : 2 €. On lance un dé : avec un 6, on reçoit 9 € ; sinon, rien. Le jeu est-il équitable ?',
      steps: ['Gain net : 9 − 2 = 7 € avec probabilité 1/6 ; −2 € avec probabilité 5/6.', 'E = 7/6 − 10/6 = −3/6 = −0,5 €.', 'L’espérance n’est pas nulle.'],
      a: 'Non : on perd en moyenne 0,50 € par partie',
    },
  },
};
