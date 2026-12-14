/**
 * Droits Gratuit / Premium.
 *
 * Toutes les limites de l'offre gratuite sont ici. L'achat (StoreKit via une bibliothèque
 * open source, vérification sur l'appareil) n'est pas encore branché : `isPremium` reste faux
 * et l'interface le dit clairement, sans faux bouton d'achat.
 */

export type Plan = 'free' | 'premium';

export const FREE_LIMITS = {
  activePrograms: 3,
} as const;

export type Entitlements = {
  plan: Plan;
  canCreateProgram: (activeCount: number) => boolean;
  detailedStats: boolean;
};

export function entitlementsFor(plan: Plan): Entitlements {
  const premium = plan === 'premium';
  return {
    plan,
    canCreateProgram: (activeCount) => premium || activeCount < FREE_LIMITS.activePrograms,
    detailedStats: premium,
  };
}

/** Ce que l'offre gratuite contient déjà : tout fonctionne sur l'appareil, sans service payant. */
export const FREE_FEATURES =
  'Programmes, import de cours (PDF, Word, PowerPoint, texte), fiches, flashcards, quiz, examens blancs, exercices corrigés, vidéos animées et répétition espacée, sans publicité ni compte.';

export const PREMIUM_FEATURES: { title: string; detail: string }[] = [
  { title: 'Programmes illimités', detail: `L’offre gratuite en garde ${FREE_LIMITS.activePrograms} actifs en même temps, imports compris.` },
  { title: 'Statistiques détaillées', detail: 'Évolution de la maîtrise par notion, prévisions de charge, historique complet.' },
  { title: 'Personnalisation avancée', detail: 'Réglage fin des intervalles de révision et des séances.' },
];
