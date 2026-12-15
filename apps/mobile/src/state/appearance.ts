import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import type { Scheme } from '@/design';
import {
  appScheme,
  isDarkAvailable,
  parseAppearance,
  type AppearanceChoice,
} from '@/lib/appearance';
import { tellPhone } from '@/lib/appearance-host';
import { ON_WEB } from '@/lib/on-web';

/**
 * L'apparence choisie dans les Réglages, chantier 55 : gardée sur l'appareil,
 * jamais envoyée, et laissée en place par une déconnexion (D5).
 */

const STORAGE_KEY = 'bp_appearance';

/** Le thème sombre existe ici : la 2.5 et après, un navigateur, une app de développement. */
export const DARK_AVAILABLE = isDarkAvailable({
  nativeVersion: Application.nativeApplicationVersion,
  anyVersion: ON_WEB || __DEV__,
});

type AppearanceState = {
  choice: AppearanceChoice;
  /** Le choix est lu : la racine l'attend, pour ne rien peindre en clair puis en sombre. */
  hydrated: boolean;
  load: () => Promise<void>;
  choose: (choice: AppearanceChoice) => void;
  /** Le garde-fou du lancement : on entre sans le choix, comme le téléphone. */
  stopWaiting: () => void;
};

export const useAppearance = create<AppearanceState>((set, get) => ({
  choice: 'system',
  hydrated: !DARK_AVAILABLE,
  load: async () => {
    if (get().hydrated) return;
    let choice: AppearanceChoice = 'system';
    try {
      choice = parseAppearance(await AsyncStorage.getItem(STORAGE_KEY));
    } catch (e) {
      console.warn('[apparence] lecture', e);
    }
    // Le garde-fou est passé avant : le choix lu ne change plus l'écran ouvert.
    if (get().hydrated) return;
    if (choice !== 'system') tellPhone(choice);
    set({ choice, hydrated: true });
  },
  choose: (choice) => {
    tellPhone(choice);
    set({ choice, hydrated: true });
    AsyncStorage.setItem(STORAGE_KEY, choice).catch((e: unknown) => {
      console.warn('[apparence] écriture', e);
    });
  },
  stopWaiting: () => set({ hydrated: true }),
}));

/** Le thème de l'app, qui suit le téléphone sans la relancer. */
export function useAppScheme(): Scheme {
  const choice = useAppearance((s) => s.choice);
  const system = useColorScheme();
  return appScheme({ choice, system, available: DARK_AVAILABLE });
}
