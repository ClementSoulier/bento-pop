import 'server-only';
import * as z from 'zod4';
import {
  restoreTradesAction,
  suspendTradesAction,
  voidTradeAction,
} from '@/app/(protected)/collection/echanges/actions';
import {
  MOTIF_DETAIL_MAX,
  TRADE_BAN_REASONS,
  TRADE_UNBAN_REASONS,
  VOID_TRADE_REASONS,
  composeMotif,
} from '@/lib/collection-reasons';
import {
  TRADES_PER_PAGE,
  TRADE_MODE_LABELS,
  TRADE_STATUSES,
  TRADE_STATUS_LABELS,
  canVoid,
  loadAccountTrades,
  loadTrade,
  loadTradeStats,
  loadTrades,
  loadTradesEnabled,
  sideName,
  type TradeLogRow,
  type TradeVignetteName,
} from '@/lib/trades';
import { loadCollectionEnabled } from '@/lib/collection';
import { fields, list, quoted, when } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { id, member, memberOf, mobileDb } from './input';

/** Les échanges de vignettes entre membres : le journal, et ce que l'équipe peut y corriger. */

type Reasons = readonly { id: string; label: string }[];

const reasonList = (reasons: Reasons) => reasons.map((r) => `${r.id} : ${r.label}`).join(' ; ');
const precision = z
  .string()
  .trim()
  .max(MOTIF_DETAIL_MAX)
  .optional()
  .describe(
    'Gardée au journal du back-office, jamais montrée aux membres. Demandée avec le motif autre.',
  );

/** Le motif tel que l'action l'écrira, vérifié avant d'agir. */
function motifOf(reasons: Reasons, reason: string, detail: string | undefined): string {
  if (!reasons.some((r) => r.id === reason)) {
    throw new ToolError(
      `Motif inconnu pour ce geste : ${reason}. Possibles : ${reasonList(reasons)}.`,
    );
  }
  const motif = composeMotif(reasons, reason, detail ?? '');
  if (!motif.ok) throw new ToolError(motif.error);
  return motif.motif;
}

const vignetteName = (v: TradeVignetteName | null) =>
  v ? `${quoted(v.name)} (${quoted(v.seriesName)})` : 'une vignette supprimée';

const tradeLine = (t: TradeLogRow) =>
  [
    when(t.createdAt),
    TRADE_STATUS_LABELS[t.status],
    TRADE_MODE_LABELS[t.mode].toLocaleLowerCase('fr'),
    `${sideName(t.from)} donne ${vignetteName(t.give)}, ${sideName(t.to)} donne ${vignetteName(t.get)}`,
    t.voidReason && `annulé ${when(t.voidedAt)} : ${quoted(t.voidReason)}`,
    t.id,
  ]
    .filter(Boolean)
    .join(' | ');

const echanges = defineTool({
  name: 'echanges',
  title: 'Voir les échanges de vignettes',
  description:
    'Le journal des échanges entre membres, du plus récent au plus ancien. Avec membre : les siens, et s’il est suspendu.',
  level: 'read',
  input: z.strictObject({
    membre: member.optional(),
    statut: z
      .enum(TRADE_STATUSES)
      .optional()
      .describe('cancelled : par un membre ; voided : par l’équipe'),
    page: z.number().int().min(1).max(10_000).default(1).describe(`${TRADES_PER_PAGE} par page`),
  }),
  async run({ membre, statut, page }) {
    const db = mobileDb();
    if (membre) {
      if (statut || page > 1)
        throw new ToolError('Avec membre, ni statut ni page : l’outil rend ses derniers échanges.');
      const user = await memberOf(db, membre);
      const { rows, total, ban } = await loadAccountTrades(db, user.id);
      return [
        fields([
          ['Membre', `@${user.pseudo}`],
          ['Échanges', total],
          ['Suspendu', ban ? `${when(ban.at)}, par ${ban.by} : ${quoted(ban.reason)}` : 'non'],
        ]),
        '',
        list(rows, tradeLine, { empty: 'Aucun échange.', total }),
      ].join('\n');
    }
    const [collectionOn, on, stats, { rows, total }] = await Promise.all([
      loadCollectionEnabled(db),
      loadTradesEnabled(db),
      loadTradeStats(db),
      loadTrades(db, { status: statut ?? null, pseudo: '', page }),
    ]);
    return [
      fields([
        [
          'Échanges',
          on ? (collectionOn ? 'allumés' : 'sans effet, la collection est éteinte') : 'éteints',
        ],
        ['Faits', `${stats.done}, dont ${stats.lastWeek} depuis sept jours`],
        ['En attente', stats.open],
        ['Annulés par l’équipe', stats.voided],
        ['Membres suspendus', stats.suspended],
      ]),
      '',
      list(rows, tradeLine, { empty: page > 1 ? 'Rien à cette page.' : 'Aucun échange.', total }),
    ].join('\n');
  },
});

