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

export const PREMIUM_FEATURES: { title: string; detail: string }[] = [
  { title: 'Programmes illimités', detail: `L’offre gratuite en garde ${FREE_LIMITS.activePrograms} actifs en même temps.` },
  { title: 'Statistiques détaillées', detail: 'Évolution de la maîtrise par notion, prévisions de charge, historique complet.' },
  { title: 'Personnalisation avancée', detail: 'Réglage fin des intervalles de révision et des séances.' },
  { title: 'Imports étendus', detail: 'Plus de cours importés et de documents par programme.' },
  { title: 'Vidéos pédagogiques', detail: 'Scènes animées avec personnages, dialogues et voix de l’appareil.' },
];
