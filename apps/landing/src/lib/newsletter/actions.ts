'use server';

import { headers } from 'next/headers';
import { after } from 'next/server';
import { clientAddress } from '@/lib/bento/visits';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  confirmLinkCutoff,
  confirmUrl,
  confirmationMail,
  hashConfirmToken,
  newConfirmToken,
  parseConfirmToken,
  pendingPurgeCutoff,
  planConfirmationMail,
  resendCutoff,
} from './confirmation';
import { subscriptionMessage } from './discord';
import {
  CONFIRM_TOKEN_FIELD,
  isHoneypotFilled,
  parseEmail,
  parseSource,
  type NewsletterConfirmResult,
  type NewsletterResult,
} from './form';
import { createRateLimiter } from './rate-limit';
import {
  bestEffort,
  newsletterContactsFromEnv,
  newsletterMailerFromEnv,
  type NewsletterMailer,
} from './resend';
import { SUBSCRIBERS_TABLE as TABLE, notifyTeam, type AdminClient } from './team';

/**
 * Inscription à la newsletter, en double validation (docs/NEWSLETTER.md, D9).
 *
 *   1. Le formulaire crée une demande en attente (`confirmed_at` vide) et un
 *      mail part, avec un lien vers /newsletter/confirmer.
 *   2. Sur cette page, le bouton « Confirmer mon inscription » appelle
 *      `confirmNewsletter` : seul ce clic inscrit. Le contact est alors créé
 *      chez Resend, et l'équipe prévenue sur Discord.
 *
 * Écriture en service-role : la table n'a aucune policy pour les visiteurs.
 * L'inscription répond toujours pareil, que l'adresse soit nouvelle, en
 * attente ou déjà inscrite, et quoi qu'il advienne du mail : personne ne peut
 * s'en servir pour savoir qui est inscrit. Le mail part après la réponse
 * (`after`), qui ne dépend donc pas non plus de son envoi.
 *
 * Le message Discord part sur le webhook `NEWSLETTER_DISCORD_WEBHOOK_URL`,
 * variable **serveur** de l'app landing, au runtime. Absente, rien ne part.
 * Le mail et le contact passent par `RESEND_NEWSLETTER_API_KEY` (resend.ts).
 */

/** Cinq envois par adresse IP et par quart d'heure. */
const subscribeLimiter = createRateLimiter({ limit: 5, windowMs: 15 * 60_000 });

/**
 * Vingt mails de confirmation par heure, tous visiteurs confondus : ils
 * comptent dans les 100 mails du jour du compte Resend, qui servent aussi aux
 * codes de connexion de l'app et aux factures de la boutique.
 */
const confirmationMailLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 60_000 });
const ALL_VISITORS = 'tous';

/** Dix confirmations par adresse IP et par quart d'heure : le jeton ne se devine pas, ceci ménage la base. */
const confirmLimiter = createRateLimiter({ limit: 10, windowMs: 15 * 60_000 });

async function visitorKey(): Promise<string> {
  return clientAddress(await headers()) ?? 'inconnu';
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com').replace(/\/+$/, '');
}

/** Une fois la réponse partie : les demandes non confirmées depuis 7 jours sont effacées. */
function purgeExpiredRequests(supabase: AdminClient) {
  after(async () => {
    const { error } = await supabase
      .from(TABLE)
      .delete()
      .is('confirmed_at', null)
      .lt('consent_at', pendingPurgeCutoff());
    if (error)
      console.error(`[newsletter] demandes expirées non effacées : ${error.code} ${error.message}`);
  });
}

/** Une fois la réponse partie : le mail de confirmation. */
function sendConfirmationMail(mailer: NewsletterMailer, email: string, token: string) {
  after(() =>
    bestEffort('mail de confirmation non parti', () =>
      mailer.send(email, confirmationMail({ email, url: confirmUrl(siteUrl(), token) })),
    ),
  );
}

