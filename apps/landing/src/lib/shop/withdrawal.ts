/**
 * La rétractation en ligne (docs/BOUTIQUE.md, D21 ; code de la consommation,
 * L221-21 et D221-5) : le formulaire, l'accusé de réception et le message à
 * l'équipe. Rien ici ne touche au réseau : testable seul.
 *
 * L'accusé reprend le contenu de la déclaration, avec la date et l'heure de
 * son envoi, comme le demande l'article D221-5.
 */
import { z } from 'zod';
import { SHOP_LEGAL, WITHDRAWAL_PATH } from '../../content/shop-legal';
import type { ShopMail } from './mail';

export type WithdrawalScope = 'all' | 'partial';

export type WithdrawalInput = {
  name: string;
  orderNumber: string;
  email: string;
  scope: WithdrawalScope;
  /** Les articles concernés, pour une rétractation partielle. */
  items: string | null;
};

export type WithdrawalField = keyof WithdrawalInput;

export type WithdrawalParse =
  | { ok: true; value: WithdrawalInput }
  | { ok: false; errors: Partial<Record<WithdrawalField, string>> };

export const WITHDRAWAL_MAX = { name: 120, orderNumber: 40, items: 500 } as const;

/**
 * Un lien n'a rien à faire dans un nom ou une liste d'articles : l'accusé les
 * reprend tels quels, dans un mail envoyé depuis le domaine de Bento Pop. Les
 * webmails rendent cliquable un simple nom de domaine (« exemple.fr/connexion »,
 * « bit.ly/x ») : il est refusé comme une adresse complète, et une adresse
 * mail aussi.
 */
const LINK = /(https?:|www\.|:\/\/|@|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}\b)/i;
const NO_LINK = 'Sans lien ni adresse, s’il te plaît.';

const schema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Indique ton nom et ton prénom.')
      .max(WITHDRAWAL_MAX.name, `${WITHDRAWAL_MAX.name} caractères au plus.`)
      .refine((v) => !LINK.test(v), NO_LINK),
    orderNumber: z
      .string()
      .trim()
      .min(1, 'Indique le numéro de ta commande.')
      .max(WITHDRAWAL_MAX.orderNumber, 'Ce numéro est trop long.'),
    email: z
      .string()
      .trim()
      .email('Cette adresse n’est pas valide.')
      .max(254, 'Cette adresse est trop longue.'),
    scope: z.enum(['all', 'partial'], { message: 'Choisis toute la commande ou une partie.' }),
    items: z
      .string()
      .trim()
      .max(WITHDRAWAL_MAX.items, `${WITHDRAWAL_MAX.items} caractères au plus.`),
  })
  .superRefine((v, ctx) => {
    if (v.scope !== 'partial') return;
    if (!v.items)
      ctx.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'Dis-nous quels articles tu renvoies.',
      });
    else if (LINK.test(v.items))
      ctx.addIssue({ code: 'custom', path: ['items'], message: NO_LINK });
  });

const text = (value: FormDataEntryValue | null | undefined) =>
  typeof value === 'string' ? value : '';

export function parseWithdrawal(form: Pick<FormData, 'get'>): WithdrawalParse {
  const parsed = schema.safeParse({
    name: text(form.get('name')),
    orderNumber: text(form.get('orderNumber')),
    email: text(form.get('email')),
    scope: text(form.get('scope')),
    items: text(form.get('items')),
  });
  if (!parsed.success) {
    const errors: Partial<Record<WithdrawalField, string>> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as WithdrawalField | undefined;
      if (field && !errors[field]) errors[field] = issue.message;
    }
    return { ok: false, errors };
  }
  const v = parsed.data;
  return {
    ok: true,
    value: {
      name: v.name.replace(/\s+/g, ' '),
      orderNumber: v.orderNumber,
      email: v.email,
      scope: v.scope,
      items: v.scope === 'partial' ? v.items : null,
    },
  };
}

const SUBMITTED_AT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Europe/Paris',
});

/** « 30 novembre 2026 à 16:42:07 », à l'heure de Paris. */
export function formatSubmittedAt(iso: string): string {
  return SUBMITTED_AT.format(new Date(iso));
}

/** Ce que l'acheteur a envoyé, tel que l'accusé et la page le reprennent. */
export type WithdrawalReceipt = WithdrawalInput & {
  /** Le numéro remis en forme par la base (« BP-0042 »). */
  orderNumber: string;
  submittedAt: string;
  /** La commande a été retrouvée par son numéro et son adresse. */
  matched: boolean;
};

/**
 * Ce que la page affiche après l'envoi : tout le reçu, sauf le rapprochement
 * avec une commande, qui reste à l'équipe (BO) et au mail envoyé à l'adresse
 * saisie. La page ne doit pas dire si une adresse a commandé.
 */
