import { TurboModuleRegistry } from 'react-native';

import { applyRewrite, REWRITE_SCHEMA, REWRITE_SYSTEM, rewritePrompt } from '@/domain/video/rewrite';
import type { Scene } from '@/domain/video/script';
import type { AiStatus } from './appleIntelligence';

export type { AiStatus } from './appleIntelligence';

/**
 * Modèle de langage d'Apple (Foundation Models), exécuté sur l'iPhone : gratuit, sans serveur,
 * sans compte. Il demande un iPhone compatible Apple Intelligence (iOS 26 ou plus) et une app
 * compilée (« development build ») : dans Expo Go, le module natif est absent et tout se replie
 * proprement sur le dialogue d'origine.
 */

type NativeLLM = {
  getModelInfo(locale?: string, model?: string): Promise<{ availability: string; supportsLocale: boolean }>;
  generateText(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    options: { temperature?: number; maxTokens?: number; schema?: object },
  ): Promise<{ content: { type: string; text?: string }[] }>;
};

function native(): NativeLLM | null {
  try {
    // Vérification non bloquante d'abord : l'import du paquet échouerait sans module natif.
    if (!TurboModuleRegistry.get('NativeAppleLLM')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-ai/apple').AppleFoundationModels as NativeLLM;
  } catch {
    return null;
  }
}

const REASONS: Record<string, string> = {
  deviceNotEligible: 'Cet iPhone n’est pas compatible avec Apple Intelligence.',
  appleIntelligenceNotEnabled: 'Activez Apple Intelligence dans les Réglages pour en profiter.',
  modelNotReady: 'Le modèle d’Apple se télécharge encore sur cet iPhone.',
  systemNotReady: 'Apple Intelligence n’est pas encore prêt sur cet iPhone.',
};

export async function aiStatus(): Promise<AiStatus> {
  const llm = native();
  if (!llm) return { available: false, reason: 'Disponible dans l’app installée depuis l’App Store, pas dans Expo Go.' };
  try {
    const info = await llm.getModelInfo('fr-FR');
    if (info.availability !== 'available') return { available: false, reason: REASONS[info.availability] ?? 'Apple Intelligence est indisponible.' };
    if (!info.supportsLocale) return { available: false, reason: 'Le modèle d’Apple ne prend pas en charge le français sur cet iPhone.' };
    return { available: true, reason: 'Dialogue réécrit sur votre iPhone par Apple Intelligence.' };
  } catch {
    return { available: false, reason: 'Apple Intelligence est indisponible.' };
  }
}

export async function rewriteScene(scene: Scene): Promise<{ scene: Scene; replaced: number } | null> {
  const llm = native();
  if (!llm) return null;
  try {
    const res = await llm.generateText(
      [
        { role: 'system', content: REWRITE_SYSTEM },
        { role: 'user', content: rewritePrompt(scene) },
      ],
      { temperature: 0.6, schema: REWRITE_SCHEMA },
    );
    const text = res.content.find((c) => c.type === 'text')?.text ?? '';
    const parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as { lines?: { i: number; text: string }[] };
    if (!Array.isArray(parsed.lines)) return null;
    return applyRewrite(scene, parsed.lines);
  } catch {
    return null;
  }
}