export async function subscribeNewsletter(formData: FormData): Promise<NewsletterResult> {
  if (isHoneypotFilled(formData)) return { status: 'success' };

  const email = parseEmail(formData.get('email'));
  if (!email) return { status: 'error', reason: 'invalid_email' };

  if (!subscribeLimiter.take(await visitorKey())) {
    return { status: 'error', reason: 'rate_limited' };
  }

  const supabase = createAdminClient();
  if (!supabase) return { status: 'error', reason: 'unavailable' };

  purgeExpiredRequests(supabase);

  // `email` est en citext : la comparaison ignore la casse.
  const { data: existing, error: readError } = await supabase
    .from(TABLE)
    .select('id, confirmed_at, confirm_sent_at')
    .eq('email', email)
    .maybeSingle();
  if (readError) {
    console.error(
      `[newsletter] inscription, lecture refusée par la base : ${readError.code} ${readError.message}`,
    );
    return { status: 'error', reason: 'unavailable' };
  }

  const now = Date.now();
  // Déjà inscrite, ou mail parti il y a moins d'une heure : rien de plus.
  if (planConfirmationMail(existing, now) !== 'send') return { status: 'success' };

  const mailer = newsletterMailerFromEnv();
  if (!mailer) {
    console.error(
      '[newsletter] mail de confirmation non branché (RESEND_NEWSLETTER_API_KEY absente) : demande ignorée.',
    );
    return { status: 'success' };
  }
  if (!confirmationMailLimiter.take(ALL_VISITORS, now)) {
    console.error(
      '[newsletter] plafond de 20 mails de confirmation par heure atteint : demande ignorée.',
    );
    return { status: 'success' };
  }

  const { token, hash } = newConfirmToken();
  const sentAt = new Date(now).toISOString();
  const request = {
    source: parseSource(formData.get('source')),
    consent_at: sentAt,
    confirm_token_hash: hash,
    confirm_sent_at: sentAt,
  };

  if (existing) {
    // Une demande en attente reçoit un nouveau lien, qui remplace l'ancien.
    // Écriture conditionnelle : deux envois simultanés ne font partir qu'un mail.
    const { data: renewed, error } = await supabase
      .from(TABLE)
      .update(request)
      .eq('id', existing.id)
      .is('confirmed_at', null)
      .or(`confirm_sent_at.is.null,confirm_sent_at.lte."${resendCutoff(now)}"`)
      .select('id');
    if (error) {
      console.error(
        `[newsletter] inscription, relance refusée par la base : ${error.code} ${error.message}`,
      );
      return { status: 'error', reason: 'unavailable' };
    }
    if (renewed.length === 0) return { status: 'success' };
  } else {
    const { error } = await supabase.from(TABLE).insert({ email, confirmed_at: null, ...request });
    // 23505 : la même adresse vient d'être enregistrée par un envoi simultané.
    if (error?.code === '23505') return { status: 'success' };
    if (error) {
      console.error(
        `[newsletter] inscription refusée par la base : ${error.code} ${error.message}`,
      );
      return { status: 'error', reason: 'unavailable' };
    }
  }

  sendConfirmationMail(mailer, email, token);
  return { status: 'success' };
}

/**
 * Le bouton de la page /newsletter/confirmer. Une seule écriture
 * conditionnelle : le jeton doit être connu, pas expiré, et la demande encore
 * en attente. Le jeton est effacé du même coup : un second clic ne refait
 * rien, et répond comme un lien déjà utilisé.
 */
export async function confirmNewsletter(
  _previous: NewsletterConfirmResult | null,
  formData: FormData,
): Promise<NewsletterConfirmResult> {
  const token = parseConfirmToken(formData.get(CONFIRM_TOKEN_FIELD));
  if (!token) return { status: 'invalid' };

  if (!confirmLimiter.take(await visitorKey())) {
    return { status: 'error', reason: 'rate_limited' };
  }

  const supabase = createAdminClient();
  if (!supabase) return { status: 'error', reason: 'unavailable' };

  const now = Date.now();
  const { data, error } = await supabase
    .from(TABLE)
    .update({ confirmed_at: new Date(now).toISOString(), confirm_token_hash: null })
    .eq('confirm_token_hash', hashConfirmToken(token))
    .is('confirmed_at', null)
    .gt('confirm_sent_at', confirmLinkCutoff(now))
    .select('email');
  if (error) {
    console.error(`[newsletter] confirmation refusée par la base : ${error.code} ${error.message}`);
    return { status: 'error', reason: 'unavailable' };
  }
  const confirmed = data[0];
  if (!confirmed) return { status: 'invalid' };

  notifyTeam(supabase, subscriptionMessage);
  const contacts = newsletterContactsFromEnv();
  if (contacts)
    after(() => bestEffort('contact Resend non créé', () => contacts.add(confirmed.email)));

  return { status: 'confirmed' };
}
