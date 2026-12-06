# The Wizarding Games · Le Tournoi des Quatre Maisons

Jeu multijoueur en local, dans une même pièce : **un grand écran** (ordinateur relié à la télé) affiche le
tournoi, et **chaque joueur pilote son sorcier avec son téléphone**. Jusqu'à 12 joueurs, quatre maisons de
Poudlard, cinq épreuves.

> Jeu de fans non officiel et non commercial, sans lien avec J.K. Rowling, Warner Bros. ou Wizarding World.
> Aucune image de film, aucun modèle officiel et aucune musique de la saga n'est utilisé : les visuels et les
> sons sont des créations originales. Les noms, maisons, personnages et sorts viennent des livres ; les
> avatars, blasons et baguettes sont des illustrations SVG dessinées pour ce projet, qui reprennent les signes
> distinctifs de chaque personnage sans copier d'image officielle. Usage privé entre amis uniquement.

## État d'avancement

| Phase | Contenu | État |
| --- | --- | --- |
| 1 | Monorepo, serveur Colyseus, types partagés, création de salle, entrée des joueurs, reconnexion | ✅ terminé |
| 2 | Salon complet, QR code, personnages, maisons, baguettes, manette mobile, cérémonie d'ouverture | ✅ terminé |
| 3 | État de jeu autoritaire, projectiles et collisions calculés par le serveur, effets synchronisés | ✅ terminé (avec le duel) |
| 4 | Les cinq épreuves : Duel, Course du Vif d'or, Cours de potions, Labyrinthe interdit, Bataille des maisons | ✅ terminé |
| 5 | Enchaînement automatique du tournoi, scores des maisons, classement, cérémonie finale | ✅ terminé (sans PostgreSQL) |
| 6 | Finitions, sons, performances, essais sur vrais téléphones, déploiement | à faire |

## Jouer en ligne (un seul lien, aucun ordinateur à laisser allumé)

Le site est hébergé sur **Netlify** et le serveur de jeu sur **Render** (offres gratuites). Tout le monde ouvre
le même lien Netlify, et l'accueil propose trois choix :

- **Écran principal** (ordinateur ou télé) : crée la salle, affiche le jeu et le QR code, et porte les
  commandes de l'hôte en bas de l'écran (lancer, passer, pause, arrêter, relancer un duel, terminer) ;
- **Manette** (téléphone) : saisir le code de la salle, ou scanner le QR code de l'écran principal ;
- **Autre écran** (jeu à distance) : saisir le code d'une salle déjà ouverte. Cet écran, ailleurs, affiche
  la même partie en direct (salon, QR code, épreuves, effets, cérémonies, son) ; les joueurs qui sont
  devant lui scannent son QR code et jouent dans la même salle que les autres. Il ne pilote rien : les
  commandes restent sur l'écran principal. Jusqu'à 8 autres écrans par salle, 12 joueurs en tout.

Mise en place, une seule fois :

1. **Serveur de jeu sur Render** : *New → Blueprint*, choisir ce dépôt (et la branche). Le fichier
   `render.yaml` crée le service `wizarding-games-server`. Noter son adresse (`https://….onrender.com`).
2. **Site sur Netlify** : *Add new project → Import an existing project*, choisir ce dépôt (et la même
   branche). `netlify.toml` règle la construction. Dans *Project configuration → Environment variables*,
   ajouter `NEXT_PUBLIC_GAME_SERVER_URL` = l'adresse Render, puis relancer un déploiement.
3. Facultatif : sur Render, renseigner `ALLOWED_ORIGINS` = l'adresse Netlify pour n'accepter que ce site.

L'offre gratuite de Render met le serveur en veille après 15 minutes sans joueur : la première salle de
la soirée peut mettre jusqu'à une minute à s'ouvrir (l'accueil l'indique). Une salle vide se ferme seule ;
un redémarrage du serveur ferme les salles en cours.

## Lancer une partie (réseau local)

Prérequis : Node.js 20 ou plus récent, et un ordinateur relié à la télé, sur le même Wi-Fi que les téléphones.

