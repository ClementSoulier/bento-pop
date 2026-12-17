import 'server-only';
import * as z from 'zod4';
import {
  banUser,
  clearSocialLinks,
  dismissReport,
  hideComment,
  hideWhy,
  restoreComment,
  restoreWhy,
} from '@/app/(protected)/reports/actions';
import { loadReports, loadWhys } from '@/app/(protected)/reports/load';
import type { ReportRow } from '@/app/(protected)/reports/ReportsClient';
import { loadAccount } from '@/app/(protected)/utilisateurs/[id]/load';
import { publicBentoUrl } from '@/lib/bento-url';
import { MAX_SEARCH } from '@/lib/moderation/comment-list';
import { loadComments, loadReportedComments } from '@/lib/moderation/comments';
import { reasonLabel } from '@/lib/moderation/digest';
import { count, list, quoted, when } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { id, limit, member, memberOf, mobileDb } from './input';

/** Les signalements, les commentaires et les pourquoi écrits par les membres. */

const TARGETS: Record<ReportRow['targetKind'], string> = {
  comment: 'commentaire',
  why: 'pourquoi',
  account: 'compte',
  bento: 'bento',
  pseudo: 'pseudo',
};
const REPORT_STATUS = { pending: 'en attente', reviewed: 'traité', dismissed: 'classé' } as const;
const gone = (status: 'visible' | 'hidden' | null) =>
  status === null ? 'effacé depuis' : status === 'hidden' ? 'déjà masqué' : null;

function reportLine(r: ReportRow): string {
  const links = [
    r.targetLinks?.instagram && `Instagram ${quoted(r.targetLinks.instagram, 60)}`,
    r.targetLinks?.tiktok && `TikTok ${quoted(r.targetLinks.tiktok, 60)}`,
  ].filter(Boolean);
  return [
    `${TARGETS[r.targetKind]} de @${r.targetPseudo}${r.targetUserId ? '' : ' (compte supprimé)'}`,
    r.reasonCode ? reasonLabel(r.reasonCode) : quoted(r.reason),
    r.details && `précision ${quoted(r.details)}`,
    r.targetText && `texte signalé ${quoted(r.targetText)}`,
    links.length > 0 && `ses réseaux : ${links.join(', ')}`,
    r.targetBentoSlug !== null &&
      publicBentoUrl(r.targetPseudo, r.targetBentoSlug, r.targetBentoIsPrimary ?? true),
    r.targetCommentId && (gone(r.targetCommentStatus) ?? `commentaire ${r.targetCommentId}`),
    r.targetWhyId && (gone(r.targetWhyStatus) ?? `pourquoi ${r.targetWhyId}`),
    `signalé ${when(r.createdAt)} par ${r.reporterPseudo ? `@${r.reporterPseudo}` : 'un compte sans profil'}`,
    r.status !== 'pending' &&
      `${REPORT_STATUS[r.status]} ${when(r.reviewedAt)} par ${r.reviewedBy ?? '?'}`,
    `signalement ${r.id}`,
  ]
    .filter(Boolean)
    .join(' | ');
}

const signalements = defineTool({
  name: 'signalements',
  title: 'Voir les signalements',
  description:
    'Les signalements faits par les membres de l’app : ceux qui attendent, ou ceux déjà traités.',
  level: 'read',
  input: z.strictObject({ traites: z.boolean().default(false), limite: limit(30) }),
  async run({ traites, limite }) {
    const rows = (await loadReports(mobileDb())).filter(
      (r) => (r.status !== 'pending') === traites,
    );
    return `${count(rows.length, 'signalement')} ${traites ? 'déjà traités' : 'en attente'}\n${list(rows, reportLine, { max: limite })}`;
  },
});

