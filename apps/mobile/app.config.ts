import type { ExpoConfig } from 'expo/config';
import baseConfig from './app.json';

/**
 * Injection des variables d'env dans `extra` (consommées par
 * `src/supabase/client.ts` via `Constants.expoConfig.extra`).
 *
 * Au dev : depuis `.env` local (chargé par Expo).
 * Au build EAS : depuis l'env « production » sur EAS (cf. eas env:list).
 *
 * NB : on garde le double-import explicite (app.json → app.config.ts)
 * même si `expo doctor` signale un warning « app.config.ts is not using
 * the values from app.json » — la version « ConfigContext » plus propre
 * a coïncidé avec un crash au lancement en production. À ré-essayer plus
 * tard avec une investigation dédiée.
 */
const config = baseConfig as { expo: ExpoConfig };

/**
 * La clé de site de Turnstile, publique (cf. `src/lib/captcha.ts`). Une build
 * de production sans elle n'enverrait aucun jeton, et ne pourrait plus créer
 * de compte une fois le captcha exigé par Supabase : elle s'arrête ici.
 * `EAS_BUILD_PROFILE` n'existe que sous `eas build`.
 */
const TURNSTILE_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;
if (process.env.EAS_BUILD_PROFILE === 'production' && !TURNSTILE_SITE_KEY) {
  throw new Error(
    'EXPO_PUBLIC_TURNSTILE_SITE_KEY manque dans l’environnement « production » d’EAS (docs/DEPLOIEMENT-MOBILE.md, §2.3).',
  );
}

export default (): ExpoConfig => ({
  ...config.expo,
  extra: {
    ...config.expo.extra,
    SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    // Facultative : `bento-pop.com` par défaut, cf. `src/lib/landing-url.ts`.
    LANDING_URL: process.env.EXPO_PUBLIC_LANDING_URL,
    // Facultative hors production : sans elle, aucun jeton de captcha.
    TURNSTILE_SITE_KEY,
  },
});
