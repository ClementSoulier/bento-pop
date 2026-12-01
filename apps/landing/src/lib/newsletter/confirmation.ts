import { createHash, randomBytes } from 'node:crypto';

/**
 * La double validation de l'inscription (docs/NEWSLETTER.md, D9) : le jeton du
 * lien, ses délais, la décision d'envoyer le mail et son contenu. Fonctions
 * pures, testables seules ; les actions serveur s'en servent.
 */

/** 32 octets aléatoires, soit 43 caractères en base64url. */
export const CONFIRM_TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const HOUR_MS = 60 * 60 * 1000;

/** Un lien de confirmation vaut 7 jours ; une demande non confirmée est effacée au même terme. */
export const CONFIRM_VALIDITY_MS = 7 * 24 * HOUR_MS;

/** Pas de nouveau mail à une même adresse moins d'une heure après le précédent. */
export const CONFIRM_RESEND_COOLDOWN_MS = HOUR_MS;

/** La page du lien : elle affiche un bouton, et seul ce bouton confirme. */
export const CONFIRM_PATH = '/newsletter/confirmer';

export type ConfirmToken = {
  /** Ce qui part dans le lien du mail, jamais en base. */
  token: string;
  /** Ce qui est gardé en base (`confirm_token_hash`). */
  hash: string;
};

/** Le SHA-256 du jeton, en hexadécimal : la seule trace du jeton en base. */
export function hashConfirmToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function newConfirmToken(bytes: Buffer = randomBytes(CONFIRM_TOKEN_BYTES)): ConfirmToken {
  const token = bytes.toString('base64url');
  return { token, hash: hashConfirmToken(token) };
}

/** Le jeton lu dans le lien ou le formulaire ; `null` s'il n'a pas la forme attendue. */
export function parseConfirmToken(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const token = value.trim();
  return TOKEN_PATTERN.test(token) ? token : null;
}

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : Number.NaN);

/** Le lien envoyé à `sentAt` vaut-il encore ? Sans date d'envoi, non. */
export function isConfirmLinkValid(sentAt: string | null | undefined, now = Date.now()): boolean {
  const sent = time(sentAt);
  return Number.isFinite(sent) && now - sent < CONFIRM_VALIDITY_MS;
}

/** En deçà de cette date, un lien a expiré (filtre de la confirmation en base). */
export function confirmLinkCutoff(now = Date.now()): string {
  return new Date(now - CONFIRM_VALIDITY_MS).toISOString();
}

/** En deçà de cette date, une demande en attente est effacée. */
export const pendingPurgeCutoff = confirmLinkCutoff;

/** En deçà de cette date, un nouveau mail peut partir à la même adresse. */
export function resendCutoff(now = Date.now()): string {
  return new Date(now - CONFIRM_RESEND_COOLDOWN_MS).toISOString();
}

export type ExistingSubscription = {
  confirmed_at: string | null;
  confirm_sent_at: string | null;
};

export type ConfirmationMailPlan =
  /** Adresse nouvelle, ou en attente depuis plus d'une heure : un mail part. */
  | 'send'
  /** Déjà inscrite : rien ne part. */
  | 'already_confirmed'
  /** En attente, mail parti il y a moins d'une heure : rien ne part. */
  | 'recently_sent';

/**
 * Envoyer ou non le mail de confirmation. Dans les trois cas, le visiteur lit
 * la même réponse : personne ne peut s'en servir pour savoir qui est inscrit.
 */
export function planConfirmationMail(
  existing: ExistingSubscription | null,
  now = Date.now(),
): ConfirmationMailPlan {
  if (!existing) return 'send';
  if (existing.confirmed_at) return 'already_confirmed';
  const sent = time(existing.confirm_sent_at);
  if (Number.isFinite(sent) && now - sent < CONFIRM_RESEND_COOLDOWN_MS) return 'recently_sent';
  return 'send';
}

export function confirmUrl(siteUrl: string, token: string): string {
  return `${siteUrl.replace(/\/+$/, '')}${CONFIRM_PATH}?t=${encodeURIComponent(token)}`;
}

export type ConfirmationMail = { subject: string; html: string; text: string };

const escape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const NBSP = '\u00a0';
const BUTTON_LABEL = 'Confirmer mon inscription';

/**
 * Le mail de confirmation, dans le style des mails de la boutique : fond
 * jaune, encadré crème, contours noirs. En HTML échappé et en texte brut.
 */
export function confirmationMail({ email, url }: { email: string; url: string }): ConfirmationMail {
  const subject = 'Confirme ton inscription à la newsletter de Bento Pop';
  const days = CONFIRM_VALIDITY_MS / (24 * HOUR_MS);
  const intro = `Tu as demandé à recevoir la newsletter de Bento Pop à l’adresse ${email}.`;
  const howHtml =
    'Pour confirmer, appuie sur le bouton ci-dessous, puis valide sur la page qui s’ouvre.';
  const howText = 'Pour confirmer, ouvre ce lien, puis valide sur la page qui s’ouvre :';
  const validity = `Le lien vaut ${days}${NBSP}jours.`;
  const ignore = `Tu n’as rien demandé ? Ignore simplement ce mail : sans confirmation, l’adresse est effacée d’ici ${days}${NBSP}jours et ne reçoit rien.`;

  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#fbbf24;font-family:Helvetica,Arial,sans-serif;color:#0a0a0a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fbf3de;border:4px solid #0a0a0a;border-radius:22px">
<tr><td style="padding:24px 28px 8px;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Bento Pop · La newsletter</td></tr>
<tr><td style="padding:0 28px 8px;font-size:16px;line-height:1.55">
<p style="margin:8px 0 12px">Bonjour,</p>
<p style="margin:0 0 12px">${escape(intro)}</p>
<p style="margin:0 0 20px">${escape(howHtml)}</p>
<p style="margin:0 0 20px;text-align:center"><a href="${escape(url)}" style="display:inline-block;padding:14px 26px;background:#e63946;color:#fbf3de;border:3px solid #0a0a0a;border-radius:999px;font-weight:bold;text-decoration:none;text-transform:uppercase;letter-spacing:1px">${escape(BUTTON_LABEL)}</a></p>
<p style="margin:0 0 12px;font-size:14px">${escape(validity)} Si le bouton ne marche pas, copie cette adresse dans ton navigateur&nbsp;:<br><a href="${escape(url)}" style="color:#0a0a0a;word-break:break-all">${escape(url)}</a></p>
<p style="margin:0 0 12px;font-size:14px">${escape(ignore)}</p>
</td></tr>
<tr><td style="padding:0 28px 24px"><p style="margin:8px 0 0;font-size:14px;color:#444">Une question ? Réponds simplement à ce mail.<br>La team Bento Pop</p></td></tr>
</table></body></html>`;

  const text = [
    'Bonjour,',
    '',
    intro,
    howText,
    '',
    url,
    '',
    validity,
    ignore,
    '',
    'Une question ? Réponds simplement à ce mail.',
    'La team Bento Pop',
  ].join('\n');

  return { subject, html, text };
}