const commentaires = defineTool({
  name: 'commentaires',
  title: 'Voir les commentaires et les pourquoi',
  description:
    'Les derniers textes des membres : commentaires sous les bentos, ou « pourquoi » écrits sur une case. La recherche porte sur le texte et le pseudo.',
  level: 'read',
  input: z.strictObject({
    quoi: z.enum(['commentaires', 'pourquoi']).default('commentaires'),
    filtre: z
      .enum(['tous', 'signales', 'masques'])
      .default('tous')
      .describe('signales : commentaires seulement'),
    recherche: z.string().trim().max(MAX_SEARCH).default(''),
    limite: limit(30),
  }),
  async run({ quoi, filtre, recherche, limite }) {
    const mobile = mobileDb();
    const search = recherche.replace(/^@/, '');
    if (quoi === 'pourquoi') {
      if (filtre === 'signales')
        throw new ToolError('Les pourquoi signalés se lisent avec signalements.');
      const needle = search.toLocaleLowerCase('fr');
      const found = (await loadWhys(mobile)).filter(
        (w) =>
          (filtre === 'tous' || w.status === 'hidden') &&
          `${w.body} ${w.bento?.ownerPseudo ?? ''}`.toLocaleLowerCase('fr').includes(needle),
      );
      return `${count(found.length, 'pourquoi', 'pourquoi')}, parmi les cent derniers\n${list(
        found,
        (w) =>
          [
            `@${w.bento?.ownerPseudo ?? '?'} sur la case ${quoted(w.casePrompt)}${w.itemTitle ? `, ${quoted(w.itemTitle)}` : ''}`,
            quoted(w.body),
            w.status === 'hidden' && `masqué, ${quoted(w.hiddenReason)}`,
            when(w.updatedAt),
            w.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { max: limite },
      )}`;
    }
    const reported = await loadReportedComments(mobile);
    const { rows, hasMore } = await loadComments(
      mobile,
      { filter: filtre, search, limit: limite },
      reported,
    );
    return `${count(rows.length, 'commentaire')}${hasMore ? ', il y en a d’autres' : ''}\n${list(
      rows,
      (c) =>
        [
          `@${c.authorPseudo}${c.reply ? `, en réponse à ${c.reply.to ? `@${c.reply.to}` : 'un commentaire supprimé'}` : ''}${c.bento ? `, sur le bento de @${c.bento.ownerPseudo}` : ''}`,
          quoted(c.body),
          c.reportReasons.length > 0 && `signalé : ${c.reportReasons.join(', ')}`,
          c.status === 'hidden' && `masqué par ${c.hiddenBy ?? '?'}, ${quoted(c.hiddenReason)}`,
          when(c.createdAt),
          c.id,
        ]
          .filter(Boolean)
          .join(' | '),
      { max: 200 },
    )}`;
  },
});

const ACTS = {
  classer: 'Signalement classé sans suite',
  masquer_commentaire: 'Commentaire masqué',
  retablir_commentaire: 'Commentaire rétabli',
  masquer_pourquoi: 'Pourquoi masqué',
  retablir_pourquoi: 'Pourquoi rétabli',
} as const;
type Act = keyof typeof ACTS;

/** Ce que visent ces identifiants, ou un refus : les actions rendent ok sur un inconnu. */
async function targetsOf(geste: Act, ids: readonly string[]) {
  const mobile = mobileDb();
  if (geste === 'classer') {
    const reports = (await loadReports(mobile)).filter((r) => ids.includes(r.id));
    return reports.map((r) => ({
      id: r.id,
      label: `${TARGETS[r.targetKind]} de @${r.targetPseudo}`,
      done: r.status !== 'pending',
    }));
  }
  const table = geste.endsWith('commentaire') ? 'bento_comments' : 'bento_whys';
  const { data, error } = await mobile.from(table).select('id, body, status').in('id', ids);
  if (error) throw new Error(error.message);
  const wanted = geste.startsWith('masquer') ? 'hidden' : 'visible';
  return (data ?? []).map((t) => ({
    id: t.id,
    label: quoted(t.body, 80),
    done: t.status === wanted,
  }));
}

const moderer = defineTool({
  name: 'moderer',
  title: 'Masquer, rétablir ou classer',
  description:
    'Masque ou rétablit des commentaires ou des pourquoi, ou classe des signalements sans suite. Masquer traite aussi leurs signalements, et l’auteur lit le motif : écris-le pour lui.',
  level: 'write',
  input: z.strictObject({
    geste: z.enum(Object.keys(ACTS) as [Act, ...Act[]]),
    ids: z
      .array(z.guid())
      .min(1)
      .max(30)
      .describe('Signalements pour classer, sinon commentaires ou pourquoi'),
    motif: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .optional()
      .describe('Obligatoire pour masquer, lu par l’auteur'),
  }),
  covers: [
    'reports/actions.ts#dismissReport',
    'reports/actions.ts#hideComment',
    'reports/actions.ts#restoreComment',
    'reports/actions.ts#hideWhy',
    'reports/actions.ts#restoreWhy',
  ],
  async run({ geste, ids, motif }) {
    const wanted = [...new Set(ids)];
    const targets = await targetsOf(geste, wanted);
    const unknown = wanted.filter((x) => !targets.some((t) => t.id === x));
    if (unknown.length) throw new ToolError(`Introuvable, rien n’est fait : ${unknown.join(', ')}`);
    const reason = motif ?? '';
    if (geste.startsWith('masquer') && !reason)
      throw new ToolError('Masquer demande un motif : l’auteur le lit.');
    const todo = targets.filter((t) => !t.done);
    for (const t of todo) {
      must(
        geste === 'classer'
          ? await dismissReport({ reportId: t.id })
          : geste === 'masquer_commentaire'
            ? await hideComment({ commentId: t.id, reason })
            : geste === 'retablir_commentaire'
              ? await restoreComment({ commentId: t.id })
              : geste === 'masquer_pourquoi'
                ? await hideWhy({ whyId: t.id, reason })
                : await restoreWhy({ whyId: t.id }),
      );
    }
    return {
      text: [
        `${ACTS[geste]} : ${todo.length}${todo.length < targets.length ? `, déjà fait pour ${targets.length - todo.length}` : ''}`,
        ...todo.map((t) => `- ${t.label}`),
      ].join('\n'),
      unchanged: todo.length === 0,
      target: count(todo.length, 'texte'),
      details: { geste, motif: motif ?? null },
    };
  },
});

