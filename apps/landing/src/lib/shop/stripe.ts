import Stripe from 'stripe';

/**
 * Le client Stripe de la landing (docs/BOUTIQUE.md, D4), côté serveur
 * seulement, version d'API épinglée : celle du SDK installé (`stripe` 23.2.0).
 *
 * Variables **runtime** de l'app landing sur Coolify, jamais `NEXT_PUBLIC_`
 * (D20) : `STRIPE_SECRET_KEY` (clé secrète ou restreinte) et
 * `STRIPE_WEBHOOK_SECRET` (le secret du point d'accès `/api/boutique/stripe`).
 * Sans clé, « Payer » reste inactif et la route de paiement répond 503.
 */
export const STRIPE_API_VERSION = '2026-11-18.endive' as const;

type Env = Partial<Record<string, string | undefined>>;

export function stripeFromEnv(env: Env = process.env): Stripe | null {
  const key = env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key, {
    apiVersion: STRIPE_API_VERSION,
    maxNetworkRetries: 2,
    timeout: 20_000,
    appInfo: { name: 'bento-pop-boutique' },
  });
}

export function webhookSecretFromEnv(env: Env = process.env): string | null {
  return env.STRIPE_WEBHOOK_SECRET?.trim() || null;
}
