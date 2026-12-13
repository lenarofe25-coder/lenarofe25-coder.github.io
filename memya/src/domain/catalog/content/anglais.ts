import { mcq, tf, type CompactNotion } from '../../content/types';

export const ANGLAIS: Record<string, CompactNotion> = {
  present: {
    def: 'Le présent simple exprime les habitudes et les vérités générales ; le présent en be + -ing (present continuous) exprime une action en cours ou temporaire.',
    points: [
      'Simple : I work, she works (-s à la 3ᵉ personne du singulier).',
      'Négation et question avec do / does : She doesn’t work. Does she work?',
      'Continuous : I am working, they are working.',
      'Les verbes d’état (know, like, want, believe) s’emploient rarement en -ing.',
    ],
    ex: 'I usually take the bus, but today I’m walking.',
    trap: 'Après does, le verbe reste à la base verbale : Does he play? et non Does he plays?',
    cards: [
      ['Présent simple, 3ᵉ personne de go ?', 'He goes.'],
      ['Usage du présent en be + -ing ?', 'Une action en cours ou temporaire.'],
      ['« Je sais » en anglais ?', 'I know (et non I’m knowing).'],
    ],
    quiz: [
      mcq('Look! It ___ .', ['is raining', 'rains', 'rain', 'raining'], '« Look! » signale une action en cours : présent en be + -ing.'),
      mcq('She ___ coffee every morning.', ['drinks', 'is drinking', 'drink', 'drinking'], '« Every morning » indique une habitude : présent simple avec -s.'),
      tf('« I am wanting a pizza » est la forme correcte.', false, 'want est un verbe d’état : I want a pizza.'),
    ],
    exo: {
      q: 'Traduire : « Il travaille à Londres, mais cette semaine il travaille à Paris. »',
      steps: ['Situation habituelle : présent simple, he works.', 'Situation temporaire : présent en be + -ing, he’s working.', 'Relier avec but et this week.'],
      a: 'He works in London, but this week he’s working in Paris.',
    },
  },
  comparatives: {
    def: 'Le comparatif compare deux éléments ; le superlatif distingue un élément parmi un ensemble.',
    points: [
      'Adjectifs courts : -er / the -est (tall, taller, the tallest).',
      'Adjectifs longs : more / the most (more expensive, the most expensive).',
      'Irréguliers : good → better → the best ; bad → worse → the worst ; far → further → the furthest.',
      'Égalité : as … as ; infériorité : less … than.',
    ],
    ex: 'This phone is cheaper than mine, but it’s not as fast.',
    trap: 'On ne cumule pas les deux formes : « more bigger » est fautif.',
    cards: [
      ['Comparatif de good ?', 'better'],
      ['Superlatif de expensive ?', 'the most expensive'],
      ['« Aussi grand que » ?', 'as tall as'],
    ],
    quiz: [
      mcq('This is ___ film I’ve ever seen.', ['the worst', 'the baddest', 'worse', 'the most bad'], 'bad est irrégulier : worse, the worst.'),
      mcq('Paris is ___ than Lyon.', ['bigger', 'more big', 'biggest', 'more bigger'], 'big est court : on double le g et on ajoute -er.'),
      tf('« She is more intelligent than him » est correct.', true, 'intelligent est long : more + adjectif + than.'),
    ],
    exo: {
      q: 'Traduire : « C’est la meilleure solution, et elle est moins chère que l’autre. »',
      steps: ['« La meilleure » : the best.', '« Moins chère que » : cheaper than, ou less expensive than.', 'Assembler les deux propositions.'],
      a: 'It’s the best solution, and it’s cheaper than the other one.',
    },
  },
  relatives: {
    def: 'Les pronoms relatifs introduisent une proposition qui précise un nom : who (personnes), which (choses), that (les deux), whose (possession).',
    points: [
      'who / that pour les personnes ; which / that pour les choses.',
      'whose exprime la possession : the man whose car was stolen.',
      'Le relatif complément peut être omis : the book (that) I read.',
      'Dans une relative non déterminative, entre virgules, on n’utilise jamais that.',
    ],
    ex: 'My sister, who lives in Berlin, is a doctor.',
    trap: 'On ne répète pas le pronom après le relatif : « the book that I read it » est fautif.',
    cards: [
      ['Relatif de possession ?', 'whose'],
      ['Peut-on omettre le relatif complément ?', 'Oui : the film (that) we saw.'],
      ['That est-il possible entre virgules ?', 'Non : on utilise who ou which.'],
    ],
    quiz: [
      mcq('The girl ___ father is a pilot is in my class.', ['whose', 'who', 'which', 'that'], 'Possession : le père de la fille.'),
      mcq('London, ___ is the capital, is huge.', ['which', 'that', 'who', 'whose'], 'Relative entre virgules : which, jamais that.'),
      tf('« The man which I met » est correct.', false, 'Pour une personne, on emploie who ou that.'),
    ],
    exo: {
      q: 'Relier : « I bought a laptop. It was very cheap. »',
      steps: ['L’antécédent est a laptop, une chose.', 'Le relatif sujet peut être which ou that.', 'Remplacer It par le relatif.'],
      a: 'I bought a laptop which (that) was very cheap.',
    },
  },
  linking: {
    def: 'Les mots de liaison (linking words) articulent les idées : addition, opposition, cause, conséquence, but.',
    points: [
      'Addition : moreover, furthermore, in addition.',
      'Opposition : however, although, whereas, despite (+ nom ou -ing).',
      'Cause : because (+ proposition), because of (+ nom). Conséquence : therefore, so, as a result.',
      'But : to, in order to, so that.',
    ],
    ex: 'Although it was raining, we went out. Despite the rain, we went out.',
    trap: 'despite est suivi d’un nom ou d’un -ing, jamais d’un sujet et d’un verbe : « despite it was raining » est fautif.',
    cards: [
      ['Différence entre although et despite ?', 'although + proposition ; despite + nom ou -ing.'],
      ['« Par conséquent » ?', 'therefore, ou as a result.'],
      ['because ou because of devant un nom ?', 'because of.'],
    ],
    quiz: [
      mcq('He failed ___ he worked hard.', ['although', 'despite', 'because of', 'therefore'], 'Opposition suivie d’une proposition : although.'),
      mcq('The match was cancelled ___ the storm.', ['because of', 'because', 'although', 'so'], 'Devant un nom : because of.'),
      tf('« However » peut introduire une opposition en début de phrase.', true, 'However, suivi d’une virgule, oppose deux phrases.'),
    ],
    exo: {
      q: 'Réécrire avec despite : « Although she was tired, she finished the race. »',
      steps: ['despite est suivi d’un nom ou d’un -ing.', 'Transformer « she was tired » en being tired, ou her tiredness.', 'Garder la proposition principale.'],
      a: 'Despite being tired, she finished the race.',
    },
  },
  past: {
    def: 'Le prétérit (past simple) exprime une action terminée dans un passé daté. Le present perfect (have + participe passé) relie le passé au présent.',
    points: [
      'Prétérit : verbes réguliers en -ed, irréguliers à apprendre (go → went).',
      'Indicateurs du prétérit : yesterday, last year, ago, in 2010.',
      'Present perfect : expérience, résultat présent, ou durée qui continue (for, since).',
      'Indicateurs du present perfect : ever, never, already, yet, just.',
    ],
    ex: 'I visited Rome in 2019. I’ve visited Rome twice.',
    trap: 'On n’emploie jamais le present perfect avec une date précise : « I have seen him yesterday » est fautif.',
    cards: [
      ['Prétérit de buy ?', 'bought'],
      ['« J’habite ici depuis 2015 » ?', 'I have lived here since 2015.'],
      ['Différence entre for et since ?', 'for + durée ; since + point de départ.'],
    ],
    quiz: [
      mcq('I ___ him two days ago.', ['saw', 'have seen', 'see', 'have saw'], '« ago » date l’action : prétérit.'),
      mcq('She ___ in Paris for ten years (et elle y vit toujours).', ['has lived', 'lived', 'lives', 'is living'], 'Une durée qui continue jusqu’à maintenant : present perfect avec for.'),
      tf('« Have you ever been to Japan? » interroge sur une expérience.', true, 'ever + present perfect : à un moment quelconque de la vie.'),
    ],
    exo: {
      q: 'Traduire : « Je n’ai pas encore fini mes devoirs. »',
      steps: ['Résultat présent, action non achevée : present perfect.', '« Pas encore » se traduit par not … yet, placé en fin de phrase.', 'have + not + finished.'],
      a: 'I haven’t finished my homework yet.',
    },
  },
  'past-perfect': {
    def: 'Le past perfect (had + participe passé) exprime une action antérieure à une autre action passée.',
    points: [
      'Forme : had + participe passé, pour toutes les personnes.',
      'Il marque l’antériorité dans un récit au passé.',
      'Il est fréquent avec when, after, before, already, by the time.',
      'Il est aussi employé au discours indirect et après if (3ᵉ conditionnel).',
    ],
    ex: 'When I arrived, the train had already left.',
    trap: 'Si l’ordre des actions est évident, par exemple avec after, le prétérit simple peut suffire.',
    cards: [
      ['Formation du past perfect ?', 'had + participe passé'],
      ['Valeur du past perfect ?', 'L’antériorité par rapport à un moment passé.'],
      ['« Il était déjà parti » ?', 'He had already left.'],
    ],
    quiz: [
      mcq('By the time we got there, the film ___ .', ['had started', 'has started', 'starts', 'was start'], 'Le film a commencé avant notre arrivée : past perfect.'),
      mcq('She was sad because she ___ her keys.', ['had lost', 'has lost', 'loses', 'was lose'], 'La perte précède la tristesse.'),
      tf('Le past perfect se forme avec has + participe passé.', false, 'has + participe, c’est le present perfect ; le past perfect utilise had.'),
    ],
    exo: {
      q: 'Combiner avec when : « The guests left. Then I arrived. »',
      steps: ['Action la plus ancienne : the guests left → past perfect.', 'Action la plus récente : I arrived → prétérit.', 'When introduit l’action la plus récente.'],
      a: 'When I arrived, the guests had left.',
    },
  },
  future: {
    def: 'L’anglais exprime l’avenir de plusieurs façons : will (décision spontanée, prédiction), be going to (intention, prédiction fondée sur un indice), et le présent en be + -ing (projet organisé).',
    points: [
      'will + base verbale : I’ll help you (décision prise sur le moment).',
      'be going to : I’m going to study medicine (intention déjà formée).',
      'be + -ing : I’m meeting Tom at 6 (rendez-vous fixé).',
      'Après when ou as soon as, on emploie le présent : when I arrive (et non when I will arrive).',
    ],
    ex: 'Look at those clouds, it’s going to rain.',
    trap: 'Pas de will après when à valeur temporelle : « when I will be older » est fautif.',
    cards: [
      ['Forme pour une décision spontanée ?', 'will'],
      ['Forme pour une prédiction fondée sur un indice ?', 'be going to'],
      ['« Quand j’arriverai, je t’appellerai » ?', 'When I arrive, I’ll call you.'],
    ],
    quiz: [
      mcq('The phone is ringing. — I ___ get it!', ['’ll', '’m going to', 'get', '’m getting'], 'Décision prise à l’instant : will.'),
      mcq('I ___ my dentist tomorrow at 10.', ['am seeing', 'will see', 'see', 'seen'], 'Rendez-vous organisé : présent en be + -ing.'),
      tf('« As soon as he will come, we’ll start » est correct.', false, 'Après as soon as, on emploie le présent : as soon as he comes.'),
    ],
    exo: {
      q: 'Traduire : « Je vais m’inscrire à la fac l’année prochaine ; c’est décidé. »',
      steps: ['Intention déjà formée : be going to.', '« S’inscrire à » : apply to, ou enrol at.', '« L’année prochaine » : next year.'],
      a: 'I’m going to apply to university next year; it’s decided.',
    },
  },
  modals: {
    def: 'Les modaux (can, could, must, may, might, should…) expriment la capacité, la permission, l’obligation, le conseil ou la probabilité. Ils sont suivis de la base verbale, sans to.',
    points: [
      'Capacité : can / could ; Permission : can, may.',
      'Obligation : must (venant du locuteur), have to (venant de l’extérieur).',
      'Conseil : should. Probabilité : must (quasi certain), may / might (possible), can’t (impossible).',
      'mustn’t signifie une interdiction ; don’t have to signifie une absence d’obligation.',
    ],
    ex: 'You mustn’t smoke here. You don’t have to come if you’re busy.',
    trap: 'Pas de -s ni de to après un modal : « he cans » et « she must to go » sont fautifs.',
    cards: [
      ['Différence entre mustn’t et don’t have to ?', 'mustn’t : interdiction. don’t have to : pas d’obligation.'],
      ['Modal du conseil ?', 'should'],
      ['« Il doit être fatigué » (déduction) ?', 'He must be tired.'],
    ],
    quiz: [
      mcq('It’s free, you ___ pay.', ['don’t have to', 'mustn’t', 'can’t', 'shouldn’t'], 'Absence d’obligation : don’t have to.'),
      mcq('He’s been working all night. He ___ be exhausted.', ['must', 'can', 'should', 'mustn’t'], 'Déduction quasi certaine : must.'),
      tf('« She can to swim » est correct.', false, 'Pas de to après un modal : she can swim.'),
    ],
    exo: {
      q: 'Traduire : « Tu ne devrais pas conduire si vite ; tu pourrais avoir un accident. »',
      steps: ['Conseil négatif : shouldn’t.', 'Éventualité : could, ou might.', 'Base verbale après chaque modal.'],
      a: 'You shouldn’t drive so fast; you could have an accident.',
    },
  },
  passive: {
    def: 'Au passif, le sujet subit l’action : be (au temps voulu) + participe passé. L’agent est introduit par by.',
    points: [
      'Présent : The car is repaired. Prétérit : The car was repaired.',
      'Present perfect : has been repaired. Avec un modal : must be repaired.',
      'On mentionne l’agent seulement s’il est utile.',
      'Le passif est fréquent dans les textes scientifiques et la presse.',
    ],
    ex: 'Hamlet was written by Shakespeare.',
    trap: 'Le temps se lit sur l’auxiliaire be, pas sur le participe : is built, was built, will be built.',
    cards: [
      ['Formation du passif ?', 'be + participe passé'],
      ['Passif de « They are building a bridge » ?', 'A bridge is being built.'],
      ['Mot qui introduit l’agent ?', 'by'],
    ],
    quiz: [
      mcq('The thief ___ yesterday.', ['was arrested', 'arrested', 'is arrested', 'has arrested'], 'Passé daté au passif : was + participe passé.'),
      mcq('English ___ all over the world.', ['is spoken', 'speaks', 'is speaking', 'spoke'], 'Vérité générale au passif : is + spoken.'),
      tf('« The letter will be sent tomorrow » est un passif au futur.', true, 'will be + participe passé.'),
    ],
    exo: {
      q: 'Mettre au passif : « Someone has stolen my bike. »',
      steps: ['Le nouveau sujet est my bike.', 'Le temps est le present perfect : has been + participe passé.', 'L’agent someone est inutile : on le supprime.'],
      a: 'My bike has been stolen.',
    },
  },
  conditionals: {
    def: 'Les phrases conditionnelles expriment une condition et sa conséquence ; leur type dépend du degré de réalité.',
    points: [
      'Type 0 (vérité générale) : If you heat ice, it melts.',
      'Type 1 (possible) : If it rains, I will stay home.',
      'Type 2 (hypothétique) : If I had money, I would travel.',
      'Type 3 (passé irréel) : If I had known, I would have come.',
    ],
    ex: 'If I were you, I would apologise.',
    trap: 'Pas de will ni de would dans la proposition en if : « if I would have time » est fautif.',
    cards: [
      ['Structure du type 2 ?', 'If + prétérit, would + base verbale.'],
      ['Structure du type 3 ?', 'If + past perfect, would have + participe passé.'],
      ['« Si j’étais toi » ?', 'If I were you.'],
    ],
    quiz: [
      mcq('If I ___ rich, I would buy a house.', ['were', 'am', 'will be', 'would be'], 'Type 2 : prétérit ; were est préféré à toutes les personnes.'),
      mcq('If she had studied, she ___ the exam.', ['would have passed', 'would pass', 'will pass', 'passed'], 'Type 3 : regret sur le passé.'),
      tf('« If it will rain, we’ll stay inside » est correct.', false, 'Pas de will après if : If it rains.'),
    ],
    exo: {
      q: 'Exprimer le regret : « Je n’ai pas pris de parapluie, donc je suis trempé. » (type 3)',
      steps: ['Condition irréelle passée : if + past perfect, If I had taken an umbrella.', 'Conséquence irréelle : would have + participe passé.', '« Je ne serais pas trempé » : I wouldn’t have got wet.'],
      a: 'If I had taken an umbrella, I wouldn’t have got wet.',
    },
  },
  reported: {
    def: 'Le discours indirect rapporte des paroles ; après un verbe introducteur au passé, les temps reculent d’un cran (concordance des temps).',
    points: [
      'Présent → prétérit ; prétérit / present perfect → past perfect ; will → would.',
      'Les repères changent : today → that day, tomorrow → the next day, here → there.',
      'Question indirecte : ordre sujet + verbe, avec if / whether pour une question fermée.',
      'say something ; tell someone something.',
    ],
    ex: '“I’m tired,” she said. → She said (that) she was tired.',
    trap: 'Pas d’inversion dans une question indirecte : « He asked where was I » est fautif ; on écrit He asked where I was.',
    cards: [
      ['Que devient will au discours indirect ?', 'would'],
      ['Différence entre say et tell ?', 'tell est suivi d’une personne : tell me ; say n’en a pas besoin.'],
      ['Que devient tomorrow ?', 'the next day, ou the following day'],
    ],
    quiz: [
      mcq('“I will call you.” → He said he ___ me.', ['would call', 'will call', 'called', 'calls'], 'will devient would après un verbe au passé.'),
      mcq('“Are you ready?” → She asked ___ ready.', ['if I was', 'was I', 'am I', 'if was I'], 'Question fermée : if + sujet + verbe, temps reculé.'),
      tf('« He told that he was late » est correct.', false, 'told est suivi d’une personne : He told me that…, ou He said that…'),
    ],
    exo: {
      q: 'Rapporter : “I saw this film yesterday,” Tom said.',
      steps: ['saw (prétérit) devient had seen (past perfect).', 'this devient that ; yesterday devient the day before.', 'Verbe introducteur : Tom said (that)…'],
      a: 'Tom said (that) he had seen that film the day before.',
    },
  },
};