async function linksOf(reportId: string) {
  const report = (await loadReports(mobileDb())).find((r) => r.id === reportId);
  if (!report) throw new ToolError(`Signalement introuvable : ${reportId}`);
  const { targetUserId, targetLinks } = report;
  if (!targetUserId || !targetLinks)
    throw new ToolError('Ce signalement ne vise pas un compte qui affiche des réseaux.');
  return { report, targetUserId, targetLinks };
}

const effacerReseaux = defineTool({
  name: 'effacer_reseaux',
  title: 'Effacer les réseaux d’un compte signalé',
  description:
    'Efface les pseudos Instagram et TikTok affichés par un compte signalé, et traite ce signalement.',
  level: 'yes',
  input: z.strictObject({ signalement: id('du signalement') }),
  covers: ['reports/actions.ts#clearSocialLinks'],
  async preview({ signalement }) {
    const { report, targetLinks } = await linksOf(signalement);
    return {
      title: `Effacer les réseaux de @${report.targetPseudo}`,
      lines: [
        ['Instagram', targetLinks.instagram ? quoted(targetLinks.instagram) : 'aucun'],
        ['TikTok', targetLinks.tiktok ? quoted(targetLinks.tiktok) : 'aucun'],
      ],
      warning: 'La personne devra les ressaisir elle-même.',
    };
  },
  async run({ signalement }) {
    const { report, targetUserId } = await linksOf(signalement);
    must(await clearSocialLinks({ targetUserId, reportId: signalement }));
    return {
      text: `Réseaux de @${report.targetPseudo} effacés, signalement traité.`,
      target: report.targetPseudo,
    };
  },
});

const bannir = defineTool({
  name: 'bannir',
  title: 'Bannir un membre',
  description:
    'Supprime pour de bon le compte d’un membre qui enfreint les règles, et traite ses signalements. Le motif part à son adresse s’il a gardé son compte.',
  level: 'click',
  input: z.strictObject({
    membre: member,
    motif: z.string().trim().min(1).max(200).describe('Envoyé tel quel à la personne'),
  }),
  covers: ['reports/actions.ts#banUser'],
  async preview({ membre, motif }) {
    const mobile = mobileDb();
    const m = await memberOf(mobile, membre);
    const [account, reports] = await Promise.all([loadAccount(mobile, m.id), loadReports(mobile)]);
    return {
      title: `Bannir @${m.pseudo}`,
      lines: [
        ['Motif envoyé', quoted(motif)],
        ['À l’adresse', account?.email ?? 'aucune : le compte n’est pas gardé, rien ne part'],
        ['Bentos', String(account?.bentos.length ?? 0)],
        [
          'Signalements en attente',
          String(reports.filter((r) => r.status === 'pending' && r.targetUserId === m.id).length),
        ],
      ],
      warning: 'Rien ne se récupère : compte, bentos, album et commentaires disparaissent.',
    };
  },
  async run({ membre, motif }) {
    const m = await memberOf(mobileDb(), membre);
    const { noticeSent } = must(await banUser({ targetUserId: m.id, reason: motif }));
    return {
      text: `@${m.pseudo} est banni. ${noticeSent ? 'Le motif est parti à son adresse.' : 'Aucun motif envoyé : pas d’adresse gardée, ou mail hors service.'}`,
      target: m.pseudo,
    };
  },
});

export const MODERATION_TOOLS: readonly ToolDef[] = [
  signalements,
  commentaires,
  moderer,
  effacerReseaux,
  bannir,
];
