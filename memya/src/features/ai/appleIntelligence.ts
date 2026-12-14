import type { Scene } from '@/domain/video/script';

/**
 * Modèle de langage d'Apple sur l'appareil : uniquement dans l'app compilée pour iPhone
 * (fichier .ios.ts). Ici (web, Android) : indisponible, la vidéo garde son dialogue d'origine.
 */

export type AiStatus = { available: boolean; reason: string };

export async function aiStatus(): Promise<AiStatus> {
  return { available: false, reason: 'Réservé aux iPhone compatibles Apple Intelligence.' };
}

export async function rewriteScene(_scene: Scene): Promise<{ scene: Scene; replaced: number } | null> {
  return null;
}
