import { mcq, tf, type CompactNotion } from '../../content/types';

export const PHILOSOPHIE: Record<string, CompactNotion> = {
  dissertation: {
    def: 'La dissertation est une réflexion argumentée qui répond à une question en partant d’un problème. Elle comprend une introduction, un développement en deux ou trois parties et une conclusion.',
    points: [
      'Analyser le sujet : définir chaque terme et repérer les présupposés.',
      'Problématiser : montrer pourquoi la question ne va pas de soi, en formulant une tension entre deux réponses possibles.',
      'Construire un plan progressif : chaque partie dépasse les limites de la précédente.',
      'Chaque argument s’appuie sur un exemple et, si possible, sur un auteur expliqué.',
    ],
    ex: '« Peut-on être libre sans loi ? » La loi semble contraindre, mais sans elle règne la loi du plus fort.',
    trap: 'Réciter un cours ou empiler des citations sans les relier à la question ne constitue pas une dissertation.',
    cards: [
      ['Première étape d’une dissertation ?', 'Analyser le sujet et définir ses termes.'],
      ['Qu’est-ce que problématiser ?', 'Montrer la tension qui rend la question difficile.'],
      ['Contenu d’une conclusion ?', 'Le bilan du parcours et une réponse nette à la question.'],
    ],
    quiz: [
      mcq('Une bonne problématique…', ['fait apparaître une tension entre deux réponses', 'reformule le sujet avec d’autres mots', 'annonce le plan', 'cite un auteur'], 'Elle montre pourquoi la question fait vraiment problème.'),
      mcq('Le plan d’une dissertation doit être…', ['progressif', 'chronologique', 'thématique sans lien', 'toujours « oui / non »'], 'Chaque partie dépasse les limites de la précédente.'),
      tf('Une citation suffit à prouver une thèse.', false, 'Une citation doit être expliquée et discutée : un argument d’autorité ne prouve rien.'),
    ],
    exo: {
      q: 'Proposer une problématique pour « Le travail rend-il libre ? ».',
      steps: ['Définir : travail (activité transformant la nature, souvent contrainte), libre (agir par soi-même).', 'Tension : le travail est une contrainte vitale, mais il permet aussi de se réaliser et de s’émanciper.', 'Formuler la question sous forme de paradoxe.'],
      a: 'Comment une activité imposée par la nécessité pourrait-elle être aussi le moyen par lequel l’humain se libère ?',
    },
  },
  explication: {
    def: 'L’explication de texte met en évidence la thèse d’un auteur, le problème qu’il traite et la façon dont il argumente, avant d’en évaluer la portée.',
    points: [
      'Dégager la thèse (ce que l’auteur affirme) et le problème (la question à laquelle il répond).',
      'Repérer la structure : les étapes du raisonnement et les connecteurs logiques.',
      'Expliquer ligne à ligne : définir les notions et illustrer par des exemples.',
      'Évaluer : intérêt, limites et éventuelles objections.',
    ],
    ex: 'Les connecteurs « or », « donc », « mais » signalent les articulations logiques du texte.',
    trap: 'La paraphrase répète le texte autrement sans expliquer ; il faut dire pourquoi l’auteur affirme ce qu’il affirme.',
    cards: [
      ['Différence entre thèse et problème ?', 'La thèse est la réponse de l’auteur ; le problème est la question à laquelle il répond.'],
      ['Qu’est-ce que la paraphrase ?', 'Redire le texte sans l’expliquer : c’est à éviter.'],
      ['Que révèlent les connecteurs logiques ?', 'La structure de l’argumentation.'],
    ],
    quiz: [
      mcq('Dans l’introduction d’une explication, on présente…', ['le thème, la thèse, le problème et le plan du texte', 'la biographie de l’auteur', 'son avis personnel', 'un résumé de l’œuvre entière'], 'L’introduction situe et annonce le mouvement du texte.'),
      mcq('Le connecteur « or » introduit généralement…', ['une seconde prémisse', 'une conclusion', 'un exemple', 'une concession'], 'Dans un syllogisme : A, or B, donc C.'),
      tf('On peut discuter la thèse de l’auteur dans une explication.', true, 'Après l’avoir comprise, on peut en évaluer la portée et les limites.'),
    ],
    exo: {
      q: 'Repérer la structure de l’argument : « Tous les hommes désirent être heureux ; or nul n’est heureux sans sagesse ; donc il faut chercher la sagesse. »',
      steps: ['Prémisse 1 : un fait universel, le désir de bonheur.', 'Prémisse 2, introduite par « or » : une condition, la sagesse.', 'Conclusion, introduite par « donc » : une prescription.'],
      a: 'Un syllogisme : constat, condition, conclusion pratique',
    },
  },
  conscience: {
    def: 'La conscience est la présence de l’esprit à lui-même et au monde : savoir ce que l’on pense, ressent ou fait. On distingue la conscience spontanée de la conscience réfléchie.',
    points: [
      'Descartes : « Je pense, donc je suis » ; la conscience est une première certitude, qui résiste au doute.',
      'Husserl : « toute conscience est conscience de quelque chose » (intentionnalité).',
      'La conscience morale juge le bien et le mal de nos actes.',
      'Elle fonde la responsabilité et l’identité personnelle (Locke).',
    ],
    ex: 'Conduire en pensant à autre chose : la conscience est spontanée, non réfléchie.',
    trap: 'Conscience psychologique (savoir que l’on pense) et conscience morale (juger le bien et le mal) ne doivent pas être confondues.',
    cards: [
      ['Que dit le cogito de Descartes ?', '« Je pense, donc je suis » : première certitude qui résiste au doute.'],
      ['Qu’est-ce que l’intentionnalité (Husserl) ?', 'Toute conscience est conscience de quelque chose.'],
      ['Conscience morale ?', 'La faculté de juger le bien et le mal de ses actes.'],
    ],
    quiz: [
      mcq('Quel auteur fonde la certitude sur le « cogito » ?', ['Descartes', 'Freud', 'Hume', 'Marx'], 'Méditations métaphysiques (1641) et Discours de la méthode (1637).'),
      mcq('Pour Locke, l’identité personnelle repose sur…', ['la mémoire et la conscience', 'le corps', 'l’âme immatérielle', 'le nom'], 'Je suis la même personne tant que ma conscience relie mes souvenirs.'),
      tf('Pour Husserl, la conscience est d’abord fermée sur elle-même.', false, 'Elle est toujours tournée vers un objet : c’est l’intentionnalité.'),
    ],
    exo: {
      q: 'Expliquer en quoi la conscience fonde la responsabilité.',
      steps: ['Être responsable, c’est répondre de ses actes.', 'On ne peut en répondre que si l’on savait ce que l’on faisait.', 'C’est pourquoi le droit atténue la responsabilité en cas d’abolition du discernement.'],
      a: 'Sans conscience de ses actes, il n’y a pas d’imputabilité',
    },
  },
  inconscient: {
    def: 'L’inconscient désigne, chez Freud, une part du psychisme inaccessible directement à la conscience, faite de désirs refoulés qui influencent pourtant nos pensées et nos actes.',
    points: [
      'Le refoulement écarte de la conscience les désirs jugés inacceptables.',
      'Les rêves, lapsus et actes manqués sont des manifestations de l’inconscient.',
      'Seconde topique : le ça (pulsions), le moi (arbitre) et le surmoi (interdits).',
      'Objection d’Alain et de Sartre : l’inconscient peut servir d’excuse ; Sartre parle de « mauvaise foi ».',
    ],
    ex: 'Dire « je déclare la séance close » au lieu d’« ouverte » trahit un désir caché (exemple donné par Freud).',
    trap: 'L’inconscient freudien n’est pas le simple « non conscient » comme la digestion : il est dynamique et refoulé.',
    cards: [
      ['Qu’est-ce que le refoulement ?', 'Le mécanisme qui écarte de la conscience un désir inacceptable.'],
      ['Trois instances de la seconde topique ?', 'Le ça, le moi et le surmoi.'],
      ['Critique de Sartre ?', 'L’inconscient peut devenir une mauvaise foi qui fuit la responsabilité.'],
    ],
    quiz: [
      mcq('Pour Freud, le rêve est…', ['la réalisation déguisée d’un désir', 'un message des dieux', 'un simple bruit du cerveau', 'une prémonition'], 'L’Interprétation du rêve (1900).'),
      mcq('Le surmoi représente…', ['les interdits intériorisés', 'les pulsions', 'la perception', 'la raison pure'], 'Il vient de l’éducation et de la société.'),
      tf('Pour Sartre, invoquer l’inconscient peut être une forme de mauvaise foi.', true, 'Il refuse l’idée d’un psychisme qui nous détermine à notre insu.'),
    ],
    exo: {
      q: 'L’hypothèse de l’inconscient supprime-t-elle la responsabilité ? Donner deux arguments opposés.',
      steps: ['Pour : si des forces inconnues me déterminent, je ne choisis pas vraiment.', 'Contre : la psychanalyse vise à rendre conscient ce qui ne l’était pas, donc à rendre plus libre.', 'Nuance : l’inconscient explique sans excuser.'],
      a: 'Elle limite la transparence à soi, mais appelle à davantage de lucidité, non à l’irresponsabilité',
    },
  },
  langage: {
    def: 'Le langage est la faculté d’exprimer et de communiquer la pensée au moyen de signes. Une langue est un système de signes propre à une communauté.',
    points: [
      'Saussure : le signe unit un signifiant (son, forme) et un signifié (concept) ; leur lien est arbitraire.',
      'Le langage humain se distingue de la communication animale par sa créativité et sa double articulation.',
      'Benveniste montre, à partir des abeilles, que leur code est fixe et sans dialogue.',
      'Austin : certains énoncés agissent (« je le promets ») ; ce sont des performatifs.',
    ],
    ex: '« Arbre », « tree » et « Baum » désignent le même concept : le signe est arbitraire.',
    trap: 'Langage (faculté), langue (système) et parole (usage individuel) ne sont pas synonymes.',
    cards: [
      ['Les deux faces du signe chez Saussure ?', 'Le signifiant et le signifié.'],
      ['Qu’est-ce qu’un énoncé performatif ?', 'Un énoncé qui accomplit une action, comme « je vous déclare unis ».'],
      ['Qu’est-ce que l’arbitraire du signe ?', 'Aucun lien naturel n’unit le mot et le concept.'],
    ],
    quiz: [
      mcq('Qui a étudié la « danse » des abeilles pour la distinguer du langage humain ?', ['Benveniste', 'Descartes', 'Kant', 'Platon'], 'Problèmes de linguistique générale (1966).'),
      mcq('« Je déclare la séance ouverte » est un énoncé…', ['performatif', 'descriptif', 'interrogatif', 'poétique'], 'Le prononcer, c’est ouvrir la séance.'),
      tf('Pour Saussure, le lien entre signifiant et signifié est naturel.', false, 'Il est arbitraire, c’est-à-dire conventionnel.'),
    ],
    exo: {
      q: 'Le langage trahit-il la pensée ? Construire deux arguments opposés.',
      steps: ['Oui : les mots sont généraux et ne saisissent pas la singularité d’un vécu (Bergson).', 'Non : c’est en mots que la pensée se précise ; on ne pense que dans le langage (Hegel).', 'Nuance : l’ineffable est peut-être souvent une pensée encore confuse.'],
      a: 'Le langage limite l’expression du vécu, mais il est aussi la condition d’une pensée claire',
    },
  },
  liberte: {
    def: 'Être libre, c’est agir par soi-même. On distingue la liberté de faire ce que l’on veut, le libre arbitre (pouvoir de choisir) et l’autonomie (obéir à la loi que l’on se donne).',
    points: [
      'Spinoza : se croire libre, c’est ignorer les causes qui nous déterminent.',
      'Sartre : « l’homme est condamné à être libre » ; l’existence précède l’essence.',
      'Rousseau : « l’obéissance à la loi qu’on s’est prescrite est liberté ».',
      'La liberté politique se garantit par le droit.',
    ],
    ex: 'Fumer « librement » alors qu’on est dépendant : faire ce que l’on veut n’est pas toujours être libre.',
    trap: 'La liberté n’est pas l’absence de toute contrainte : sans règles, le plus fort domine.',
    cards: [
      ['Définition de l’autonomie ?', 'Obéir à la loi que l’on se donne à soi-même.'],
      ['Thèse de Spinoza sur le libre arbitre ?', 'C’est une illusion née de l’ignorance des causes.'],
      ['Formule de Sartre ?', '« L’homme est condamné à être libre. »'],
    ],
    quiz: [
      mcq('« L’obéissance à la loi qu’on s’est prescrite est liberté » : de qui est cette phrase ?', ['Rousseau', 'Hobbes', 'Nietzsche', 'Épicure'], 'Du contrat social, livre I, chapitre 8.'),
      mcq('Pour Spinoza, l’homme se croit libre parce qu’il…', ['ignore les causes de ses désirs', 'possède une âme', 'vit en société', 'a une volonté infinie'], 'Comme une pierre qui croirait choisir sa chute.'),
      tf('Pour Sartre, la nature humaine détermine nos choix.', false, 'L’existence précède l’essence : nous nous définissons par nos actes.'),
    ],
    exo: {
      q: 'Distinguer « faire ce que je veux » et « être libre » à l’aide d’un exemple.',
      steps: ['Faire ce que je veux suppose de suivre mes désirs immédiats.', 'Ces désirs peuvent être subis (addiction, publicité).', 'Être libre suppose de juger ses désirs : c’est l’autonomie.'],
      a: 'Céder à une envie n’est pas forcément libre ; la liberté implique la réflexion sur ses désirs',
    },
  },
  devoir: {
    def: 'Le devoir est ce que l’on doit faire, par obligation morale ou légale. Pour Kant, agir moralement, c’est agir par devoir, par respect pour la loi morale.',
    points: [
      'Kant : agir par devoir, et pas seulement conformément au devoir.',
      'L’impératif catégorique commande sans condition : agir selon une maxime que l’on peut vouloir universelle.',
      'L’impératif hypothétique est conditionnel : « si tu veux X, fais Y ».',
      'Le conséquentialisme (Mill) juge une action à ses effets sur le bonheur général.',
    ],
    ex: 'Un commerçant honnête par peur de perdre ses clients agit conformément au devoir, mais pas par devoir.',
    trap: 'Obligation (morale, intérieure) et contrainte (force extérieure) ne sont pas la même chose.',
    cards: [
      ['Différence entre « par devoir » et « conformément au devoir » ?', 'Par devoir : par respect de la loi morale. Conformément : l’acte est correct, mais par intérêt.'],
      ['Qu’est-ce que l’impératif catégorique ?', 'Un commandement inconditionnel : agis selon une maxime universalisable.'],
      ['Thèse utilitariste ?', 'Est bonne l’action qui maximise le bonheur du plus grand nombre.'],
    ],
    quiz: [
      mcq('« Si tu veux réussir, travaille » est un impératif…', ['hypothétique', 'catégorique', 'moral absolu', 'performatif'], 'Il dépend d’une fin que l’on peut ne pas vouloir.'),
      mcq('Quel philosophe est associé à l’utilitarisme ?', ['John Stuart Mill', 'Kant', 'Descartes', 'Sartre'], 'L’Utilitarisme (1861).'),
      tf('Pour Kant, mentir peut être universalisé sans contradiction.', false, 'Si tout le monde mentait, plus personne ne croirait personne : la maxime se détruit elle-même.'),
    ],
    exo: {
      q: 'Appliquer le test d’universalisation de Kant à la maxime : « je fais une promesse que je ne compte pas tenir quand cela m’arrange ».',
      steps: ['Universaliser : tout le monde fait de fausses promesses quand cela l’arrange.', 'Alors plus personne ne croirait aux promesses.', 'La promesse elle-même disparaît : la maxime se contredit.'],
      a: 'La maxime n’est pas universalisable, donc elle est immorale',
    },
  },
  bonheur: {
    def: 'Le bonheur est un état de satisfaction durable et complet, différent du plaisir, qui est ponctuel. Les philosophes s’interrogent sur son contenu et sur les moyens d’y parvenir.',
    points: [
      'Épicure : le bonheur est l’ataraxie (absence de trouble), par la sélection des désirs naturels et nécessaires.',
      'Stoïciens (Épictète) : distinguer ce qui dépend de nous de ce qui n’en dépend pas.',
      'Aristote : le bonheur est le souverain bien, une activité conforme à la vertu.',
      'Kant : le bonheur est un idéal de l’imagination, non de la raison ; on ne peut pas le définir précisément.',
    ],
    ex: 'Épicure classe le désir de luxe parmi les désirs ni naturels ni nécessaires.',
    trap: 'L’épicurisme n’est pas une recherche de tous les plaisirs : il est fondé sur la modération.',
    cards: [
      ['Qu’est-ce que l’ataraxie ?', 'L’absence de trouble de l’âme, idéal d’Épicure.'],
      ['Règle stoïcienne d’Épictète ?', 'Distinguer ce qui dépend de nous de ce qui n’en dépend pas.'],
      ['Pour Kant, le bonheur est…', '« un idéal non de la raison mais de l’imagination ».'],
    ],
    quiz: [
      mcq('Pour Épicure, le désir de manger quand on a faim est…', ['naturel et nécessaire', 'naturel non nécessaire', 'vain', 'ni naturel ni nécessaire'], 'Il conditionne la vie et se satisfait facilement.'),
      mcq('Pour Aristote, le bonheur est…', ['le souverain bien', 'un plaisir passager', 'une illusion', 'un don des dieux'], 'Éthique à Nicomaque : la fin visée pour elle-même.'),
      tf('Pour les stoïciens, il faut chercher à changer ce qui ne dépend pas de nous.', false, 'Ils invitent à accepter ce qui ne dépend pas de nous.'),
    ],
    exo: {
      q: 'Le bonheur consiste-t-il à satisfaire tous ses désirs ? Donner un argument et une objection.',
      steps: ['Argument : un désir insatisfait crée un manque, donc une souffrance.', 'Objection : les désirs sont infinis ; Platon compare l’âme insatiable à un tonneau percé.', 'Ouverture : sélectionner ses désirs (Épicure) plutôt que tous les satisfaire.'],
      a: 'Non : la satisfaction illimitée est impossible ; le bonheur passe par la maîtrise des désirs',
    },
  },
  verite: {
    def: 'La vérité est l’accord d’un jugement avec la réalité (vérité-correspondance) ou la cohérence d’un raisonnement (vérité formelle).',
    points: [
      'La vérité porte sur les jugements, la réalité sur les choses : une chose est réelle, un énoncé est vrai.',
      'Distinguer opinion, croyance et savoir justifié.',
      'Descartes : le doute méthodique cherche une certitude indubitable.',
      'Le scepticisme doute de la possibilité d’atteindre une vérité certaine.',
    ],
    ex: '« Il pleut » est vrai s’il pleut effectivement : c’est la vérité-correspondance.',
    trap: 'Une opinion sincère n’est pas une vérité : la sincérité ne garantit pas l’exactitude.',
    cards: [
      ['Définition de la vérité-correspondance ?', 'L’accord d’un jugement avec la réalité.'],
      ['Différence entre opinion et savoir ?', 'Le savoir est justifié ; l’opinion ne l’est pas.'],
      ['But du doute cartésien ?', 'Trouver une certitude indubitable.'],
    ],
    quiz: [
      mcq('Le doute de Descartes est…', ['méthodique et provisoire', 'sceptique et définitif', 'religieux', 'impossible'], 'Il doute pour trouver une certitude, non pour rester dans le doute.'),
      mcq('« Si A alors B ; A ; donc B » est vrai…', ['formellement', 'empiriquement', 'par opinion', 'par convention sociale'], 'Le raisonnement est valide quelle que soit la réalité de A.'),
      tf('Une croyance partagée par tous est forcément vraie.', false, 'L’unanimité n’est pas une preuve : la Terre n’était pas au centre de l’univers.'),
    ],
    exo: {
      q: 'Peut-on renoncer à la vérité ? Esquisser un plan en deux parties.',
      steps: ['I. On peut préférer l’illusion : une vérité peut être douloureuse (Nietzsche).', 'II. Mais renoncer à la vérité expose à la manipulation et ruine le dialogue.', 'Conclusion : la vérité est un idéal régulateur, même si elle est difficile à atteindre.'],
      a: 'Le renoncement est tentant mais dangereux ; la recherche de la vérité reste nécessaire',
    },
  },
  science: {
    def: 'La science est une connaissance méthodique et vérifiable du réel. Elle construit des théories qu’elle confronte à l’expérience.',
    points: [
      'Méthode expérimentale (Claude Bernard) : observation, hypothèse, expérience, conclusion.',
      'Popper : une théorie scientifique est réfutable (falsifiable).',
      'Bachelard : la science progresse contre l’opinion, en surmontant des obstacles épistémologiques.',
      'Kuhn : les révolutions scientifiques remplacent un paradigme par un autre.',
    ],
    ex: 'L’astrologie, qui s’adapte à tous les résultats, n’est pas réfutable : ce n’est pas une science selon Popper.',
    trap: 'Une théorie scientifique n’est jamais vérifiée définitivement : elle tient tant qu’elle n’est pas réfutée.',
    cards: [
      ['Critère de scientificité de Popper ?', 'La réfutabilité.'],
      ['Qu’est-ce qu’un obstacle épistémologique ?', 'Une idée préalable qui freine la connaissance (Bachelard).'],
      ['Qu’est-ce qu’un paradigme (Kuhn) ?', 'Le cadre théorique partagé par une communauté scientifique.'],
    ],
    quiz: [
      mcq('« L’opinion pense mal ; elle ne pense pas » : de qui est cette phrase ?', ['Bachelard', 'Popper', 'Kuhn', 'Comte'], 'La Formation de l’esprit scientifique (1938).'),
      mcq('Pour Popper, une théorie qui explique tout…', ['n’est pas scientifique', 'est parfaite', 'est vraie', 'est un paradigme'], 'Si aucune observation ne peut la contredire, elle n’est pas réfutable.'),
      tf('Une seule expérience contraire peut suffire à réfuter une théorie.', true, 'C’est l’asymétrie entre vérification et réfutation chez Popper.'),
    ],
    exo: {
      q: 'Formuler une hypothèse réfutable sur la germination de graines de haricot.',
      steps: ['Hypothèse : les graines ne germent pas sans eau.', 'Expérience : deux lots identiques, l’un arrosé, l’autre non, une seule variable modifiée.', 'Si le lot sec germe, l’hypothèse est réfutée.'],
      a: 'Une hypothèse est réfutable quand une expérience pourrait la contredire',
    },
  },
  'etat-justice': {
    def: 'L’État est l’autorité politique qui détient, sur un territoire, le monopole de la violence légitime (Weber). La justice est à la fois une institution et un idéal : donner à chacun ce qui lui revient.',
    points: [
      'Hobbes : sans État, c’est « la guerre de tous contre tous » ; le contrat social fonde un souverain puissant.',
      'Rousseau : la souveraineté appartient au peuple, par la volonté générale.',
      'Justice commutative (égalité stricte) et justice distributive (selon le mérite ou les besoins), selon Aristote.',
      'L’équité corrige la loi lorsque son application stricte serait injuste.',
    ],
    ex: 'Une bourse attribuée selon les revenus relève de la justice distributive.',
    trap: 'Légal et légitime ne sont pas synonymes : une loi peut être légale et injuste.',
    cards: [
      ['Définition de l’État selon Weber ?', 'Le monopole de la violence physique légitime sur un territoire.'],
      ['Qu’est-ce que l’état de nature chez Hobbes ?', 'La guerre de tous contre tous.'],
      ['Différence entre légal et légitime ?', 'Légal : conforme à la loi. Légitime : conforme à la justice.'],
    ],
    quiz: [
      mcq('« L’homme est un loup pour l’homme » est une formule reprise par…', ['Hobbes', 'Rousseau', 'Aristote', 'Locke'], 'Hobbes la cite dans le De Cive.'),
      mcq('Corriger la loi quand elle est trop générale, c’est…', ['l’équité', 'la légalité', 'la vengeance', 'l’anarchie'], 'Aristote compare l’équité à la règle de plomb qui épouse les formes.'),
      tf('Tout ce qui est légal est juste.', false, 'Des lois ont été injustes, par exemple les lois ségrégationnistes.'),
    ],
    exo: {
      q: 'Peut-il être juste de désobéir à la loi ? Donner un exemple et un argument.',
      steps: ['Exemple : la désobéissance civile de Rosa Parks (1955).', 'Argument : si la loi viole les droits fondamentaux, elle perd sa légitimité.', 'Limite : la désobéissance doit être publique, non violente et argumentée.'],
      a: 'Oui, quand la loi est illégitime, à condition d’en assumer les conséquences publiquement',
    },
  },
  'travail-technique': {
    def: 'Le travail est l’activité par laquelle l’humain transforme la nature pour satisfaire ses besoins ; la technique est l’ensemble des procédés et outils qui le permettent.',
    points: [
      'Marx : le travail humanise, mais le travail aliéné dépossède le travailleur.',
      'Hegel : dans la dialectique du maître et de l’esclave, l’esclave se forme par le travail.',
      'Descartes : la technique peut nous rendre « comme maîtres et possesseurs de la nature ».',
      'Heidegger et Jonas : la technique moderne pose des problèmes de responsabilité.',
    ],
    ex: 'Le travail à la chaîne, où l’ouvrier répète un geste sans voir le produit fini, illustre l’aliénation.',
    trap: 'Travail et emploi ne se confondent pas : on peut travailler sans être payé (bénévolat, travail domestique).',
    cards: [
      ['Qu’est-ce que le travail aliéné (Marx) ?', 'Un travail où le travailleur devient étranger à son produit et à lui-même.'],
      ['Formule de Descartes sur la technique ?', '« Nous rendre comme maîtres et possesseurs de la nature. »'],
      ['Principe responsabilité de Jonas ?', 'Agir de façon à préserver les conditions d’une vie humaine future.'],
    ],
    quiz: [
      mcq('Dans la dialectique du maître et de l’esclave, qui se libère par le travail ?', ['L’esclave', 'Le maître', 'Aucun des deux', 'L’État'], 'Hegel, Phénoménologie de l’esprit.'),
      mcq('Le principe responsabilité est formulé par…', ['Hans Jonas', 'Karl Marx', 'Épicure', 'Pascal'], 'Le Principe responsabilité (1979).'),
      tf('Pour Marx, tout travail est aliénant par nature.', false, 'C’est le travail dans certaines conditions (capitalistes) qui aliène ; le travail est d’abord humanisant.'),
    ],
    exo: {
      q: 'La technique nous libère-t-elle ? Construire un argument et une objection.',
      steps: ['Argument : elle libère des tâches pénibles et du besoin (machines, médecine).', 'Objection : elle crée de nouvelles dépendances et des risques (écologie, surveillance).', 'Conclusion : elle libère si elle reste maîtrisée.'],
      a: 'Elle libère du besoin, mais peut asservir si elle n’est pas maîtrisée',
    },
  },
  art: {
    def: 'L’art est l’activité humaine qui produit des œuvres destinées à être contemplées. Il pose la question du beau et du rapport entre création et imitation.',
    points: [
      'Platon critique l’art comme imitation d’imitation, éloignée du vrai.',
      'Aristote : la mimèsis est naturelle et instructive ; la catharsis purifie les passions.',
      'Kant : « le beau est ce qui plaît universellement sans concept », sans intérêt.',
      'Le génie, pour Kant, donne ses règles à l’art.',
    ],
    ex: 'Le Fontaine de Duchamp (1917) interroge la frontière entre objet ordinaire et œuvre d’art.',
    trap: 'Beau et agréable diffèrent chez Kant : l’agréable est personnel, le beau prétend à l’universel.',
    cards: [
      ['Définition du beau chez Kant ?', 'Ce qui plaît universellement sans concept.'],
      ['Qu’est-ce que la catharsis ?', 'La purification des passions par le spectacle tragique (Aristote).'],
      ['Critique platonicienne de l’art ?', 'Une imitation d’imitation, éloignée de la vérité.'],
    ],
    quiz: [
      mcq('Pour Platon, le peintre est…', ['un imitateur éloigné du vrai', 'un philosophe', 'un génie', 'un artisan du réel'], 'République, livre X : il imite le lit du menuisier, lui-même copie de l’Idée.'),
      mcq('Chez Kant, le jugement de goût est…', ['désintéressé', 'intéressé', 'scientifique', 'purement personnel'], 'Il ne dépend ni de l’utilité ni du désir de posséder l’objet.'),
      tf('Pour Kant, « des goûts et des couleurs, on ne discute pas » vaut pour le beau.', false, 'Le beau prétend à l’universalité ; cette formule vaut pour l’agréable.'),
    ],
    exo: {
      q: 'L’art doit-il imiter la nature ? Proposer deux arguments opposés.',
      steps: ['Oui : l’imitation est source de plaisir et de connaissance (Aristote).', 'Non : l’art crée plutôt qu’il ne copie (Hegel, Klee : « rendre visible »).', 'Synthèse : l’art transfigure le réel plus qu’il ne l’imite.'],
      a: 'L’art part souvent de la nature, mais sa valeur tient à la création',
    },
  },
};