```bash
cd wizarding-games
npm ci
npm run build          # vérifie les types du serveur et construit le site
npm run start:all      # serveur de jeu (port 2567) + site (port 3000)
```

Pour le développement : `npm run dev` (rechargement à chaud des deux).

Puis, sur l'ordinateur de la télé :

1. ouvrir `http://localhost:3000`, cliquer sur **Organiser un tournoi**, puis **Créer la salle** ;
2. cliquer sur **Ouvrir l'écran principal** et mettre cette fenêtre en plein écran sur la télé (F11) ;
3. les joueurs ouvrent l'adresse affichée (du type `http://192.168.1.20:3000/join/ABCD`) ou saisissent le code
   dans le menu.

**L'adresse du QR code.** Quand l'hôte ouvre la page sur `localhost`, le site demande au serveur ses
adresses réseau et choisit la plus probable (Wi-Fi/Ethernet `192.168.x.x`, puis `10.x`, puis `172.16–31.x` ;
les cartes virtuelles Docker, VPN, WSL… passent en dernier). Si l'ordinateur en a plusieurs, l'hôte peut
choisir dans le cadre « Invitation » ; le choix est mémorisé et la fenêtre télé le reprend aussitôt. On peut
aussi imposer l'adresse avec `NEXT_PUBLIC_PUBLIC_WEB_URL`. Le code de salle reste affiché pour la saisie
manuelle.

Pour une soirée de jeu, préférer `npm run build && npm run start:all` à `npm run dev` : le site est plus
rapide sur les téléphones et ne dépend pas du rechargement à chaud.

Si les téléphones n'arrivent pas à se connecter : vérifier qu'ils sont sur le même Wi-Fi que l'ordinateur
(pas un réseau « invités » isolé) et que le pare-feu de l'ordinateur autorise les ports **3000** et **2567**.

## Variables d'environnement

Aucune n'est obligatoire et aucun secret n'est nécessaire à ce stade. Modèles : `apps/game-server/.env.example`
et `apps/web/.env.example`.

| Variable | Où | Rôle | Défaut |
| --- | --- | --- | --- |
| `PORT` | serveur | Port HTTP + WebSocket | `2567` |
| `HOST` | serveur | Interface d'écoute | `0.0.0.0` |
| `ALLOWED_ORIGINS` | serveur | Origines autorisées pour l'API, séparées par des virgules | toutes |
| `ROOM_CREATIONS_PER_10_MIN` | serveur | Salles créables par adresse IP sur 10 min | `30` |
| `TIME_SCALE` | serveur | Accélère (< 1) ou ralentit les durées du déroulé, pour les tests (sauf le combat) | `1` |
| `TRUST_PROXY` | serveur | Proxys de confiance (adresse IP réelle des joueurs) ; `true` derrière Render | `loopback` |
| `DUEL_FIGHT_SECONDS` | serveur | Durée maximale d'un combat du duel (5 à 600 s) ; à l'échéance, classement aux PV restants | `150` |
| `PLAY_TIME_SCALE` | serveur | Raccourcit (< 1) la durée de jeu des épreuves 2 à 5, pour les tests (0,02 à 4) | `1` |
| `NEXT_PUBLIC_GAME_SERVER_URL` | site | Adresse du serveur vue par les navigateurs | même machine, port 2567 |
| `NEXT_PUBLIC_PUBLIC_WEB_URL` | site | Adresse publique du site pour le lien d'invitation | adresse locale détectée |

Les variables `NEXT_PUBLIC_*` sont lues **au moment du build** du site.

## Architecture

```
wizarding-games/
  apps/
    game-server/   serveur Colyseus (Node.js) : source de vérité de la partie
    web/           site Next.js (App Router) : menu, hôte, écran principal, manettes
  packages/
    shared/        contrat réseau, maisons, validation, synchronisation d'horloge
    game-logic/    logique pure, testable sans réseau (anti-doublon d'actions… puis épreuves et scores)
```