const ids = [...TRADE_BAN_REASONS, ...TRADE_UNBAN_REASONS].map((r) => r.id);

const reglerEchangesMembre = defineTool({
  name: 'regler_echanges_membre',
  title: 'Suspendre ou rétablir les échanges d’un membre',
  description:
    'Suspendre ferme ses propositions en cours et l’empêche d’échanger ; il garde ses vignettes. Rétablir le lui rend.',
  level: 'write',
  input: z.strictObject({
    membre: member,
    geste: z.enum(['suspendre', 'retablir']),
    motif: z
      .enum([...new Set(ids)])
      .describe(
        `Pour suspendre, ${reasonList(TRADE_BAN_REASONS)}. Pour rétablir, ${reasonList(TRADE_UNBAN_REASONS)}`,
      ),
    precision,
  }),
  covers: [
    'collection/echanges/actions.ts#suspendTradesAction',
    'collection/echanges/actions.ts#restoreTradesAction',
  ],
  async run({ membre, geste, motif, precision: detail }) {
    const db = mobileDb();
    const suspend = geste === 'suspendre';
    const text = motifOf(suspend ? TRADE_BAN_REASONS : TRADE_UNBAN_REASONS, motif, detail);
    const user = await memberOf(db, membre);
    const { ban } = await loadAccountTrades(db, user.id);
    if (Boolean(ban) === suspend) {
      return {
        text: `Rien n’a changé : @${user.pseudo} ${ban ? `est déjà suspendu, ${when(ban.at)}` : 'n’est pas suspendu'}.`,
        unchanged: true,
      };
    }
    must(await (suspend ? suspendTradesAction : restoreTradesAction)(user.id, motif, detail ?? ''));
    return {
      text: suspend
        ? `@${user.pseudo} ne peut plus échanger, ses propositions en cours sont fermées. Motif : ${quoted(text)}`
        : `@${user.pseudo} peut de nouveau échanger. Motif : ${quoted(text)}`,
      target: user.pseudo,
    };
  },
});

const annulerEchange = defineTool({
  name: 'annuler_echange',
  title: 'Annuler un échange fait',
  description: 'Défait un échange : chaque vignette revient à son propriétaire.',
  level: 'yes',
  input: z.strictObject({
    id: id('de l’échange'),
    motif: z.enum(VOID_TRADE_REASONS.map((r) => r.id)).describe(reasonList(VOID_TRADE_REASONS)),
    precision,
  }),
  covers: ['collection/echanges/actions.ts#voidTradeAction'],
  async preview({ id: tradeId, motif, precision: detail }) {
    const text = motifOf(VOID_TRADE_REASONS, motif, detail);
    const trade = await loadTrade(mobileDb(), tradeId);
    if (!trade) throw new ToolError(`Échange introuvable : ${tradeId}`);
    if (!canVoid(trade)) {
      throw new ToolError(
        trade.status === 'done'
          ? 'Un des deux comptes n’existe plus : cet échange ne s’annule pas.'
          : `Seul un échange fait s’annule. Celui-ci : ${TRADE_STATUS_LABELS[trade.status].toLocaleLowerCase('fr')}.`,
      );
    }
    return {
      title: `Annuler l’échange entre ${sideName(trade.from)} et ${sideName(trade.to)}`,
      lines: [
        [
          'Fait',
          `${when(trade.closedAt)}, ${TRADE_MODE_LABELS[trade.mode].toLocaleLowerCase('fr')}`,
        ],
        [`Revient à ${sideName(trade.from)}`, vignetteName(trade.give)],
        [`Revient à ${sideName(trade.to)}`, vignetteName(trade.get)],
        ['Motif, gardé au back-office', quoted(text)],
      ],
      warning:
        'L’annulation ne se défait pas. Elle est refusée si une des deux vignettes est déjà repartie ailleurs.',
    };
  },
  async run({ id: tradeId, motif, precision: detail }) {
    const trade = await loadTrade(mobileDb(), tradeId);
    must(await voidTradeAction(tradeId, motif, detail ?? ''));
    return {
      text: `Échange annulé : ${vignetteName(trade!.give)} revient à ${sideName(trade!.from)}, ${vignetteName(trade!.get)} à ${sideName(trade!.to)}.`,
      target: tradeId,
    };
  },
});

export const ECHANGES_TOOLS: readonly ToolDef[] = [echanges, reglerEchangesMembre, annulerEchange];
