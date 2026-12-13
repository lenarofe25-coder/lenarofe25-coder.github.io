import { mcq, tf, type CompactNotion } from '../../content/types';

export const RESEAUX: Record<string, CompactNotion> = {
  osi: {
    def: 'Le modèle OSI découpe la communication réseau en 7 couches, chacune rendant un service à la couche supérieure. Le modèle TCP/IP en compte 4 : accès réseau, Internet, transport et application.',
    points: [
      'Couches OSI : 1 Physique, 2 Liaison, 3 Réseau, 4 Transport, 5 Session, 6 Présentation, 7 Application.',
      'Unités de données (PDU) : bit (1), trame (2), paquet (3), segment ou datagramme (4).',
      'Encapsulation : chaque couche ajoute son en-tête en descendant ; la réception fait l’inverse.',
      'Équipements typiques : concentrateur (1), commutateur (2), routeur (3).',
    ],
    ex: 'Ouvrir une page web : HTTP (7), TCP (4), IP (3), Ethernet (2), signal sur le câble (1).',
    trap: 'Un commutateur classique travaille en couche 2 avec des adresses MAC, pas des adresses IP.',
    cards: [
      ['Couche 3 de l’OSI ?', 'La couche Réseau (IP, routage).'],
      ['PDU de la couche 2 ?', 'La trame.'],
      ['Qu’est-ce que l’encapsulation ?', 'Chaque couche ajoute son en-tête aux données de la couche supérieure.'],
    ],
    quiz: [
      mcq('À quelle couche OSI travaille un routeur ?', ['3 – Réseau', '2 – Liaison', '4 – Transport', '1 – Physique'], 'Il achemine les paquets selon l’adresse IP.'),
      mcq('TCP appartient à la couche…', ['Transport', 'Réseau', 'Application', 'Liaison'], 'Couche 4 : segments, ports, fiabilité.'),
      tf('Le modèle TCP/IP comporte 7 couches.', false, 'Il en comporte 4 ; c’est OSI qui en compte 7.'),
    ],
    exo: {
      q: 'Classer dans les couches OSI : adresse MAC, port 443, adresse IP, câble RJ45.',
      steps: ['Câble RJ45 : support physique, couche 1.', 'Adresse MAC : liaison, couche 2. Adresse IP : réseau, couche 3.', 'Port 443 : transport, couche 4.'],
      a: 'RJ45 → 1, MAC → 2, IP → 3, port → 4',
    },
  },
  ethernet: {
    def: 'Ethernet est la technologie de réseau local dominante. Les trames y sont adressées par des adresses MAC de 48 bits ; le commutateur apprend leur emplacement dans sa table MAC.',
    points: [
      'Adresse MAC : 6 octets en hexadécimal, par exemple 00:1A:2B:3C:4D:5E.',
      'Le commutateur associe chaque MAC source au port de réception (table CAM).',
      'MAC de destination inconnue : la trame est diffusée sur tous les ports sauf celui d’arrivée.',
      'Adresse de diffusion : FF:FF:FF:FF:FF:FF.',
    ],
    ex: 'ARP demande « Qui a 192.168.1.1 ? » en diffusion ; l’hôte concerné répond avec sa MAC.',
    trap: 'Une adresse MAC n’est utile que sur le segment local : un routeur change les MAC à chaque saut, pas les IP.',
    cards: [
      ['Taille d’une adresse MAC ?', '48 bits (6 octets).'],
      ['Comment le commutateur remplit-il sa table ?', 'Il apprend la MAC source de chaque trame reçue.'],
      ['Rôle d’ARP ?', 'Trouver l’adresse MAC correspondant à une adresse IP locale.'],
    ],
    quiz: [
      mcq('Que fait un commutateur pour une MAC de destination inconnue ?', ['Il diffuse sur tous les ports sauf l’entrée', 'Il jette la trame', 'Il l’envoie au routeur', 'Il répond lui-même'], 'C’est l’inondation (flooding).'),
      mcq('Adresse MAC de diffusion ?', ['FF:FF:FF:FF:FF:FF', '00:00:00:00:00:00', '255.255.255.255', '01:00:5E:00:00:01'], '255.255.255.255 est la diffusion IP, pas MAC.'),
      tf('Les adresses MAC changent à chaque routeur traversé.', true, 'L’en-tête de couche 2 est réécrit à chaque saut ; l’IP reste la même (hors NAT).'),
    ],
    exo: {
      q: 'Le PC A (port 1) envoie une trame au PC B (port 3) ; la table du commutateur est vide. Décrire ce qui se passe.',
      steps: ['Le commutateur apprend MAC_A → port 1.', 'MAC_B est inconnue : la trame est diffusée sur tous les ports sauf le 1.', 'Quand B répond, il apprend MAC_B → port 3 ; les échanges suivants sont directs.'],
      a: 'Apprentissage, inondation, puis commutation ciblée',
    },
  },
  ipv4: {
    def: 'Une adresse IPv4 fait 32 bits, notés en 4 octets décimaux. Le masque sépare la partie réseau de la partie hôte.',
    points: [
      'Notation CIDR : 192.168.1.10/24 signifie un masque 255.255.255.0.',
      'Plages privées (RFC 1918) : 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16.',
      'Adresse réseau : bits hôtes à 0 ; adresse de diffusion : bits hôtes à 1.',
      'La passerelle par défaut est le routeur qui permet de sortir du réseau local.',
    ],
    ex: '192.168.1.10/24 : réseau 192.168.1.0, diffusion 192.168.1.255, 254 hôtes utilisables.',
    trap: 'On ne peut pas attribuer à un hôte l’adresse réseau ni l’adresse de diffusion.',
    cards: [
      ['Masque de /24 ?', '255.255.255.0'],
      ['Les 3 plages privées IPv4 ?', '10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16'],
      ['Nombre d’hôtes dans un /24 ?', '2⁸ − 2 = 254'],
    ],
    quiz: [
      mcq('Laquelle est une adresse privée ?', ['172.20.5.1', '172.32.0.1', '8.8.8.8', '193.168.1.1'], '172.16.0.0/12 couvre 172.16 à 172.31.'),
      mcq('Adresse de diffusion de 10.0.5.0/24 ?', ['10.0.5.255', '10.0.255.255', '10.255.255.255', '10.0.5.0'], 'Les 8 bits hôtes à 1 : .255.'),
      tf('127.0.0.1 désigne la machine locale.', true, 'C’est l’adresse de bouclage (loopback).'),
    ],
    exo: {
      q: 'Pour 192.168.10.77/24, donner l’adresse réseau, la diffusion et la plage d’hôtes.',
      steps: ['/24 : les 3 premiers octets forment le réseau.', 'Réseau : 192.168.10.0 ; diffusion : 192.168.10.255.', 'Hôtes : de .1 à .254.'],
      a: 'Réseau 192.168.10.0, diffusion .255, hôtes .1 à .254',
    },
  },
  subnet: {
    def: 'Le sous-réseautage découpe un réseau en sous-réseaux plus petits en empruntant des bits à la partie hôte.',
    points: [
      'Nombre d’hôtes par sous-réseau : 2^(bits hôtes) − 2.',
      'Pas (taille de bloc) : 256 − valeur de l’octet du masque.',
      '/26 = 255.255.255.192 : pas de 64, 62 hôtes.',
      'VLSM : des masques de tailles différentes selon les besoins.',
    ],
    ex: '192.168.1.0/24 découpé en /26 : .0, .64, .128 et .192.',
    trap: 'Penser à retirer 2 adresses (réseau et diffusion) pour compter les hôtes.',
    cards: [
      ['Masque d’un /27 ?', '255.255.255.224'],
      ['Nombre d’hôtes dans un /28 ?', '2⁴ − 2 = 14'],
      ['Pas d’un /26 ?', '64'],
    ],
    quiz: [
      mcq('Masque minimal pour 50 hôtes ?', ['/26', '/27', '/25', '/28'], '/26 offre 62 hôtes ; /27 seulement 30.'),
      mcq('À quel sous-réseau /27 appartient 192.168.1.100 ?', ['192.168.1.96', '192.168.1.64', '192.168.1.100', '192.168.1.128'], 'Pas de 32 : 96 ≤ 100 < 128.'),
      tf('Un /30 fournit 2 adresses d’hôtes utilisables.', true, '2² − 2 = 2 : idéal pour une liaison point à point.'),
    ],
    exo: {
      q: 'Découper 192.168.5.0/24 en 4 sous-réseaux égaux. Donner masque et plages.',
      steps: ['4 sous-réseaux nécessitent 2 bits empruntés : /26.', 'Masque 255.255.255.192, pas de 64.', 'Sous-réseaux : .0, .64, .128 et .192 (hôtes .1–.62, .65–.126, .129–.190, .193–.254).'],
      a: '/26 : 4 sous-réseaux de 62 hôtes',
    },
  },
  'tcp-udp': {
    def: 'TCP et UDP sont les deux protocoles de transport. TCP est fiable et orienté connexion ; UDP est léger et sans connexion.',
    points: [
      'TCP : établissement en trois temps (SYN, SYN-ACK, ACK), accusés de réception, retransmission, ordre garanti.',
      'UDP : pas de connexion ni de garantie, mais une latence faible (voix, vidéo, DNS).',
      'Un port identifie une application : 80 HTTP, 443 HTTPS, 22 SSH, 53 DNS, 25 SMTP.',
      'Une socket associe une adresse IP et un port.',
    ],
    ex: 'Une visio utilise souvent UDP : un paquet perdu vaut mieux qu’un paquet en retard.',
    trap: 'DNS utilise surtout UDP/53, mais aussi TCP/53 pour les grandes réponses et les transferts de zone.',
    cards: [
      ['Étapes de l’ouverture TCP ?', 'SYN, SYN-ACK, ACK.'],
      ['Port de HTTPS ?', '443'],
      ['Avantage d’UDP ?', 'Faible latence, peu de surcharge.'],
    ],
    quiz: [
      mcq('Quel protocole garantit l’ordre des données ?', ['TCP', 'UDP', 'IP', 'ICMP'], 'TCP numérote les segments.'),
      mcq('Port par défaut de SSH ?', ['22', '21', '23', '3389'], '21 FTP, 23 Telnet, 3389 RDP.'),
      tf('UDP retransmet automatiquement les paquets perdus.', false, 'UDP n’offre aucune garantie ; l’application doit gérer les pertes.'),
    ],
    exo: {
      q: 'Choisir TCP ou UDP pour : transfert de fichier, jeu en ligne, envoi de mail. Justifier.',
      steps: ['Transfert de fichier : il faut l’intégrité, donc TCP.', 'Jeu en ligne : la latence prime, donc UDP.', 'Mail (SMTP) : fiabilité requise, donc TCP.'],
      a: 'Fichier : TCP ; jeu : UDP ; mail : TCP',
    },
  },
  'dhcp-dns': {
    def: 'DHCP attribue automatiquement une configuration IP aux machines ; DNS traduit les noms de domaine en adresses IP.',
    points: [
      'DHCP suit quatre étapes, DORA : Discover, Offer, Request, Ack.',
      'DHCP fournit l’IP, le masque, la passerelle, les DNS et une durée de bail.',
      'DNS : résolution récursive (serveur du FAI) et itérative (racine, TLD, serveur faisant autorité).',
      'Enregistrements DNS : A (IPv4), AAAA (IPv6), CNAME (alias), MX (mail), NS, PTR (inverse).',
    ],
    ex: 'nslookup example.com renvoie l’enregistrement A du domaine.',
    trap: 'Une adresse 169.254.x.x (APIPA) signale qu’aucun serveur DHCP n’a répondu.',
    cards: [
      ['Les 4 étapes de DHCP ?', 'Discover, Offer, Request, Ack (DORA).'],
      ['Enregistrement DNS pour le courrier ?', 'MX'],
      ['Que signifie une adresse 169.254.x.x ?', 'Pas de réponse DHCP (adresse APIPA).'],
    ],
    quiz: [
      mcq('Enregistrement DNS d’une adresse IPv6 ?', ['AAAA', 'A', 'MX', 'PTR'], 'A pour IPv4, AAAA pour IPv6.'),
      mcq('Premier message envoyé par un client DHCP ?', ['Discover', 'Request', 'Offer', 'Ack'], 'Il est diffusé pour trouver un serveur.'),
      tf('DNS associe des noms à des adresses MAC.', false, 'Il associe des noms à des adresses IP.'),
    ],
    exo: {
      q: 'Un PC obtient 169.254.12.4 et ne navigue pas. Proposer une démarche de diagnostic.',
      steps: ['169.254 : APIPA, aucun bail DHCP obtenu.', 'Vérifier le lien physique, le VLAN du port et le service DHCP (ou le relais ip helper-address).', 'Renouveler le bail : ipconfig /release puis /renew, ou dhclient.'],
      a: 'Problème DHCP : vérifier câble, VLAN, serveur ou relais, puis renouveler',
    },
  },
  vlan: {
    def: 'Un VLAN est un réseau local virtuel : il segmente un commutateur en plusieurs domaines de diffusion isolés.',
    points: [
      'Port d’accès : appartient à un seul VLAN, sans étiquette (untagged).',
      'Port trunk : transporte plusieurs VLAN avec une étiquette 802.1Q (tagged).',
      'Faire communiquer deux VLAN nécessite un routage : routeur ou commutateur de niveau 3.',
      'Intérêts : sécurité, réduction des diffusions, organisation par service.',
    ],
    ex: 'VLAN 10 Comptabilité, VLAN 20 Étudiants : leurs diffusions restent séparées.',
    trap: 'Deux VLAN ne communiquent pas sans routage, même s’ils sont sur le même commutateur.',
    cards: [
      ['Norme d’étiquetage des VLAN ?', 'IEEE 802.1Q'],
      ['Port d’accès ou trunk ?', 'Accès : un VLAN, sans étiquette. Trunk : plusieurs VLAN étiquetés.'],
      ['Comment relier deux VLAN ?', 'Par du routage inter-VLAN.'],
    ],
    quiz: [
      mcq('Un VLAN correspond à…', ['un domaine de diffusion', 'un domaine de collision', 'une adresse MAC', 'un port TCP'], 'Chaque VLAN isole les diffusions.'),
      mcq('Lien entre deux commutateurs portant plusieurs VLAN ?', ['Trunk', 'Accès', 'Console', 'Loopback'], 'Le trunk étiquette les trames 802.1Q.'),
      tf('Le « router-on-a-stick » utilise des sous-interfaces sur un seul lien trunk.', true, 'Une sous-interface par VLAN, par exemple g0/0.10 et g0/0.20.'),
    ],
    exo: {
      q: 'Sur un commutateur Cisco, placer le port Fa0/5 dans le VLAN 20.',
      steps: ['interface FastEthernet0/5', 'switchport mode access', 'switchport access vlan 20'],
      a: 'interface fa0/5 → switchport mode access → switchport access vlan 20',
    },
  },
  routage: {
    def: 'Le routage achemine les paquets entre réseaux. Chaque routeur consulte sa table de routage pour choisir le prochain saut.',
    points: [
      'Routes directement connectées, routes statiques et routes dynamiques (OSPF, RIP…).',
      'Correspondance du préfixe le plus long : la route la plus précise l’emporte.',
      'Route par défaut : 0.0.0.0/0, utilisée quand rien d’autre ne correspond.',
      'Distance administrative : priorité entre sources (connectée 0, statique 1, OSPF 110, RIP 120).',
    ],
    ex: 'ip route 10.2.0.0 255.255.0.0 192.168.1.2 (route statique Cisco).',
    trap: 'Le routage doit fonctionner dans les deux sens : sans route de retour, la réponse n’arrive pas.',
    cards: [
      ['Route par défaut en notation CIDR ?', '0.0.0.0/0'],
      ['Règle de choix entre plusieurs routes ?', 'Le préfixe le plus long l’emporte.'],
      ['Distance administrative d’OSPF ?', '110'],
    ],
    quiz: [
      mcq('Pour 10.1.1.5, quelle route est choisie ?', ['10.1.1.0/24', '10.1.0.0/16', '10.0.0.0/8', '0.0.0.0/0'], 'Le préfixe /24 est le plus long qui correspond.'),
      mcq('Protocole de routage à état de liens ?', ['OSPF', 'RIP', 'ARP', 'DHCP'], 'RIP est à vecteur de distance.'),
      tf('Une route statique s’adapte automatiquement aux pannes.', false, 'Elle est fixe ; seuls les protocoles dynamiques recalculent.'),
    ],
    exo: {
      q: 'R1 (LAN 192.168.1.0/24) est relié à R2 par 10.0.0.0/30 (R1 = .1, R2 = .2). Ajouter sur R1 une route vers le LAN de R2, 192.168.2.0/24.',
      steps: ['Le réseau de destination est 192.168.2.0, masque 255.255.255.0.', 'Le prochain saut est l’interface de R2 : 10.0.0.2.', 'Ne pas oublier la route retour sur R2 vers 192.168.1.0/24.'],
      a: 'ip route 192.168.2.0 255.255.255.0 10.0.0.2',
    },
  },
  nat: {
    def: 'Le NAT traduit des adresses IP privées en adresse(s) publique(s). La forme la plus courante, PAT (NAT overload), partage une adresse publique grâce aux ports.',
    points: [
      'NAT statique : une adresse privée correspond à une adresse publique fixe (serveurs).',
      'PAT : de nombreux hôtes partagent une IP publique, distingués par port.',
      'Redirection de port (port forwarding) : rendre un service interne joignable depuis l’extérieur.',
      'Le NAT économise les adresses IPv4 mais complique certaines connexions entrantes.',
    ],
    ex: 'Une box Internet fait du PAT : tous les appareils du foyer sortent avec la même IP publique.',
    trap: 'Le NAT n’est pas un pare-feu, même s’il bloque de fait les connexions entrantes non sollicitées.',
    cards: [
      ['Qu’est-ce que le PAT ?', 'Un NAT qui partage une IP publique en distinguant les flux par port.'],
      ['Usage du NAT statique ?', 'Exposer un serveur avec une IP publique fixe.'],
      ['Qu’est-ce que la redirection de port ?', 'Rediriger un port public vers une machine interne.'],
    ],
    quiz: [
      mcq('Une box domestique utilise généralement…', ['le PAT', 'le NAT statique', 'aucun NAT', 'IPv6 uniquement'], 'Une IP publique pour tout le foyer.'),
      mcq('Pour rendre un serveur web interne accessible, on configure…', ['une redirection du port 80/443', 'un VLAN', 'un bail DHCP', 'un enregistrement MX'], 'Le port public est redirigé vers l’IP privée du serveur.'),
      tf('Le NAT a été introduit en partie pour pallier la pénurie d’adresses IPv4.', true, 'Les adresses privées réutilisables derrière une seule IP publique ralentissent l’épuisement.'),
    ],
    exo: {
      q: 'Trois PC (192.168.1.10, .11 et .12) naviguent via une box d’IP publique 203.0.113.5. Comment la box distingue-t-elle les réponses ?',
      steps: ['À la sortie, la box remplace l’IP source par 203.0.113.5 et attribue un port source unique.', 'Elle mémorise la correspondance dans sa table NAT.', 'Au retour, le port de destination indique quel PC doit recevoir le paquet.'],
      a: 'Grâce à la table de traduction IP:port (PAT)',
    },
  },
  ipv6: {
    def: 'IPv6 utilise des adresses de 128 bits, écrites en 8 groupes hexadécimaux, ce qui supprime la pénurie d’adresses.',
    points: [
      'Abréviation : zéros de tête omis, et une seule suite de groupes nuls remplacée par ::.',
      'Types : unicast global (2000::/3), lien local (fe80::/10), multicast (ff00::/8) ; pas de diffusion.',
      'Configuration automatique SLAAC grâce aux annonces de routeur (NDP).',
      'NDP remplace ARP ; un réseau local est généralement un /64.',
    ],
    ex: '2001:0db8:0000:0000:0000:0000:0000:0001 s’écrit 2001:db8::1.',
    trap: ':: ne peut apparaître qu’une seule fois dans une adresse, sinon elle est ambiguë.',
    cards: [
      ['Taille d’une adresse IPv6 ?', '128 bits'],
      ['Préfixe du lien local ?', 'fe80::/10'],
      ['Protocole IPv6 qui remplace ARP ?', 'NDP (Neighbor Discovery Protocol).'],
    ],
    quiz: [
      mcq('Forme abrégée de 2001:0db8:0000:0000:0001:0000:0000:0001 ?', ['2001:db8::1:0:0:1', '2001:db8::1::1', '2001:db8:0:0:1::1:1', '2001:db8:1:1'], 'Une seule suite :: ; on choisit la première quand deux suites ont la même longueur (RFC 5952).'),
      mcq('IPv6 n’a pas d’adresses de…', ['diffusion (broadcast)', 'multicast', 'unicast', 'lien local'], 'Le multicast remplace la diffusion.'),
      tf('Un réseau local IPv6 utilise typiquement un préfixe /64.', true, 'C’est la taille attendue par SLAAC.'),
    ],
    exo: {
      q: 'Abréger fe80:0000:0000:0000:020c:29ff:fe4a:0b1e.',
      steps: ['Supprimer les zéros de tête : fe80:0:0:0:20c:29ff:fe4a:b1e.', 'Remplacer la suite 0:0:0 par :: (une seule fois).', 'Vérifier : 8 groupes une fois développée.'],
      a: 'fe80::20c:29ff:fe4a:b1e',
    },
  },
  securite: {
    def: 'La sécurité réseau protège la confidentialité, l’intégrité et la disponibilité (triade CIA) des données et des services.',
    points: [
      'Pare-feu : filtre selon des règles (IP, port, état) ; politique par défaut « tout refuser ».',
      'Segmentation (VLAN, DMZ) : limiter les déplacements d’un attaquant.',
      'Chiffrement : TLS (HTTPS), SSH plutôt que Telnet, VPN (IPsec, WireGuard).',
      'Bonnes pratiques ANSSI : mises à jour, mots de passe robustes et MFA, journalisation, sauvegardes.',
    ],
    ex: 'Un serveur web public est placé en DMZ, isolé du réseau interne.',
    trap: 'Telnet et HTTP transmettent les mots de passe en clair : à remplacer par SSH et HTTPS.',
    cards: [
      ['Que signifie la triade CIA ?', 'Confidentialité, intégrité, disponibilité.'],
      ['Qu’est-ce qu’une DMZ ?', 'Une zone isolée qui héberge les services exposés à Internet.'],
      ['Remplaçant sécurisé de Telnet ?', 'SSH'],
    ],
    quiz: [
      mcq('Quelle politique par défaut est recommandée pour un pare-feu ?', ['Tout refuser, puis autoriser au besoin', 'Tout autoriser', 'Bloquer seulement les ports connus', 'Aucune règle'], 'C’est le principe du moindre privilège.'),
      mcq('Une attaque par déni de service vise surtout…', ['la disponibilité', 'la confidentialité', 'l’intégrité', 'l’authentification'], 'Elle rend le service inaccessible.'),
      tf('Le Wi-Fi WPA3 est plus sûr que WEP.', true, 'WEP est cassé depuis longtemps ; WPA3 est la norme actuelle.'),
    ],
    exo: {
      q: 'Écrire les règles de pare-feu pour une DMZ hébergeant un serveur web (192.168.50.10).',
      steps: ['Autoriser Internet → 192.168.50.10 en TCP 80 et 443.', 'Interdire DMZ → LAN, sauf flux strictement nécessaires.', 'Refuser tout le reste par défaut et journaliser.'],
      a: 'Autoriser HTTP/HTTPS vers le serveur, bloquer DMZ → LAN, politique par défaut deny',
    },
  },
};
