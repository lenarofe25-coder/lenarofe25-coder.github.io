import { mapillaryProvider } from './mapillary';
import type { StreetProvider } from './types';

declare global {
  interface Window {
    /** Fournisseur de remplacement injecté par les tests (tests/fake-provider.js). */
    __repereProvider?: StreetProvider;
  }
}

export function getProvider(): StreetProvider {
  return window.__repereProvider ?? mapillaryProvider;
}
