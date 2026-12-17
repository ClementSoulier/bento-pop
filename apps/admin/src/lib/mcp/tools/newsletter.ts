import 'server-only';
import * as z from 'zod4';
import { deleteSubscriber } from '@/app/(protected)/newsletter/actions';
import { loadNewsletter } from '@/app/(protected)/newsletter/load';
import {
  cancelIssue,
  deleteIssue,
  prepareSend,
  retrySend,
  saveIssue,
  sendIssue,
  sendTestIssue,
} from '@/app/(protected)/newsletter/numeros/actions';
import { countConfirmed, loadIssue, loadIssues } from '@/app/(protected)/newsletter/numeros/load';
import {
  HTML_MAX_BYTES,
  ISSUE_STATUS_LABELS,
  PREHEADER_MAX,
  SUBJECT_MAX,
  TEXT_MAX_BYTES,
  UNSUBSCRIBE_MARKER,
  byteLength,
  checkIssue,
  checkSchedule,
  type IssueContent,
} from '@/lib/newsletter/issue';
import type { IssueRow, IssueSummary } from '@/lib/newsletter/issues';
import { newsletterResendFromEnv } from '@/lib/newsletter/resend';
import { FREE_PLAN_CONTACTS, filterSubscribers, sourceLabel } from '@/lib/newsletter/subscribers';
import { createServerClient } from '@/lib/supabase/server';
import { count, fields, fromParis, list, patch, quoted, when } from '../format';
import { ToolError, defineTool, must, type Preview, type ToolDef } from '../tool';
import type { Deletion } from './deletions';
import { id, limit, needOne, parisTime } from './input';

/** La newsletter du site : les numéros, leur envoi par Resend, et les inscrits. */

/** Au-delà, un HTML ne se relit plus dans une conversation : il se retouche par `remplacer`. */
const HTML_SHOWN = 120_000;

async function issueOf(issueId: string): Promise<IssueRow> {
  const issue = await loadIssue(await createServerClient(), issueId);
  if (!issue) throw new ToolError(`Numéro introuvable : ${issueId}`);
  return issue;
}

const nameOf = (issue: Pick<IssueRow, 'subject'>) =>
  issue.subject.trim() ? quoted(issue.subject) : 'numéro sans objet';

const atOf = (i: IssueSummary) =>
  i.status === 'sent'
    ? `le ${when(i.sent_at ?? i.updated_at)}`
    : i.status === 'scheduled'
      ? `pour le ${when(i.scheduled_at)}`
      : `modifié le ${when(i.updated_at)}`;

const checksOf = (content: IssueContent) =>
  list(
    checkIssue(content),
    (c) => `${c.level === 'error' ? 'Bloquant' : 'À vérifier'} : ${c.message}`,
    { empty: 'Contrôles : rien à signaler.' },
  );