export type WithdrawalPageReceipt = Omit<WithdrawalReceipt, 'matched'>;

export function scopeLabel(receipt: Pick<WithdrawalReceipt, 'scope' | 'items'>): string {
  return receipt.scope === 'all'
    ? 'toute la commande'
    : `une partie de la commande : ${receipt.items ?? ''}`;
}

/** Les lignes de la déclaration, dans l'accusé comme sur la page. */
export function declarationLines(receipt: WithdrawalPageReceipt): Array<[string, string]> {
  return [
    ['Nom et prénom', receipt.name],
    ['Commande', receipt.orderNumber],
    ['Adresse email', receipt.email],
    ['Rétractation', scopeLabel(receipt)],
    ['Envoyée le', `${formatSubmittedAt(receipt.submittedAt)} (heure de Paris)`],
  ];
}

const escape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function greeting(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first ? `Bonjour ${first},` : 'Bonjour,';
}

/** La suite, selon que la commande a été retrouvée ou non. */
function nextSteps(receipt: WithdrawalReceipt): string[] {
  if (!receipt.matched) {
    return [
      `Nous ne retrouvons pas encore la commande ${receipt.orderNumber} avec l’adresse ${receipt.email} : l’équipe vérifie et te répond très vite. Ta rétractation compte bien à la date ci-dessus.`,
    ];
  }
  return [
    'Si ta commande n’est pas encore partie, nous l’arrêtons : tu n’as rien à renvoyer.',
    `Si tu l’as déjà reçue, renvoie le ou les articles dans les 14 jours, à tes frais, avec ton numéro de commande, à : ${SHOP_LEGAL.returnAddress.join(', ')}.`,
    'Nous te remboursons dans les 14 jours, sur le moyen de paiement utilisé : les articles, et le port payé à la commande. Le remboursement peut attendre que l’article nous revienne, ou que tu nous envoies la preuve de son envoi.',
  ];
}

export function withdrawalAckMail(receipt: WithdrawalReceipt, siteUrl: string): ShopMail {
  const subject = `Ta rétractation est bien reçue (${receipt.orderNumber})`;
  const lines = declarationLines(receipt);
  const steps = nextSteps(receipt);
  const cgv = `${siteUrl.replace(/\/+$/, '')}/cgv`;

  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#fbbf24;font-family:Helvetica,Arial,sans-serif;color:#0a0a0a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fbf3de;border:4px solid #0a0a0a;border-radius:22px">
<tr><td style="padding:24px 28px 8px;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Bento Pop · La boutique</td></tr>
<tr><td style="padding:0 28px 24px;font-size:16px;line-height:1.55">
<h1 style="margin:8px 0 16px;font-size:24px;line-height:1.2">Ta rétractation est bien reçue</h1>
<p style="margin:0 0 14px">${escape(greeting(receipt.name))}</p>
<p style="margin:0 0 14px">Voici l’accusé de réception de ta rétractation, avec ce que tu nous as transmis :</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;font-size:15px">
${lines
  .map(
    ([label, value]) =>
      `<tr><td style="padding:2px 14px 2px 0;vertical-align:top;font-weight:bold;white-space:nowrap">${escape(label)}</td><td style="padding:2px 0">${escape(value)}</td></tr>`,
  )
  .join('\n')}
</table>
${steps.map((s) => `<p style="margin:0 0 12px">${escape(s)}</p>`).join('\n')}
<p style="margin:18px 0 0;font-size:14px;color:#444">Une question ? Réponds simplement à ce mail.<br>La team Bento Pop · <a href="${escape(cgv)}" style="color:#e63946">conditions générales de vente</a></p>
</td></tr></table></body></html>`;

  const textBody = [
    greeting(receipt.name),
    '',
    'Voici l’accusé de réception de ta rétractation, avec ce que tu nous as transmis :',
    '',
    ...lines.map(([label, value]) => `${label} : ${value}`),
    '',
    ...steps.flatMap((s) => [s, '']),
    'Une question ? Réponds simplement à ce mail.',
    'La team Bento Pop',
    `Conditions générales de vente : ${cgv}`,
  ].join('\n');

  return { subject, html, text: textBody };
}

/** Le message Discord de l'équipe : jamais de nom ni d'adresse (D17). */
export function withdrawalDiscordMessage(
  receipt: Pick<WithdrawalReceipt, 'orderNumber' | 'matched' | 'scope'>,
): string {
  if (!receipt.matched) {
    return '↩️ Rétractation reçue pour une commande introuvable : à rapprocher au BO.';
  }
  return `↩️ Rétractation reçue : ${receipt.orderNumber}, ${
    receipt.scope === 'all' ? 'toute la commande' : 'une partie de la commande'
  }. À traiter au BO.`;
}

export { WITHDRAWAL_PATH };