Le site et le serveur sont deux processus distincts. GitHub Pages ne peut pas exécuter de serveur temps réel :
le jeu tourne sur l'ordinateur de l'hôte (ou plus tard sur un hébergeur Node.js, voir Phase 6).

### Pages

| Route | Rôle |
| --- | --- |
| `/` | Menu principal : organiser un tournoi ou rejoindre avec un code |
| `/host` | Création de la salle et commandes de l'hôte : QR code, ouvrir l'écran, lancer, pause, arrêter, retirer un joueur |
| `/display/[roomCode]` | Écran principal 16:9 : la Grande Salle (sorciers qui se déplacent, sorts, invitation avec QR code), puis la cérémonie d'ouverture |
| `/join/[roomCode]` | Lettre d'admission à Poudlard : le joueur signe de son pseudo |
| `/controller/[roomCode]` | Manette : création du sorcier, puis joystick et sorts, puis acclamations pendant la cérémonie |

`/results/[roomCode]` arrivera avec la Phase 5, quand il y aura des résultats à afficher.

### Le salon (Phase 2)

1. **Lettre de Poudlard** : le joueur ouvre l'enveloppe, signe de son pseudo et entre.
2. **Création du sorcier**, étape par étape ; chaque choix est validé et diffusé par le serveur :
   - *élève* : 22 personnages de la saga (Harry, Hermione, Ron, Ginny, Neville, Fred, George, Drago, Luna,
     Cho, Cedric…), chacun incarnable par un seul joueur, ou un **sorcier personnalisé** (coiffure, couleur,
     teint, yeux, visage, accessoires) ;
   - *maison* : Gryffondor, Serpentard, Serdaigle, Poufsouffle, ou le **Choixpeau**, qui équilibre les maisons
     (tirage sur le serveur, plus une maison est nombreuse, moins il y envoie) ;
   - *baguette* : bois (13), cœur (phénix, dragon, licorne), longueur de 23 à 37 cm, manche ; la baguette
     d'origine du personnage est proposée ;
   - *magie* : couleur de la lueur de la baguette et des sorts ;
   - *prêt* : sceau de cire. Toute modification ultérieure retire le statut « prêt ».
