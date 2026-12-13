import { router } from 'expo-router';

/** Retour arrière, ou retour à l'accueil si l'écran a été ouvert sans historique (lien, rechargement web). */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}
