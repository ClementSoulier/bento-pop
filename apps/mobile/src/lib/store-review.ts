import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { create } from 'zustand';

/**
 * Noter l'app sur le store (chantier 64) : la fenêtre d'étoiles du système, à la première
 * série complétée, la boîte de sept jours ou une boîte de vignettes, la première des deux.
 *
 * Apple et Google gardent la main : sans texte à nous, et libres de ne rien montrer sans
 * le dire. Une fois par téléphone ; « Noter l'app », dans les réglages, marche toujours.
 */

const ASKED_KEY = 'bp_store_review_asked';

/**
 * Le module d'`expo-store-review`, ou `null` : un navigateur, ou une version installée avant
 * lui. Le paquet, importé, ferait planter celle-ci au lancement, cf. `audio-runtime.ts`.
 */
const native = requireOptionalNativeModule<{
  /** Faux sous TestFlight, où la fenêtre ne sert à rien. */
  isAvailableAsync: () => Promise<boolean>;
  requestReview: () => Promise<void>;
}>('ExpoStoreReview');

/** Une série vient d'être complétée : la fenêtre attend un moment calme, cf. `StoreReviewHost`. */
export const useStoreReview = create<{ due: boolean }>(() => ({ due: false }));

/** À la série complétée. Ne montre rien : l'écran fête encore sa récompense. Ne lève jamais. */
export async function offerStoreReview(): Promise<void> {
  if (!native) return;
  try {
    if (await AsyncStorage.getItem(ASKED_KEY)) return;
    if (await native.isAvailableAsync()) useStoreReview.setState({ due: true });
  } catch (err) {
    console.warn('[note] fenêtre indisponible', err);
  }
}

/** Le moment est venu : la fenêtre du système. Refusée, elle reviendra à la série suivante. Ne lève jamais. */
export async function requestStoreReview(): Promise<void> {
  if (!native || !useStoreReview.getState().due) return;
  useStoreReview.setState({ due: false });
  try {
    await native.requestReview();
    await AsyncStorage.setItem(ASKED_KEY, new Date().toISOString());
  } catch (err) {
    console.warn('[note] fenêtre refusée', err);
  }
}
