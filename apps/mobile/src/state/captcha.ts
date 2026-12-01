import Constants from 'expo-constants';
import { createCaptchaBroker } from '@/lib/captcha';

/**
 * Le captcha de l'app, cf. `lib/captcha.ts` : une seule file de demandes,
 * que `components/captcha/Captcha.tsx` sert.
 *
 * La clé de site est publique : elle vit dans le code de toute page qui
 * pose Turnstile. Sa clé secrète, elle, n'est que chez Supabase.
 */
function readSiteKey(): string | null {
  const value =
    Constants.expoConfig?.extra?.TURNSTILE_SITE_KEY ?? process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export const captcha = createCaptchaBroker(readSiteKey());

/**
 * Au lancement, sans feuille : 6 secondes pour charger Turnstile et rendre un
 * jeton, avant les 8 de la connexion anonyme, sous les 12 du garde-fou de
 * l'écran de démarrage (`app/_layout.tsx`).
 */
export const CAPTCHA_BOOT_MS = 6000;

/** Depuis un écran, avant que la feuille ne s'ouvre, s'il le faut. */
export const CAPTCHA_SCREEN_MS = 20_000;

/** Un jeton neuf, la feuille permise : pour un geste fait à l'écran. */
export function screenCaptchaToken(): Promise<string | undefined> {
  return captcha.token({ interactive: true, timeoutMs: CAPTCHA_SCREEN_MS });
}

/** Un jeton neuf, sans feuille : pour le lancement. */
export function bootCaptchaToken(): Promise<string | undefined> {
  return captcha.token({ interactive: false, timeoutMs: CAPTCHA_BOOT_MS });
}
