import type { HouseId } from "../houses.ts";
import { parseLook, type Look } from "./looks.ts";
import { parseWand, type Wand } from "./wands.ts";

/**
 * Élèves de Poudlard jouables. Chacun ne peut être incarné que par un joueur à la fois ;
 * le « sorcier personnalisé » est illimité.
 * Les avatars sont des illustrations originales qui reprennent les signes distinctifs de chaque
 * personnage (coiffure, lunettes, accessoires) ; aucune image officielle n'est utilisée.
 */
export interface CharacterInfo {
  id: string;
  name: string;
  /** Maison d'origine, proposée par défaut (le joueur reste libre de choisir). */
  house: HouseId;
  /** Signes distinctifs, en une ligne. */
  tagline: string;
  look: Look;
  wand: Wand;
}

const L = (s: string): Look => parseLook(s)!;
const W = (s: string): Wand => parseWand(s)!;

export const CUSTOM_CHARACTER_ID = "custom";

export const CHARACTERS: CharacterInfo[] = [
  // Gryffondor
  { id: "harry", name: "Harry Potter", house: "gryffindor", tagline: "Lunettes rondes, cicatrice en éclair, attrapeur né", look: L("messy.black.s2.green.oval.glasses+scar"), wand: W("houx.phenix.275.classique") },
  { id: "hermione", name: "Hermione Granger", house: "gryffindor", tagline: "Cheveux touffus, toujours un livre d'avance", look: L("bushy.brown.s1.brown.oval."), wand: W("vigne.dragon.275.sculpte") },
  { id: "ron", name: "Ron Weasley", house: "gryffindor", tagline: "Roux, taches de rousseur, joueur d'échecs redoutable", look: L("tousled.ginger.s1.blue.long.freckles"), wand: W("saule.licorne.355.classique") },
  { id: "ginny", name: "Ginny Weasley", house: "gryffindor", tagline: "Poursuiveuse au maléfice de Chauve-Furie imparable", look: L("long.ginger.s1.brown.oval.freckles"), wand: W("if.phenix.290.torsade") },
  { id: "neville", name: "Neville Londubat", house: "gryffindor", tagline: "Botaniste au grand cœur, plus brave qu'il ne le croit", look: L("neat.darkbrown.s2.hazel.round.blush"), wand: W("cerisier.licorne.330.classique") },
  { id: "fred", name: "Fred Weasley", house: "gryffindor", tagline: "Farceur, batteur, toujours en duo", look: L("tousled.ginger.s1.brown.long.freckles+letterF"), wand: W("chene.dragon.315.anneaux") },
  { id: "george", name: "George Weasley", house: "gryffindor", tagline: "Farceur, batteur, l'autre moitié du duo", look: L("tousled.ginger.s1.brown.long.freckles+letterG"), wand: W("noyer.dragon.315.anneaux") },
  { id: "seamus", name: "Seamus Finnigan", house: "gryffindor", tagline: "Spécialiste des explosions involontaires", look: L("tousled.sandy.s1.blue.round.blush"), wand: W("frene.dragon.300.noueux") },
  { id: "dean", name: "Dean Thomas", house: "gryffindor", tagline: "Artiste et fan de football", look: L("crop.black.s5.brown.oval."), wand: W("acajou.licorne.320.sculpte") },
  { id: "parvati", name: "Parvati Patil", house: "gryffindor", tagline: "Passionnée de divination", look: L("long.black.s4.dark.oval.earrings"), wand: W("cerisier.phenix.270.sculpte") },
  // Serpentard
  { id: "draco", name: "Drago Malefoy", house: "slytherin", tagline: "Cheveux platine plaqués, regard d'acier", look: L("slick.platinum.s1.grey.long."), wand: W("aubepine.licorne.255.classique") },
  { id: "pansy", name: "Pansy Parkinson", house: "slytherin", tagline: "Carré noir et répartie piquante", look: L("bob.black.s1.dark.oval.earrings"), wand: W("if.dragon.265.torsade") },
  { id: "blaise", name: "Blaise Zabini", house: "slytherin", tagline: "Élégant, calme, imperturbable", look: L("crop.black.s6.dark.long."), wand: W("ebene.dragon.330.sculpte") },
  { id: "theodore", name: "Théodore Nott", house: "slytherin", tagline: "Discret et redoutablement intelligent", look: L("swept.darkbrown.s1.grey.long."), wand: W("noyer.licorne.305.torsade") },
  // Serdaigle
  { id: "luna", name: "Luna Lovegood", house: "ravenclaw", tagline: "Boucles d'oreilles radis et Lorgnospectres", look: L("wavy.dirtyblonde.s1.pale.oval.radish+specs"), wand: W("sureau.phenix.300.noueux") },
  { id: "cho", name: "Cho Chang", house: "ravenclaw", tagline: "Attrapeuse de Serdaigle", look: L("long.black.s2.dark.oval."), wand: W("erable.phenix.285.classique") },
  { id: "padma", name: "Padma Patil", house: "ravenclaw", tagline: "Préfète, jumelle de Parvati", look: L("bun.black.s4.dark.oval.earrings"), wand: W("frene.phenix.270.sculpte") },
  { id: "terry", name: "Terry Boot", house: "ravenclaw", tagline: "Lecteur infatigable de la bibliothèque", look: L("neat.brown.s2.blue.oval.glasses"), wand: W("erable.licorne.310.classique") },
  // Poufsouffle
  { id: "cedric", name: "Cedric Diggory", house: "hufflepuff", tagline: "Champion loyal et fair-play", look: L("swept.darkbrown.s2.grey.oval."), wand: W("frene.licorne.310.classique") },
  { id: "hannah", name: "Hannah Abbot", house: "hufflepuff", tagline: "Couettes blondes et gentillesse", look: L("pigtails.blonde.s1.blue.round.blush"), wand: W("saule.licorne.280.classique") },
  { id: "ernie", name: "Ernie Macmillan", house: "hufflepuff", tagline: "Un brin solennel, toujours sincère", look: L("curly.brown.s2.hazel.round."), wand: W("chene.licorne.300.anneaux") },
  { id: "susan", name: "Susan Bones", house: "hufflepuff", tagline: "Tresse auburn et courage tranquille", look: L("braid.auburn.s1.brown.round.freckles"), wand: W("cerisier.dragon.285.torsade") },
];

export const CHARACTERS_BY_ID: ReadonlyMap<string, CharacterInfo> = new Map(CHARACTERS.map((c) => [c.id, c]));

export function isCharacterId(id: unknown): id is string {
  return typeof id === "string" && (id === CUSTOM_CHARACTER_ID || CHARACTERS_BY_ID.has(id));
}
