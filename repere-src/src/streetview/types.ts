import type { LatLng } from '../movement/geo';

/**
 * Interface commune aux fournisseurs d'images au niveau de la rue.
 * L'appli utilise Mapillary (src/streetview/mapillary.ts) ; les tests de bout en bout
 * branchent une fausse implémentation (tests/fake-provider.js) via window.__repereProvider.
 */

/** Lien vers une image voisine, avec le cap (degrés, sens horaire depuis le nord) du déplacement. */
export interface StreetLink {
  id: string;
  heading: number;
}

export interface Pov {
  /** Cap du regard, degrés, sens horaire depuis le nord. */
  heading: number;
  /** Inclinaison, degrés : positif vers le haut. */
  pitch: number;
}

export interface ImageHit extends LatLng {
  id: string;
}

/** Une vue immersive affichée dans un élément de la page. */
export interface StreetView {
  getImageId(): string | null;
  getPosition(): LatLng | null;
  getLinks(): StreetLink[];
  getPov(): Pov;
  /** Oriente la caméra sur l'image actuelle. */
  setPov(pov: Pov): void;
  /** Va sur une autre image ; résout `true` une fois affichée, `false` en cas d'échec. */
  moveTo(id: string): Promise<boolean>;
  /** Le regard a changé (glisser à la souris ou au doigt, ou setPov). */
  onPovChange(cb: (pov: Pov) => void): () => void;
  /** Nouvelle image affichée (position et liens à jour). */
  onImageChange(cb: (id: string) => void): () => void;
  destroy(): void;
}

export interface CreateViewOptions {
  imageId: string;
  heading: number;
}

export interface StreetProvider {
  /** Nom affiché dans l'interface. */
  name: string;
  /** Prêt à servir des images (jeton présent) ? */
  isConfigured(): boolean;
  createView(container: HTMLElement, options: CreateViewOptions): Promise<StreetView>;
  /** Images dans la boîte [ouest, sud, est, nord], de préférence à 360°. */
  searchImages(bbox: [number, number, number, number], limit?: number): Promise<ImageHit[]>;
}

/** Jeton refusé par le fournisseur (401/403). */
export class ProviderAuthError extends Error {}