const newsletter = defineTool({
  name: 'newsletter',
  title: 'Voir la newsletter',
  description:
    'Les numéros de la newsletter, leur statut et leurs résultats, et les compteurs d’inscrits. Avec inscrits ou recherche : les adresses.',
  level: 'read',
  input: z.strictObject({
    inscrits: z
      .boolean()
      .default(false)
      .describe('Rendre la liste des inscrits, du plus récent au plus ancien'),
    recherche: z.string().max(254).optional().describe('Une adresse, ou un bout d’adresse'),
    limite: limit(50, 1000),
  }),
  async run({ inscrits, recherche, limite }) {
    const supabase = await createServerClient();
    const [subscribers, { issues, error }] = await Promise.all([
      loadNewsletter(supabase),
      loadIssues(supabase),
    ]);
    if (subscribers.error)
      throw new ToolError(`La liste n’a pas pu être lue en entier : ${subscribers.error}`);
    if (error) throw new ToolError(`Les numéros n’ont pas pu être lus : ${error}`);
    const { rows, pending, lastMonth } = subscribers;
    if (inscrits || recherche) {
      const found = filterSubscribers(rows, recherche ?? '');
      return `${count(found.length, 'inscrit')}\n${list(
        found,
        (r) =>
          `${r.email} | depuis le ${when(r.confirmed_at)} | ${sourceLabel(r.source)} | ${r.id}`,
        { max: limite, empty: 'Aucune adresse.' },
      )}`;
    }
    return [
      fields([
        ['Inscrits', `${rows.length} (plan gratuit de Resend : ${FREE_PLAN_CONTACTS})`],
        ['Inscrits depuis trente jours', lastMonth],
        ['En attente de confirmation', pending],
        [
          'Envoi',
          newsletterResendFromEnv()
            ? null
            : 'pas branché sur ce serveur, les brouillons s’écrivent quand même',
        ],
      ]),
      '',
      count(issues.length, 'numéro'),
      list(
        issues,
        (i) =>
          [
            nameOf(i),
            `${ISSUE_STATUS_LABELS[i.status]}, ${atOf(i)}`,
            i.status === 'draft'
              ? null
              : `${count(i.recipients ?? 0, 'destinataire')}, ${count(i.delivered, 'parti')}, ${count(i.bounces, 'rebond')}, ${count(i.complaints, 'plainte')}`,
            i.status !== 'sent' && i.last_error ? `erreur : ${i.last_error}` : null,
            i.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { max: limite, empty: 'Aucun numéro.' },
      ),
    ].join('\n');
  },
});

/** L'état de l'envoi chez Resend, sans rien écrire : l'écran, lui, aligne la base. */
async function resendStatus(issue: IssueRow): Promise<string | null> {
  if (!issue.resend_broadcast_id || (issue.status !== 'sending' && issue.status !== 'scheduled'))
    return null;
  const nr = newsletterResendFromEnv();
  if (!nr) return null;
  try {
    const { status, sent_at } = await nr.resend.getBroadcast(issue.resend_broadcast_id);
    if (status === 'sent') return `parti le ${when(sent_at)}`;
    return (
      {
        draft: 'pas encore confié',
        scheduled: 'programmé',
        queued: 'en file d’envoi',
        canceled: 'annulé',
      }[status] ?? status
    );
  } catch {
    return 'ne répond pas';
  }
}

const numero = defineTool({
  name: 'numero',
  title: 'Voir un numéro de la newsletter',
  description:
    'Un numéro de la newsletter : objet, aperçu, version texte, contrôles, résultats de l’envoi.',
  level: 'read',
  input: z.strictObject({
    id: id('du numéro'),
    html: z.boolean().default(false).describe('Rendre aussi le contenu HTML, souvent très long'),
  }),
  async run({ id: issueId, html }) {
    const issue = await issueOf(issueId);
    const [subscribers, atResend] = await Promise.all([
      countConfirmed(await createServerClient()),
      resendStatus(issue),
    ]);
    const sent = issue.status !== 'draft';
    return [
      fields([
        ['Objet', nameOf(issue)],
        ['Texte d’aperçu', issue.preheader && quoted(issue.preheader)],
        ['Statut', ISSUE_STATUS_LABELS[issue.status]],
        ['Chez Resend', atResend],
        ['Programmé pour', issue.scheduled_at && when(issue.scheduled_at)],
        ['Envoyé', issue.sent_at && when(issue.sent_at)],
        ['Destinataires', sent ? issue.recipients : `${count(subscribers, 'inscrit')} aujourd’hui`],
        ['Partis', sent ? issue.delivered : null],
        ['Rebonds', sent ? issue.bounces : null],
        ['Plaintes', sent ? issue.complaints : null],
        ['Erreur', issue.status === 'sent' ? null : issue.last_error],
        ['Modifié', when(issue.updated_at)],
        ['HTML', `${Math.ceil(byteLength(issue.html) / 1000)} Ko`],
        ['Identifiant', issue.id],
      ]),
      '',
      checksOf(issue),
      '',
      'Version texte',
      issue.text.trim() || '(vide)',
      ...(html
        ? [
            '',
            issue.html.length > HTML_SHOWN
              ? `Contenu HTML, COUPÉ à ${HTML_SHOWN} signes : ne le réenregistre pas, retouche-le avec remplacer`
              : 'Contenu HTML',
            issue.html.slice(0, HTML_SHOWN),
          ]
        : []),
    ].join('\n');
  },
});

const enregistrerNumero = defineTool({
  name: 'enregistrer_numero',
  title: 'Écrire un numéro de la newsletter',
  description: `Crée un brouillon de newsletter (sans id) ou change les champs donnés d’un brouillon. Rien ne part. Le HTML est envoyé tel quel et doit contenir ${UNSUBSCRIBE_MARKER}, la version texte aussi.`,
  level: 'write',
  input: z.strictObject({
    id: id('du numéro à modifier').optional(),
    objet: z.string().trim().max(SUBJECT_MAX).optional(),
    apercu: z
      .string()
      .trim()
      .max(PREHEADER_MAX)
      .optional()
      .describe('La ligne lue après l’objet dans la boîte de réception'),
    html: z
      .string()
      .max(HTML_MAX_BYTES)
      .optional()
      .describe('Le mail complet, styles dans les balises'),
    texte: z.string().max(TEXT_MAX_BYTES).optional().describe('Le même numéro en texte seul'),
    remplacer: z
      .array(z.strictObject({ cherche: z.string().min(1).max(2000), par: z.string().max(5000) }))
      .min(1)
      .max(50)
      .optional()
      .describe(
        'Retouches dans le HTML et la version texte, sans tout redonner : chaque passage exact est remplacé partout',
      ),
  }),
  covers: ['newsletter/numeros/actions.ts#saveIssue'],
  async run({ id: issueId, objet, apercu, html, texte, remplacer }) {
    needOne({ objet, apercu, html, texte, remplacer });
    const current: IssueContent = issueId
      ? await issueOf(issueId)
      : { subject: '', preheader: '', html: '', text: '' };
    if (!issueId && !objet) throw new ToolError('Un nouveau numéro demande un objet.');
    const {
      subject,
      preheader,
      html: body,
      text,
    } = patch<IssueContent>(current, {
      subject: objet,
      preheader: apercu,
      html,
      text: texte,
    });
    const next = { subject, preheader, html: body, text };
    const replaced = (remplacer ?? []).map(({ cherche, par }) => {
      const times = next.html.split(cherche).length + next.text.split(cherche).length - 2;
      if (times === 0)
        throw new ToolError(`Passage introuvable, rien n’est enregistré : ${quoted(cherche, 200)}`);
      next.html = next.html.split(cherche).join(par);
      next.text = next.text.split(cherche).join(par);
      return `${quoted(cherche, 80)} → ${quoted(par, 80)}, ${times} fois`;
    });
    const labels = {
      subject: 'objet',
      preheader: 'texte d’aperçu',
      html: 'HTML',
      text: 'version texte',
    };
    const changed = (Object.keys(labels) as (keyof IssueContent)[]).filter(
      (k) => next[k] !== current[k],
    );
    if (issueId && changed.length === 0) {
      return { text: 'Rien n’a changé : le numéro avait déjà ces valeurs.', unchanged: true };
    }
    const saved = must(await saveIssue({ id: issueId, ...next }));
    return {
      text: [
        `${issueId ? 'Brouillon modifié' : 'Brouillon créé'} : ${nameOf(next)}. Identifiant : ${saved.id}`,
        issueId ? `Changé : ${changed.map((k) => labels[k]).join(', ')}` : '',
        ...replaced.map((r) => `- ${r}`),
        checksOf(next),
      ]
        .filter(Boolean)
        .join('\n'),
      target: next.subject,
      details: { numero: saved.id, cree: !issueId, changements: changed.map((k) => labels[k]) },
    };
  },
});

const envoyerEssai = defineTool({
  name: 'envoyer_essai',
  title: 'S’envoyer un essai de la newsletter',
  description:
    'Envoie un numéro par mail à la personne connectée, et à elle seule, avec « [Test] » devant l’objet. Compte dans les 100 mails par jour du plan gratuit.',
  level: 'write',
  input: z.strictObject({ id: id('du numéro') }),
  covers: ['newsletter/numeros/actions.ts#sendTestIssue'],
  async run({ id: issueId }, { admin }) {
    const issue = await issueOf(issueId);
    const { to } = must(await sendTestIssue(issueId, admin.email));
    return {
      text: `Essai de ${nameOf(issue)} envoyé à ${to}.`,
      target: issue.subject,
      details: { numero: issueId },
    };
  },
});

type SendPlan = { issue: IssueRow; preview: Preview; go(): ReturnType<typeof retrySend> };

/**
 * Ce qui va partir, compté maintenant. Sert à l'aperçu puis à l'exécution : `sendIssue`
 * croit le nombre de destinataires qu'on lui donne, seul `prepareSend` le connaît.
 */
async function planSend(issueId: string, quand: string | undefined): Promise<SendPlan> {
  const issue = await issueOf(issueId);
  if (issue.status === 'sending') {
    const started = issue.resend_broadcast_id !== null;
    if (started && !issue.last_error)
      throw new ToolError('Ce numéro est en cours d’envoi chez Resend : rien à relancer.');
    if (quand)
      throw new ToolError(
        'Cet envoi a déjà son heure. Pour la changer : annuler_envoi, puis envoyer_numero.',
      );
    return {
      issue,
      preview: {
        title: started
          ? `Relancer l’envoi de la newsletter ${nameOf(issue)}`
          : `Remettre en brouillon la newsletter ${nameOf(issue)}`,
        lines: [
          ['Blocage', issue.last_error ?? 'l’envoi s’est arrêté avant d’être confié à Resend'],
          ['Destinataires', count(issue.recipients ?? 0, 'inscrit')],
          [
            'Départ',
            started
              ? issue.scheduled_at
                ? when(issue.scheduled_at)
                : 'tout de suite'
              : 'aucun, rien ne part',
          ],
        ],
        warning: started
          ? 'Un mail parti ne se rattrape pas. Aucun risque d’envoi en double.'
          : undefined,
      },
      go: () => retrySend(issueId),
    };
  }
  if (issue.status !== 'draft') {
    throw new ToolError(
      `Ce numéro ne peut pas partir : ${ISSUE_STATUS_LABELS[issue.status]}, ${atOf(issue)}.`,
    );
  }
  const at = quand ? fromParis(quand) : null;
  const badTime = at && checkSchedule(at);
  if (badTime) throw new ToolError(badTime);
  // Sans `must` : aligner la liste chez Resend n'est pas un envoi commencé.
  const ready = await prepareSend(issueId);
  if (!ready.ok) throw new ToolError(ready.error);
  const warnings = checkIssue(issue).map((c) => c.message);
  return {
    issue,
    preview: {
      title: `${at ? 'Programmer' : 'Envoyer'} la newsletter ${nameOf(issue)}`,
      lines: [
        ['Objet', quoted(issue.subject)],
        ['Texte d’aperçu', issue.preheader.trim() ? quoted(issue.preheader) : 'aucun'],
        ['Destinataires', count(ready.recipients, 'inscrit')],
        ['Départ', at ? when(at) : 'tout de suite'],
        ...warnings.map((w) => ['À vérifier', w] as const),
      ],
      warning: at
        ? 'Annulable jusqu’à l’heure dite avec annuler_envoi, plus après.'
        : 'Un mail parti ne se rattrape pas.',
      // Réécrit entre-temps, même avec le même objet, il ne part pas sur l'ancien oui.
      version: issue.updated_at,
    },
    go: () => sendIssue(issueId, at, ready.recipients),
  };
}

const envoyerNumero = defineTool({
  name: 'envoyer_numero',
  title: 'Envoyer la newsletter',
  description:
    'Envoie un brouillon à tous les inscrits, tout de suite ou à l’heure dite, ou relance un envoi resté bloqué. Propose d’abord envoyer_essai.',
  level: 'yes',
  input: z.strictObject({
    id: id('du numéro'),
    quand: parisTime('Pour programmer, entre dix minutes et trente jours plus tard').optional(),
  }),
  covers: [
    'newsletter/numeros/actions.ts#prepareSend',
    'newsletter/numeros/actions.ts#sendIssue',
    'newsletter/numeros/actions.ts#retrySend',
  ],
  preview: async ({ id: issueId, quand }) => (await planSend(issueId, quand)).preview,
  async run({ id: issueId, quand }) {
    const plan = await planSend(issueId, quand);
    const sent = await plan.go();
    const after = await issueOf(issueId);
    if (!sent.ok && after.status === 'sending') {
      // Le message de l'action parle de ses boutons, que Claude n'a pas.
      throw new ToolError(
        `${sent.error}\nIci : envoyer_numero pour réessayer, annuler_envoi pour annuler.`,
      );
    }
    must(sent);
    return {
      text: [
        after.status === 'draft'
          ? `${nameOf(after)} est revenu en brouillon, rien n’est parti.`
          : after.status === 'scheduled'
            ? `${nameOf(after)} partira le ${when(after.scheduled_at)}.`
            : `${nameOf(after)} est confié à Resend, les mails partent.`,
        ...(after.status === 'draft'
          ? []
          : [`Destinataires : ${count(after.recipients ?? 0, 'inscrit')}`]),
      ].join('\n'),
      target: after.subject,
      details: { numero: issueId },
    };
  },
});

const annulerEnvoi = defineTool({
  name: 'annuler_envoi',
  title: 'Annuler l’envoi d’un numéro',
  description:
    'Annule l’envoi programmé, ou resté bloqué, d’un numéro de la newsletter. Rien ne part, le numéro redevient un brouillon.',
  level: 'write',
  input: z.strictObject({ id: id('du numéro') }),
  covers: ['newsletter/numeros/actions.ts#cancelIssue'],
  async run({ id: issueId }) {
    const issue = await issueOf(issueId);
    must(await cancelIssue(issueId));
    return {
      text: `Envoi de ${nameOf(issue)} annulé${issue.scheduled_at ? `, il était prévu le ${when(issue.scheduled_at)}` : ''}. Le numéro est un brouillon.`,
      target: issue.subject,
      details: { numero: issueId },
    };
  },
});

export const NEWSLETTER_TOOLS: readonly ToolDef[] = [
  newsletter,
  numero,
  enregistrerNumero,
  envoyerEssai,
  envoyerNumero,
  annulerEnvoi,
];

export const NEWSLETTER_DELETIONS: Record<string, Deletion> = {
  numero: {
    label: 'un brouillon de la newsletter',
    covers: ['newsletter/numeros/actions.ts#deleteIssue'],
    async preview(issueId) {
      const issue = await issueOf(issueId);
      if (issue.status !== 'draft') {
        throw new ToolError(
          `Seul un brouillon s’efface, celui-ci est au statut « ${ISSUE_STATUS_LABELS[issue.status]} ».`,
        );
      }
      return {
        title: `Effacer le brouillon de newsletter ${nameOf(issue)}`,
        lines: [
          ['Modifié', when(issue.updated_at)],
          ['Contenu', `${Math.ceil(byteLength(issue.html) / 1000)} Ko de HTML`],
        ],
        warning: 'Il ne pourra pas être récupéré.',
      };
    },
    async run(issueId) {
      const issue = await issueOf(issueId);
      must(await deleteIssue(issueId));
      return {
        text: `Brouillon effacé : ${nameOf(issue)}.`,
        target: issue.subject,
        details: { numero: issueId },
      };
    },
  },
  inscrit: {
    label: 'un inscrit de la newsletter',
    covers: ['newsletter/actions.ts#deleteSubscriber'],
    async preview(subscriberId) {
      const { rows } = await loadNewsletter(await createServerClient());
      const row = rows.find((r) => r.id === subscriberId);
      if (!row) throw new ToolError(`Inscrit introuvable : ${subscriberId}`);
      return {
        title: 'Retirer une adresse de la newsletter',
        lines: [
          ['Adresse', row.email],
          ['Inscrite', `${when(row.confirmed_at)}, depuis : ${sourceLabel(row.source)}`],
        ],
        warning: 'L’adresse est effacée pour de bon, ici et chez Resend.',
      };
    },
    async run(subscriberId) {
      must(await deleteSubscriber(subscriberId));
      return { text: 'Adresse effacée de la newsletter.', target: subscriberId };
    },
  },
};