3. **Grande Salle** : une fois prêt, le téléphone devient une manette. Le joystick déplace le sorcier sur le
   grand écran (déplacements calculés par le serveur à 20 Hz) ; quatre sorts d'ambiance, avec temps de
   recharge vérifié par le serveur : *Lumos*, *Wingardium Leviosa*, *Avis*, *Acclamation*.
   La manette est pensée pour les épreuves : joystick flottant (le pouce se pose n'importe où dans la zone),
   multi-touch (déplacement et sort en même temps), disposition console en paysage, plein écran (Android ;
   iPhone ne le permet pas pour une page web), écran maintenu allumé (Wake Lock, iOS 16.4+) et indicateur
   de latence réseau. « Modifier mon sorcier » ramène à la création du profil.
4. **Lancement** par l'hôte, possible seulement quand au moins 2 sorciers sont tous prêts et connectés.
5. **Cérémonie d'ouverture**, synchronisée par des échéances serveur : ouverture, présentation de chaque
   maison représentée (ses membres et un compteur d'acclamations alimenté depuis les téléphones), réunion des
   maisons. L'hôte peut mettre en pause, reprendre ou arrêter (retour au salon, profils conservés).
   À la fin de la cérémonie, le Duel de sorciers commence, puis les épreuves s'enchaînent toutes seules.

### Épreuve 1 : le Duel de sorciers

Tous les joueurs s'affrontent en même temps dans une salle de duel inspirée de Poudlard (voûtes, vitraux,
rayons de lune, torches, bannières des quatre maisons, sol en perspective, braseros qui servent d'abri).
Chaque sorcier apparaît avec le personnage choisi au salon et les couleurs de sa maison.

**Déroulé** (cadencé par le serveur, identique sur tous les écrans) : présentation de l'arène et des sorts →
présentation des duellistes → compte à rebours 3, 2, 1 → « Duel ! » → combat (PV de chacun en haut de l'écran,
fil des éliminations) → annonce du vainqueur → points individuels et points de maison → **retour dans la
Grande Salle** (Coupe des Quatre Maisons), puis l'épreuve suivante démarre seule. L'hôte peut
écourter les présentations (« Passer »), mettre en pause (les sorts restent figés en l'air) ou arrêter.

**Manette** : joystick (déplacement et visée ; le sort part vers l'adversaire le plus proche dans un cône de
32° autour de la direction visée) et quatre sorts utilisables pendant la marche (multi-touch) :

| Sort | Effet | Recharge |
| --- | --- | --- |
| *Expelliarmus* | rayon rouge rapide : 15 dégâts et recul | 0,7 s |
| *Stupefix* | éclair bleu : 6 dégâts, la cible ne peut plus bouger ni lancer de sort pendant 1,6 s | 3,8 s |
| *Protego* | bouclier transparent de 1,3 s qui arrête **tous** les sorts (on avance plus lentement) | 3,2 s |
| *Confringo* (spécial) | boule de feu lente qui explose : 26 dégâts au centre, la moitié au bord | 11 s |

Tout le monde commence à 100 PV. La baguette s'illumine avant le départ du sort (140 à 420 ms), ce qui
laisse le temps d'esquiver ou de se protéger ; les sorts qui se croisent s'annulent dans une gerbe
d'étincelles, les braseros les arrêtent. Un sorcier à 0 PV tombe, devient un fantôme et ne peut plus agir ;
son téléphone le lui dit et passe en mode spectateur. Le dernier debout gagne ; si le temps est écoulé, le
classement se fait aux PV restants (puis dégâts infligés, puis éliminations).

**Points** : 100 pour le vainqueur, 10 pour le dernier, répartis entre les deux selon la place, plus
15 points par sorcier éliminé. **Points de maison** : moyenne des points de ses membres (une maison de deux
sorciers lutte à armes égales avec une maison de cinq) ; ils s'ajoutent à la Coupe des Quatre Maisons.

**Ce que le serveur calcule** (`packages/game-logic/src/duel.ts`, sans dépendance réseau, testé seul) :
déplacements, visée, temps de recharge, trajectoires (sous-pas de 16 ms et collisions balayées, aucun sort ne
traverse une cible), boucliers, étourdissements, explosions, dégâts, éliminations et classement. Chaque sort
en vol est publié une seule fois (départ, vitesse, heure serveur) : la télé le dessine à chaque image avec
l'horloge synchronisée, sans inventer sa position. Impacts, blocages, explosions et chutes arrivent à la
télé sous forme d'événements, avec étincelles, ondes de choc et tremblement de l'écran.

**Son** : ambiance et bruitages synthétisés en direct (Web Audio), aucun enregistrement. Le navigateur
exige un geste : bouton « Activer le son » en bas de la télé (puis « Couper le son »).

### Enchaînement du tournoi

Duel → Course du Vif d'or → Cours de potions → Labyrinthe interdit → Bataille des quatre maisons →
cérémonie finale. Après chaque épreuve, halte de 15 s dans la Grande Salle (scores des maisons, carte
« Épreuve suivante » avec son compte à rebours), puis l'épreuve suivante démarre seule. Pendant la halte,
l'hôte peut lancer l'épreuve tout de suite, mettre en pause ou terminer. Chaque épreuve suit le même
déroulé, cadencé par le serveur : présentation (règles et commandes) → 3, 2, 1 → jeu → résultats (places et
points, identiques sur la télé et les téléphones). Points de chaque épreuve : 100 pour le premier, 10 pour
le dernier, plus les bonus de l'épreuve ; les maisons gagnent la **moyenne** des points de leurs membres.

### Épreuve 2 : la Course du Vif d'or

Terrain de Quidditch. Chacun pilote son balai au joystick (inertie, vitesse limitée) et franchit les sept
anneaux dorés dans l'ordre, trois tours. Boutons : **Accélérer** (recharge 5 s), **Freiner**, **Tonneau**
(esquive rapide, protège des Cognards). Les Cognards rebondissent sur le terrain et font caler le balai ;
les fioles bleues donnent 5 points et une accélération. Après 15 s, le Vif d'or apparaît, file au hasard
et fuit les balais trop proches : 30 points à qui l'attrape. Classement : anneaux franchis, puis ordre d'arrivée.

### Épreuve 3 : le Cours de potions

Cachots du château, un chaudron par joueur. **Chaque téléphone reçoit sa propre recette secrète** (2 à 4
ingrédients, un ou deux « remuer n fois », une chauffe), envoyée à lui seul par un message individuel :
elle n'apparaît ni dans l'état public ni sur la télé, qui ne montre que les chaudrons, la couleur, la
progression et les explosions. Il faut ajouter les ingrédients dans l'ordre, remuer le bon nombre de fois,
puis **Chauffer** et **Arrêter** quand la jauge est dans la zone verte. Une erreur fait exploser le
chaudron et passe à la recette suivante. Toutes les 20 s, un événement touche toute la classe : feu ardent
(la chaleur monte plus vite), Peeves (l'étagère change d'ordre sur les téléphones) ou inspection du
professeur (potions réussies comptées double). Classement : potions réussies.

### Épreuve 4 : le Labyrinthe interdit

Forêt interdite, labyrinthe généré à chaque partie (23 × 13 cases). Flèches pour se déplacer (maintenir
pour avancer), **Révélio** (recharge 9 s) pour dévoiler les passages secrets autour de soi. Reliques à
ramasser : trois ouvrent la sortie au centre. Acromantules qui chassent les joueurs proches (une prise :
retour au départ, une relique perdue), murs qui bougent toutes les 10 s, deux paires de portails, potions
de vitesse. Classement : sortis d'abord (dans l'ordre), puis reliques, puis cases explorées.

### Épreuve 5 : la Bataille des quatre maisons

Grande arène, un camp par maison aux quatre coins. Joystick, **Stupéfix** (étourdit l'adversaire le plus
proche, qui lâche sa relique), **Protego** (bloque Stupéfix), **Capturer** (rester 1,2 s dans un camp
adverse pour lui voler une relique). Les reliques apparaissent au centre ; on les rapporte chez soi. Le
classement des maisons se fait à la **moyenne par membre**, pour que les petites maisons aient leurs
chances ; les points individuels ajoutent les dépôts, vols et étourdissements.

### Cérémonie finale

Les maisons sont révélées une à une, de la dernière à la première, avec leurs points ; la bannière de la
maison gagnante s'illumine, le trophée monte sous une pluie de confettis ; puis le champion du tournoi et
le podium (2e et 3e), la meilleure performance de chaque épreuve et le palmarès complet. Chaque téléphone
affiche son rang, celui de sa maison et ses points par épreuve. L'hôte peut passer une étape, lancer un
**Nouveau tournoi** (nouvelle cérémonie d'ouverture, mêmes sorciers) ou revenir au salon.

### Ce que le serveur décide (jamais le téléphone)

`apps/game-server/src/rooms/TournamentRoom.ts` :

- **Identité** : à la première entrée, le téléphone génère un jeton secret ; le serveur n'en garde que
  l'empreinte SHA-256 et attribue un `playerId` public. Une connexion ne peut agir que sur le joueur auquel
  elle est liée (`PlayerRegistry`). Le champ `playerId` éventuellement envoyé par un client est ignoré.
- **Hôte** : la création passe par `POST /api/rooms`, qui renvoie le code et une clé d'hôte gardée par le
  navigateur de l'hôte. Le panneau hôte et l'écran principal en ont besoin pour se connecter ; elle ne figure
  jamais dans l'état synchronisé.
- **Entrée** : 12 joueurs au maximum, pseudos de 2 à 16 caractères, uniques sans tenir compte de la casse ni
  des accents. Plus aucune nouvelle entrée une fois le tournoi commencé ; un joueur connu revient toujours.
- **Reconnexion** :
  - coupure courte (Wi-Fi, veille) : le SDK se reconnecte seul, le joueur garde sa place pendant 60 s et
    apparaît « déconnecté » en attendant ;
  - page rechargée, ou retour après plus de 60 s : le téléphone revient avec son jeton et retrouve son
    personnage ; l'ancienne connexion, si elle existe encore, perd le contrôle (`REPLACED`) ;
  - dans le salon, un joueur qui part libère sa place ; une fois le tournoi lancé, il reste inscrit.
- **Exclusion** : l'hôte peut retirer un joueur avant le début ; son jeton est alors refusé dans cette salle.
- **Anti-doublon** : chaque action porte un identifiant unique (`aid`) ; une action reçue deux fois n'est
  appliquée qu'une fois (`ActionLedger`).
- **Anti-flood** : 40 messages par seconde et par connexion (rafales jusqu'à 80).
- **Profil** : personnage unique par joueur, apparence personnalisée limitée aux options autorisées, maison,
  Choixpeau, baguette et couleur validés (`rooms/profile.ts`) ; profil figé une fois le tournoi lancé.
- **Déplacements et sorts** : le téléphone n'envoie qu'une direction numérotée ; le serveur intègre la
  position dans la salle et applique les temps de recharge des sorts.
- **Horloge** : les chronos sont des échéances en heure serveur (`phaseEndsAt`), mises en pause par le serveur. Chaque client mesure son
  décalage avec le serveur par ping/pong (`ClockSync`) ; aucun chrono local indépendant.
- **Fermeture** : une salle se ferme après 30 min sans aucune connexion, et au plus tard après 12 h. Elle
  survit à un écran ou un panneau hôte rechargé.

### Direction artistique

Le jeu doit ressembler à un jeu vidéo dans le château, pas à un tableau de bord web : matières anciennes,
lumière de bougie, ornements fins, aucun dégradé « interface moderne » ni halo brillant.

- **Polices** (deux familles seulement, toutes deux sous licence SIL Open Font License 1.1, qui autorise
  l'usage, l'intégration et la redistribution ; installées via `@fontsource`, servies par l'application) :
  - *Henny Penny* (Brownfox) pour les grands titres, les noms des maisons, les cérémonies et les menus. Son
    lettrage fantaisie aux empattements effilés évoque celui de la saga sans copier le logo officiel. À
    utiliser à partir de 18 px environ ; les chiffres sont composés en EB Garamond, plus lisibles.
  - *EB Garamond* (Georg Duffner, Octavio Pardo) pour tout le reste : texte courant, italiques, petites
    capitales gravées (`.smallcaps`) pour les étiquettes et les boutons.
- **Matières** (`apps/web/src/app/theme.css`, textures SVG procédurales dans `apps/web/public/textures/`) :
  pierre de taille, parchemin vieilli, bois sombre ciré, laiton brossé, cire à cacheter, filets dorés.
- **Ornements** (`components/ui/Ornaments.tsx`) : fleurons d'angle et séparateurs à la manière des livres
  anciens. **Métaux et étoffes** (`components/art/filters.tsx`) : filtres SVG qui donnent du relief aux animaux
  des blasons (or, argent, bronze, fer) et une trame tissée aux bannières.
- **Décors** : couloir du château éclairé de torches (menu), Grande Salle avec plafond enchanté, fenêtres à
  vitraux, bannières de tissu, table des professeurs et sol dallé (écran télé), portraits encadrés d'or,
  bannières, médaillons de laiton et rose des vents (manette).

### Son

Ambiance et bruitages synthétisés en direct (Web Audio), aucun enregistrement : nappe douce et tintements
dans la Grande Salle (salon, cérémonies, haltes), nappe grave pendant les épreuves, carillons, arrivées des
joueurs, sorts, acclamations, comptes à rebours, explosions, victoire. Les navigateurs exigent un geste :
le son démarre au clic sur « Écran principal » ou au premier clic sur l'écran ; « Couper le son » en bas.

### Données privées

Tout l'état Colyseus est visible par tous les clients de la salle : il ne contient que des données publiques
(pseudo, maison, score, statut). Les informations propres à un joueur passent par des messages individuels
(`client.send`), par exemple `welcome` et la recette secrète de chaque joueur au Cours de potions (message `secret`, renvoyé
à la reconnexion).

## Tests

```bash
npm test                                   # tous les tests
npm run simulate -- --players 12 --churn   # simulation sur un serveur lancé (npm run dev:server)
npm run simulate -- --players 12 --duel    # 12 bots jouent un Duel de sorciers complet
npm run simulate -- --players 8 --duel --watch --room CODE --host-key CLÉ   # bots dans une salle ouverte sur la télé
```

- `packages/shared/test` : codes de salle, pseudos, maisons, synchronisation d'horloge, personnages,
  apparences, baguettes, étapes du profil, conditions de lancement.
- `packages/game-logic/test` : anti-doublon d'actions, chrono avec pause, Choixpeau, déplacements ; duel :
  trajectoires, recharge, Protego, esquive, Stupefix, explosion, braseros, sorts qui s'annulent, visée,
  pause, éliminations, classement et égalités, abandon, points, positions de départ.
- `apps/game-server/test/identity.test.ts` : jetons et liaison session ↔ joueur.
- `apps/game-server/test/room.integration.test.ts` : un vrai serveur et de vrais clients WebSocket.
  Création de salle, clé d'hôte, 12 joueurs et refus du 13e, pseudos en double, départ dans le salon,
  rechargement d'un téléphone, 6 rechargements simultanés dans une salle pleine, coupure réseau et
  reconnexion automatique, manette qui tente d'agir comme hôte ou pour un autre joueur, actions en double,
  exclusion, ping/pong.
- `apps/game-server/test/lobby.integration.test.ts` : profils, personnages déjà pris, sorcier personnalisé,
  Choixpeau, « prêt », déplacements (dont 12 simultanés et après rechargement), sorts et recharge, droits de
  l'hôte, déroulé complet de la cérémonie, pause, rechargement pendant la cérémonie, arrêt, 12 personnages.
- `apps/game-server/scripts/simulate.ts` : N manettes de test sur un serveur réel, avec mesure de la
  synchronisation et de la latence ; création des 12 sorciers, « prêt », déplacements et sorts simultanés,
  rechargement de la moitié des téléphones (`--churn`), lancement, acclamations et retour au salon.
- `apps/game-server/test/duel.integration.test.ts` et `duelGame.test.ts` : déroulé du duel, sorts refusés
  avant le signal, Expelliarmus et Protego, projectiles publiés, Stupefix, pause, rechargement en plein duel,
  « Passer », duels complets de bots à 2, 4, 8 et 12 (un seul vainqueur, places, points, maisons), fin figée
  dès que le duel est décidé, relance depuis la Grande Salle et fin du tournoi.
- `packages/game-logic/test/arenaGames.test.ts` : les quatre autres épreuves sans réseau (anneaux et tours,
  Cognards, tonneau, Vif d'or ; recettes, erreurs, surchauffe, événements ; génération du labyrinthe,
  reliques, sortie, acromantules, portails, Révélio, murs mobiles ; reliques, Stupéfix, Protego, capture,
  moyenne par maison) et des bots qui les jouent.
- `apps/game-server/test/tournament.integration.test.ts` : tournois **complets** joués par des bots à 2, 4,
  8 et 12 (cinq épreuves enchaînées, points, historique, cérémonie finale, nouveau tournoi), recette
  secrète envoyée au seul joueur concerné, commandes de l'hôte pendant les épreuves.

### Parcours navigateur de bout en bout

```bash
npm run dev:server & npm run dev:web &     # ou start:all après un build
npm run e2e -- 2 4 8 12                    # nombre de téléphones à simuler (iPhone 13, Chromium)
```

`e2e/lobby.e2e.cjs` ouvre l'hôte, la télé et N téléphones dans de vrais navigateurs, et vérifie, pour chaque
taille de salle : le QR code (décodé depuis l'image, adresse du réseau local et chemin `/join/CODE`),
l'arrivée en direct de chaque joueur sur la télé et chez l'hôte, la création des profils (personnage de la
saga, sorcier personnalisé, Choixpeau, baguette sur mesure, maisons choisies librement), le personnage déjà
pris puis libéré, les changements de maison, le bouton « Lancer » bloqué tant que tout le monde n'est pas
prêt, le multi-touch (joystick + sort), trois sortes de reconnexion (rechargement, coupure réseau, onglet
fermé puis rouvert), le lancement réservé à l'hôte, le refus d'un nouveau joueur après le lancement, les
comptes à rebours identiques sur tous les téléphones, le rechargement pendant la cérémonie, l'arrêt et
l'exclusion. Il mesure aussi le délai entre l'appui sur un téléphone et l'affichage sur la télé.
Options : `E2E_BASE` (adresse du site), `E2E_SHOTS` (dossier de captures), `E2E_REPORT` (rapport JSON).

`e2e/online.e2e.cjs` reproduit le jeu en ligne (site et serveur à des adresses différentes) : accueil, choix
« Écran principal » qui crée la salle, lien du QR code, téléphones entrés par « Manette » ou par le lien,
lancement, « Passer », pause, reprise et arrêt depuis l'écran principal.

```bash
TIME_SCALE=0.4 DUEL_FIGHT_SECONDS=90 npm run dev:server & npm run dev:web &
npm run e2e:duel -- 2 4 8 12
```

`e2e/duel.e2e.cjs` joue des duels entiers dans de vrais navigateurs, avec des téléphones de tailles variées
(iPhone 13, Pixel 7, iPhone SE, Galaxy S9+, iPhone 14 Pro Max, iPhone 13 tenu à l'horizontale) : bouton du
son, lancement, cérémonie écourtée, arène, duellistes, compte à rebours identique sur la télé et les
téléphones, disposition de la manette (rien ne déborde ni ne se chevauche), sorts bloqués avant le signal,
Expelliarmus visible en vol puis bloqué par Protego, dégâts identiques sur la télé et le téléphone touché,
sort confirmé sans refus pour le lanceur, Stupefix, pause, manette rechargée en plein duel, puis un combat
entier joué **au toucher** (un doigt tient le joystick, un autre touche les sorts), téléphones éliminés
vérifiés en direct, vainqueur, places et points identiques partout, retour dans la Grande Salle et entrée
refusée à un retardataire. Captures dans `docs/captures-duel/`.

```bash
TIME_SCALE=0.35 DUEL_FIGHT_SECONDS=12 PLAY_TIME_SCALE=0.25 npm run dev:server & npm run dev:web &
npm run e2e:tournament -- 2 4 8 12
```

`e2e/tournament.e2e.cjs` joue le **tournoi entier** dans de vrais navigateurs, les téléphones pilotés au
toucher : enchaînement automatique des cinq épreuves, balai dirigé vers les anneaux et Accélérer en
recharge, recette secrète absente de la télé puis suivie pas à pas jusqu'à la potion réussie (et une erreur
volontaire), déplacements et Révélio dans le labyrinthe, reliques rapportées et Stupéfix dans la bataille,
disposition de chaque manette, résultats identiques sur la télé et les téléphones, cérémonie finale (rangs
identiques sur les téléphones), nouveau tournoi puis retour au salon. Captures dans `docs/captures-tournoi/`.

Le serveur envoie l'état aux écrans toutes les 33 ms (30 fois par seconde) ; la télé et les téléphones
ne redessinent que ce qui a changé.

La CI (`.github/workflows/wizarding-games.yml`) lance les types, les tests, la simulation à 12 manettes, un
duel complet de 12 bots (les tournois complets sont dans `npm test`) et le build du site.

Les tests automatiques ne remplacent pas un essai avec de vrais téléphones : ce sera fait en Phase 6.
