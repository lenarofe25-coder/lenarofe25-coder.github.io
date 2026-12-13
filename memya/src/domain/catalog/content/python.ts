import { mcq, tf, type CompactNotion } from '../../content/types';

export const PYTHON: Record<string, CompactNotion> = {
  types: {
    def: 'En Python, une variable est un nom qui référence une valeur. Le type appartient à la valeur : int, float, str, bool, None…',
    points: [
      'Typage dynamique : x = 3 puis x = "trois" est permis.',
      'type(x) donne le type ; int("42") ou str(42) convertissent.',
      '/ renvoie toujours un float ; // est la division entière ; % le reste.',
      'Les chaînes sont immuables ; f-string : f"Bonjour {nom}".',
    ],
    ex: '7 / 2 vaut 3.5 ; 7 // 2 vaut 3 ; 7 % 2 vaut 1.',
    trap: 'input() renvoie toujours une chaîne : il faut int(input()) pour obtenir un nombre.',
    cards: [
      ['Résultat de 10 // 3 ?', '3'],
      ['Type renvoyé par input() ?', 'str'],
      ['Comment insérer une variable dans une chaîne ?', 'Avec une f-string : f"…{variable}…"'],
    ],
    quiz: [
      mcq('Que vaut "3" + "4" ?', ['"34"', '7', '"7"', 'une erreur'], 'L’addition de chaînes les concatène.'),
      mcq('type(5 / 1) ?', ['float', 'int', 'str', 'bool'], '/ renvoie toujours un float : 5.0.'),
      tf('En Python, une variable doit être déclarée avec son type.', false, 'Le typage est dynamique ; les annotations sont facultatives.'),
    ],
    exo: {
      q: 'Écrire un programme qui demande l’âge de l’utilisateur et affiche son âge dans 10 ans.',
      steps: ['Lire et convertir : age = int(input("Âge ? ")).', 'Calculer : futur = age + 10.', 'Afficher : print(f"Dans 10 ans : {futur} ans").'],
      a: 'age = int(input("Âge ? "))\nprint(f"Dans 10 ans : {age + 10} ans")',
    },
  },
  conditions: {
    def: 'Les instructions if / elif / else exécutent un bloc selon qu’une condition est vraie ou fausse. Les blocs sont délimités par l’indentation.',
    points: [
      'Comparaisons : ==, !=, <, <=, >, >= ; opérateurs logiques : and, or, not.',
      'Le premier bloc dont la condition est vraie est exécuté ; les autres sont ignorés.',
      'Sont « faux » : 0, "", [], None et False.',
      'Comparaison enchaînée : 0 <= x < 10.',
    ],
    ex: 'if note >= 10:\n    print("Admis")\nelse:\n    print("Ajourné")',
    trap: '= affecte une valeur, == la compare : if x = 3 est une erreur de syntaxe.',
    cards: [
      ['Opérateur d’égalité ?', '=='],
      ['Mot-clé pour « sinon si » ?', 'elif'],
      ['La liste vide est-elle vraie ou fausse ?', 'Fausse.'],
    ],
    quiz: [
      mcq('x = 15. Quel bloc s’exécute ?\nif x > 10: A\nelif x > 5: B\nelse: C', ['A', 'B', 'A et B', 'C'], 'Seule la première condition vraie compte.'),
      mcq('Valeur de not (3 > 2 and 1 > 2) ?', ['True', 'False', 'None', 'une erreur'], '3 > 2 and 1 > 2 vaut False ; not False vaut True.'),
      tf('En Python, l’indentation est facultative.', false, 'Elle définit les blocs ; une mauvaise indentation provoque une IndentationError.'),
    ],
    exo: {
      q: 'Écrire une fonction mention(note) qui renvoie "TB" si note ≥ 16, "B" si note ≥ 14, "AB" si note ≥ 12, sinon "".',
      steps: ['Tester du plus grand seuil au plus petit.', 'Utiliser if / elif / else.', 'Renvoyer la chaîne vide par défaut.'],
      a: 'def mention(note):\n    if note >= 16: return "TB"\n    elif note >= 14: return "B"\n    elif note >= 12: return "AB"\n    return ""',
    },
  },
  boucles: {
    def: 'Une boucle répète des instructions : for parcourt une séquence, while répète tant qu’une condition est vraie.',
    points: [
      'range(n) produit 0 … n − 1 ; range(a, b, pas) aussi est possible.',
      'break quitte la boucle ; continue passe au tour suivant.',
      'enumerate(liste) donne l’indice et la valeur à chaque tour.',
      'Une boucle while doit faire évoluer sa condition, sinon elle tourne à l’infini.',
    ],
    ex: 'for i in range(1, 4):\n    print(i)  # 1, 2, 3',
    trap: 'range(1, 10) s’arrête à 9 : la borne de fin est exclue.',
    cards: [
      ['Valeurs de range(3) ?', '0, 1, 2'],
      ['Rôle de break ?', 'Sortir immédiatement de la boucle.'],
      ['Pour avoir l’indice et la valeur ?', 'enumerate(liste)'],
    ],
    quiz: [
      mcq('Combien de tours fait for i in range(2, 10, 2) ?', ['4', '5', '8', '10'], 'i vaut 2, 4, 6 et 8.'),
      mcq('Que vaut s après :\ns = 0\nfor i in range(4): s += i', ['6', '10', '4', '0'], '0 + 1 + 2 + 3 = 6.'),
      tf('continue arrête définitivement la boucle.', false, 'continue saute au tour suivant ; c’est break qui arrête.'),
    ],
    exo: {
      q: 'Calculer la somme des entiers de 1 à 100 avec une boucle.',
      steps: ['Initialiser total = 0.', 'Parcourir range(1, 101) et ajouter i à total.', 'Vérifier avec la formule : 100 × 101 / 2.'],
      a: 'total = 0\nfor i in range(1, 101):\n    total += i\n# total == 5050',
    },
  },
  fonctions: {
    def: 'Une fonction regroupe des instructions réutilisables. On la définit avec def, elle reçoit des paramètres et renvoie une valeur avec return.',
    points: [
      'Sans return, une fonction renvoie None.',
      'Paramètres par défaut : def saluer(nom="toi").',
      'Portée : une variable créée dans la fonction est locale.',
      'Une docstring décrit la fonction ; les annotations de type sont facultatives.',
    ],
    ex: 'def carre(x: float) -> float:\n    return x * x',
    trap: 'print affiche une valeur, return la renvoie : on ne peut pas réutiliser ce qui est seulement affiché.',
    cards: [
      ['Mot-clé pour définir une fonction ?', 'def'],
      ['Que renvoie une fonction sans return ?', 'None'],
      ['Différence entre print et return ?', 'print affiche ; return transmet une valeur à l’appelant.'],
    ],
    quiz: [
      mcq('def f(a, b=2): return a * b\nf(3) vaut…', ['6', '3', '5', 'une erreur'], 'b prend sa valeur par défaut, 2.'),
      mcq('Que renvoie : def g(): print("hi")', ['None', '"hi"', 'True', '0'], 'Elle affiche hi mais ne renvoie rien explicitement.'),
      tf('Une variable définie dans une fonction est accessible partout ensuite.', false, 'Elle est locale à la fonction.'),
    ],
    exo: {
      q: 'Écrire une fonction est_pair(n) qui renvoie True si n est pair.',
      steps: ['Un nombre est pair si le reste de la division par 2 est nul.', 'Utiliser l’opérateur %.', 'Renvoyer directement l’expression booléenne.'],
      a: 'def est_pair(n):\n    return n % 2 == 0',
    },
  },
  listes: {
    def: 'Une liste est une séquence ordonnée et modifiable : [1, 2, 3]. Ses éléments sont indexés à partir de 0.',
    points: [
      'Accès : l[0] pour le premier élément, l[-1] pour le dernier ; tranche : l[1:3].',
      'Méthodes : append, insert, remove, pop, sort ; len(l) donne la taille.',
      'Compréhension : [x * x for x in range(5) if x % 2 == 0].',
      'Un tuple (1, 2) est une séquence non modifiable.',
    ],
    ex: 'l = [3, 1, 2]; l.sort() donne [1, 2, 3].',
    trap: 'b = a ne copie pas la liste : les deux noms désignent la même liste. Pour copier : b = a.copy().',
    cards: [
      ['Dernier élément d’une liste l ?', 'l[-1]'],
      ['Ajouter un élément à la fin ?', 'l.append(x)'],
      ['Résultat de [1, 2, 3, 4][1:3] ?', '[2, 3]'],
    ],
    quiz: [
      mcq('[x * 2 for x in [1, 2, 3]] vaut…', ['[2, 4, 6]', '[1, 2, 3, 1, 2, 3]', '[1, 4, 9]', '12'], 'Chaque élément est doublé.'),
      mcq('a = [1, 2]; b = a; b.append(3). Que vaut a ?', ['[1, 2, 3]', '[1, 2]', '[3]', 'une erreur'], 'a et b désignent la même liste.'),
      tf('Un tuple peut être modifié après sa création.', false, 'Les tuples sont immuables.'),
    ],
    exo: {
      q: 'À partir de notes = [12, 8, 15, 9, 17], construire la liste des notes supérieures ou égales à 10, puis leur moyenne.',
      steps: ['Filtrer : ok = [n for n in notes if n >= 10], soit [12, 15, 17].', 'Moyenne : sum(ok) / len(ok).', '44 / 3 ≈ 14,67.'],
      a: 'ok = [n for n in notes if n >= 10]\nmoy = sum(ok) / len(ok)  # ≈ 14.67',
    },
  },
  dicts: {
    def: 'Un dictionnaire associe des clés uniques à des valeurs : {"nom": "Ana", "age": 17}. L’accès par clé est très rapide.',
    points: [
      'd["nom"] lit une valeur et lève KeyError si la clé est absente ; d.get("nom", défaut) est plus sûr.',
      'd["ville"] = "Lyon" ajoute ou modifie une entrée.',
      'Parcours : for cle, valeur in d.items().',
      'Les clés doivent être immuables (str, int, tuple).',
    ],
    ex: 'compte = {}\nfor mot in mots:\n    compte[mot] = compte.get(mot, 0) + 1',
    trap: 'Une liste ne peut pas servir de clé de dictionnaire : elle est modifiable.',
    cards: [
      ['Lire une clé sans risque d’erreur ?', 'd.get(cle, defaut)'],
      ['Parcourir les clés et les valeurs ?', 'for k, v in d.items()'],
      ['Tester si une clé existe ?', '"cle" in d'],
    ],
    quiz: [
      mcq('d = {"a": 1}; d.get("b", 0) vaut…', ['0', 'None', 'une KeyError', '1'], 'La valeur par défaut est renvoyée.'),
      mcq('len({"x": 1, "y": 2, "x": 3}) ?', ['2', '3', '1', 'une erreur'], 'Les clés sont uniques : la seconde "x" remplace la première.'),
      tf('Un tuple peut être une clé de dictionnaire.', true, 'Il est immuable, donc hachable (s’il ne contient que des éléments immuables).'),
    ],
    exo: {
      q: 'Compter les occurrences de chaque lettre de "banane".',
      steps: ['Créer un dictionnaire vide.', 'Pour chaque lettre : c[l] = c.get(l, 0) + 1.', 'Résultat attendu : b → 1, a → 2, n → 2, e → 1.'],
      a: 'c = {}\nfor l in "banane":\n    c[l] = c.get(l, 0) + 1\n# {"b": 1, "a": 2, "n": 2, "e": 1}',
    },
  },
  exceptions: {
    def: 'Une exception signale une erreur à l’exécution. try / except permet de l’intercepter et de réagir sans planter.',
    points: [
      'Exceptions courantes : ValueError, TypeError, KeyError, IndexError, ZeroDivisionError, FileNotFoundError.',
      'Intercepter une exception précise, pas toutes : except ValueError.',
      'else s’exécute s’il n’y a pas eu d’erreur ; finally s’exécute toujours.',
      'raise lève une exception volontairement.',
    ],
    ex: 'try:\n    n = int(saisie)\nexcept ValueError:\n    print("Nombre invalide")',
    trap: 'Un except nu (sans type) masque aussi les bugs ; il faut cibler l’erreur attendue.',
    cards: [
      ['Exception de int("abc") ?', 'ValueError'],
      ['Quand s’exécute finally ?', 'Toujours, qu’il y ait eu une erreur ou non.'],
      ['Lever une erreur soi-même ?', 'raise ValueError("message")'],
    ],
    quiz: [
      mcq('Exception levée par [1, 2][5] ?', ['IndexError', 'KeyError', 'ValueError', 'TypeError'], 'L’indice dépasse la taille de la liste.'),
      mcq('Exception levée par 1 + "2" ?', ['TypeError', 'ValueError', 'SyntaxError', 'aucune'], 'On ne peut pas additionner un int et une str.'),
      tf('Le bloc else d’un try s’exécute uniquement s’il n’y a pas eu d’exception.', true, 'C’est sa raison d’être.'),
    ],
    exo: {
      q: 'Écrire une fonction division(a, b) qui renvoie a / b, ou None si b vaut 0.',
      steps: ['Placer le calcul dans un try.', 'Intercepter ZeroDivisionError.', 'Renvoyer None dans ce cas.'],
      a: 'def division(a, b):\n    try:\n        return a / b\n    except ZeroDivisionError:\n        return None',
    },
  },
  fichiers: {
    def: 'Python lit et écrit des fichiers avec open(). Le gestionnaire de contexte with ferme automatiquement le fichier.',
    points: [
      'Modes : "r" (lecture), "w" (écriture, écrase le contenu), "a" (ajout), "b" (binaire).',
      'Préciser l’encodage : open(chemin, encoding="utf-8").',
      'for ligne in f parcourt le fichier ligne par ligne, sans tout charger en mémoire.',
      'Modules utiles : csv, json, pathlib.',
    ],
    ex: 'with open("notes.txt", encoding="utf-8") as f:\n    for ligne in f:\n        print(ligne.strip())',
    trap: 'Le mode "w" efface le fichier existant ; pour ajouter du contenu, utiliser "a".',
    cards: [
      ['Pourquoi utiliser with open(...) ?', 'Le fichier est fermé automatiquement, même en cas d’erreur.'],
      ['Mode pour ajouter à la fin d’un fichier ?', '"a"'],
      ['Lire un fichier JSON ?', 'json.load(f)'],
    ],
    quiz: [
      mcq('Que fait open("log.txt", "w") sur un fichier existant ?', ['Il vide le fichier', 'Il ajoute à la fin', 'Il lève une erreur', 'Il le lit'], '"w" tronque le fichier.'),
      mcq('Quel module lit facilement un CSV ?', ['csv', 'os', 'math', 'random'], 'csv.reader ou csv.DictReader.'),
      tf('ligne.strip() supprime le retour à la ligne final.', true, 'strip enlève les espaces et sauts de ligne aux extrémités.'),
    ],
    exo: {
      q: 'Compter le nombre de lignes non vides d’un fichier texte.',
      steps: ['Ouvrir avec with open(chemin, encoding="utf-8").', 'Parcourir les lignes et garder celles où ligne.strip() n’est pas vide.', 'Compter avec sum.'],
      a: 'with open(chemin, encoding="utf-8") as f:\n    n = sum(1 for l in f if l.strip())',
    },
  },
  poo: {
    def: 'La programmation orientée objet regroupe données (attributs) et comportements (méthodes) dans des classes ; un objet est une instance de classe.',
    points: [
      '__init__ initialise l’objet ; self désigne l’instance courante.',
      'Héritage : class Chien(Animal) réutilise et spécialise Animal.',
      'super().__init__(...) appelle le constructeur parent.',
      'Encapsulation : un préfixe _ signale un attribut interne, par convention.',
    ],
    ex: 'class Compte:\n    def __init__(self, solde=0):\n        self.solde = solde\n    def deposer(self, m):\n        self.solde += m',
    trap: 'Oublier self dans la définition d’une méthode provoque une TypeError à l’appel.',
    cards: [
      ['Rôle de __init__ ?', 'Initialiser les attributs d’un nouvel objet.'],
      ['Que représente self ?', 'L’instance sur laquelle la méthode est appelée.'],
      ['Syntaxe de l’héritage ?', 'class Enfant(Parent):'],
    ],
    quiz: [
      mcq('c = Compte(100); c.deposer(50); c.solde ?', ['150', '100', '50', 'une erreur'], 'deposer ajoute 50 au solde initial.'),
      mcq('Pour appeler le constructeur de la classe parente…', ['super().__init__()', 'parent()', 'self.__init__()', 'base()'], 'super() donne accès à la classe parente.'),
      tf('Une classe peut avoir plusieurs instances indépendantes.', true, 'Chaque objet a ses propres attributs.'),
    ],
    exo: {
      q: 'Créer une classe Rectangle avec largeur, hauteur et une méthode aire().',
      steps: ['Définir __init__(self, largeur, hauteur) et stocker les attributs.', 'Définir aire(self), qui renvoie largeur × hauteur.', 'Tester : Rectangle(3, 4).aire() vaut 12.'],
      a: 'class Rectangle:\n    def __init__(self, l, h):\n        self.l, self.h = l, h\n    def aire(self):\n        return self.l * self.h',
    },
  },
  complexite: {
    def: 'La complexité mesure comment le temps (ou la mémoire) d’un algorithme croît avec la taille n des données ; on la note en O(…).',
    points: [
      'O(1) constant, O(log n) logarithmique, O(n) linéaire, O(n log n), O(n²) quadratique.',
      'Une boucle sur n éléments donne O(n) ; deux boucles imbriquées, O(n²).',
      'La recherche dichotomique dans une liste triée est en O(log n).',
      'Le test x in liste est en O(n) ; x in set ou x in dict est en O(1) en moyenne.',
    ],
    ex: 'Pour n = 1 000 000, la recherche dichotomique fait environ 20 comparaisons, contre jusqu’à un million pour une recherche linéaire.',
    trap: 'O(n²) n’est pas « deux fois plus lent » que O(n) : l’écart grandit avec n.',
    cards: [
      ['Complexité de la recherche dichotomique ?', 'O(log n)'],
      ['Deux boucles imbriquées sur n éléments ?', 'O(n²)'],
      ['Complexité de x in set ?', 'O(1) en moyenne'],
    ],
    quiz: [
      mcq('Complexité de sorted() en Python ?', ['O(n log n)', 'O(n)', 'O(n²)', 'O(1)'], 'Timsort est en O(n log n) dans le pire cas.'),
      mcq('Pour tester souvent l’appartenance d’un élément, le mieux est…', ['un set', 'une liste', 'un tuple', 'une chaîne'], 'Les ensembles sont des tables de hachage.'),
      tf('Si n double, un algorithme en O(n²) prend environ 4 fois plus de temps.', true, '(2n)² = 4n².'),
    ],
    exo: {
      q: 'Détecter si une liste contient un doublon, d’abord en O(n²), puis en O(n).',
      steps: ['O(n²) : comparer chaque paire (i, j) avec i < j.', 'O(n) : parcourir en ajoutant à un set ; si l’élément y est déjà, c’est un doublon.', 'Raccourci : len(set(l)) != len(l).'],
      a: 'def doublon(l):\n    vus = set()\n    for x in l:\n        if x in vus: return True\n        vus.add(x)\n    return False',
    },
  },
};
