import { Linking, Platform } from 'react-native';

/**
 * Ouvre la fiche de l'app sur le store de la plateforme.
 *
 * Extrait de `AppBlocker.tsx` : les deux mécanismes de mise à jour, le
 * blocage dur et l'invitation douce, envoient au même endroit et ne doivent
 * pas diverger.
 */

const IOS_APP_ID = '6768764158';
const ANDROID_PACKAGE = 'com.bentopop.mobile';

export const APP_STORE_URL = `https://apps.apple.com/app/id${IOS_APP_ID}`;
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

export function openStore() {
  open('');
}

/** Pour noter l'app (chantier 64) : Apple ouvre l'avis à écrire, Google n'a que la fiche. */
export function openStoreReview() {
  open('?action=write-review');
}

function open(appStoreQuery: string) {
  if (Platform.OS === 'ios') {
    // Schéma natif iOS : ouvre directement l'App Store app sur la fiche.
    // Fallback HTTPS si pour une raison X le schéma n'est pas géré.
    const deepLink = `itms-apps://apps.apple.com/app/id${IOS_APP_ID}${appStoreQuery}`;
    Linking.openURL(deepLink).catch(() => {
      void Linking.openURL(`${APP_STORE_URL}${appStoreQuery}`).catch(() => {});
    });
    return;
  }
  const deepLink = `market://details?id=${ANDROID_PACKAGE}`;
  Linking.openURL(deepLink).catch(() => {
    void Linking.openURL(PLAY_STORE_URL).catch(() => {});
  });
}
