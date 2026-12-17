import 'server-only';
import { CATEGORY_IDS, CATEGORY_META, CATEGORY_ORDER } from '@bento-pop/supabase-mobile/bento';
import type { CategoryKey } from '@bento-pop/supabase-mobile/types';
import * as z from 'zod4';
import { addBentoToAccount, setBentoFeatured } from '@/app/(protected)/bentos/actions';
import { loadBentoSheet, loadPublishedBentos } from '@/app/(protected)/bentos/load';
import {
  giveCapsuleAction,
  giveVignetteAction,
  revokeCopyAction,
  setMemberCountedAction,
} from '@/app/(protected)/utilisateurs/[id]/actions';
import { loadAccount } from '@/app/(protected)/utilisateurs/[id]/load';
import {
  deleteMobileUser,
  deleteOrphanAccounts,
  issueGuestCode,
  revokeGuestCode,
  setGuestBadge,
  updateMobileUser,
} from '@/app/(protected)/utilisateurs/actions';
import { loadUsers } from '@/app/(protected)/utilisateurs/load';
import { createEditorialBento } from '@/app/(protected)/utilisateurs/nouveau/actions';
import { publicBentoUrl } from '@/lib/bento-url';
import { CAPSULE_ORIGIN_LABELS, capsuleReason } from '@/lib/capsules';
import type { MobileClient } from '@/lib/catalogue-types';
import {
  RARITY_LABELS,
  SOURCE_LABELS,
  loadAccountAlbum,
  loadGiftableSeries,
} from '@/lib/collection';
import {
  CAPSULE_GIFT_REASONS,
  GIFT_REASONS,
  REVOKE_REASONS,
  composeCapsuleMotif,
  composeMotif,
} from '@/lib/collection-reasons';
import { DELETION_REASONS, composeReason } from '@/lib/deletion-reasons';
import {
  PERIODS,
  buildFirstReturns,
  buildReturnRows,
  buildWeekBlocks,
  firstWeekSentence,
  isStale,
  loadFrequentation,
  type PeriodId,
  type Return,
} from '@/lib/frequentation';
import type { GuestCodeState } from '@/lib/guest-claim';
import { countRecentWebVisits, filterUsers, type UserListRow } from '@/lib/user-funnel';
import { count, day, fields, list, quoted, when, yesNo } from '../format';
import { ToolError, check, defineTool, must, type ToolDef } from '../tool';
import { id, limit, member, memberOf, mobileDb, needOne } from './input';

/** Les comptes de l'app, leurs bentos, et qui revient. */

const KINDS = { member: 'membre', editorial: 'profil invité' } as const;

const ids = <T extends string>(reasons: readonly { id: T }[]) =>
  reasons.map((r) => r.id) as [T, ...T[]];
const choices = (reasons: readonly { id: string; label: string }[]) =>
  reasons.map((r) => `${r.id} = ${r.label}`).join(', ');

const CODE_STATE: Record<GuestCodeState['kind'], string> = {
  none: 'aucun code tiré',
  live: 'code en attente',
  expired: 'code périmé',
  revoked: 'code annulé',
  used: 'code utilisé',
};

function memberLine(r: UserListRow): string {
  return [
    `@${r.pseudo}`,
    r.displayName && r.displayName !== r.pseudo && quoted(r.displayName, 60),
    KINDS[r.kind],
    r.publishedCount > 0
      ? `${count(r.publishedCount, 'bento publié', 'bentos publiés')}`
      : `bento en brouillon, ${r.slots} sur 6`,
    r.isFeatured && 'coup de cœur',
    r.guestBadge && 'badge invité',
    r.keptEmail && `compte gardé, ${r.keptEmail}`,
    r.guestCode && r.guestCode.kind !== 'none' && CODE_STATE[r.guestCode.kind],
    r.streakDays > 1 && `${r.streakDays} jours d’affilée`,
    !r.counted && 'hors fréquentation',
    r.kind === 'member' && `vu ${when(r.lastSeenAt)}`,
    `inscrit ${day(r.createdAt)}`,
    r.id,
  ]
    .filter(Boolean)
    .join(' | ');
}

const FILTERS = {
  membres: (r: UserListRow) => r.kind === 'member',
  invites: (r: UserListRow) => r.kind === 'editorial',
  badge_invite: (r: UserListRow) => r.guestBadge,
  publies: (r: UserListRow) => r.publishedCount > 0,
  brouillons: (r: UserListRow) => r.publishedCount === 0,
  gardes: (r: UserListRow) => r.keptEmail !== null,
  code_en_attente: (r: UserListRow) => r.guestCode?.kind === 'live',
  hors_frequentation: (r: UserListRow) => !r.counted,
};
type Filter = keyof typeof FILTERS;

const membres = defineTool({
  name: 'membres',
  title: 'Voir les membres de l’app',
  description:
    'Les comptes de Mon Bento Pop, du dernier venu au plus ancien : membres et profils invités composés par l’équipe, avec les totaux. Cherche dans le pseudo, le nom et l’adresse mail.',
  level: 'read',
  input: z.strictObject({
    recherche: z.string().max(100).optional(),
    filtre: z.enum(Object.keys(FILTERS) as [Filter, ...Filter[]]).optional(),
    sans_profil: z
      .boolean()
      .default(false)
      .describe('Lister plutôt les installations qui n’ont jamais choisi de pseudo'),
    limite: limit(40),
  }),
  async run({ recherche, filtre, sans_profil, limite }) {
    const { funnel, rows, orphans } = await loadUsers(mobileDb());
    if (sans_profil) {
      return `${count(orphans.length, 'installation')} sans profil\n${list(
        orphans,
        (o) => `${o.id} | installée ${day(o.createdAt)}`,
        { max: limite },
      )}`;
    }
    const found = filterUsers(rows, recherche ?? '').filter(filtre ? FILTERS[filtre] : () => true);
    const totals = fields([
      ['Installations', funnel.installs],
      ['Avec un pseudo', funnel.members],
      ['Ont commencé un bento', funnel.started],
      ['Ont publié', funnel.published],
      ['Sans profil', funnel.orphans],
      ['Profils invités', funnel.editorial],
      ['Venus par le web depuis trente jours', countRecentWebVisits(rows, new Date())],
    ]);
    return `${recherche || filtre ? '' : `${totals}\n\n`}${count(found.length, 'compte')}\n${list(found, memberLine, { max: limite })}`;
  },
});

/** Un compte, profil ou non : seule la fiche et la suppression acceptent un compte sans profil. */
async function accountOf(mobile: MobileClient, ref: string) {
  const known = z.guid().safeParse(ref.trim()).success;
  const userId = known ? ref.trim() : (await memberOf(mobile, ref)).id;
  const account = await loadAccount(mobile, userId);
  if (!account) throw new ToolError(`Compte introuvable : ${userId}`);
  return {
    userId,
    account,
    name: account.profile ? `@${account.profile.pseudo}` : `compte sans profil ${userId}`,
  };
}

const membre = defineTool({
  name: 'membre',
  title: 'Voir un membre de l’app',
  description:
    'La fiche d’un compte de l’app : visites, adresse mail d’un compte gardé, bentos, vignettes, capsules, codes et échanges.',
  level: 'read',
  input: z.strictObject({ membre: member }),
  async run({ membre: ref }) {
    const { userId, account: a, name } = await accountOf(mobileDb(), ref);
    const parts = [
      fields([
        ['Compte', name],
        ['Nom affiché', a.profile?.display_name && quoted(a.profile.display_name)],
        ['Genre', a.profile ? KINDS[a.profile.kind] : 'installation sans profil'],
        ['Inscrit', day(a.createdAt)],
        [
          'Adresse mail',
          a.email ?? (a.profile?.kind === 'member' ? 'aucune, compte non gardé' : null),
        ],
        ['Dernière visite', when(a.lastSeenAt)],
        ['Dernière visite par le web', a.webSeenAt && when(a.webSeenAt)],
        [
          'Téléphone',
          a.telemetry?.platform &&
            `${a.telemetry.platform}, version ${a.telemetry.app_version ?? '?'}`,
        ],
        [
          'Jours d’affilée',
          a.streak && `${a.streak.current_days} en cours, ${a.streak.best_days} au mieux`,
        ],
        ['Compté dans la fréquentation', a.streak && yesNo(a.streak.counted)],
        [
          'Échanges suspendus',
          a.trades?.ban && `${when(a.trades.ban.at)}, ${quoted(a.trades.ban.reason)}`,
        ],
        ['Identifiant', userId],
      ]),
      `Bentos\n${list(a.bentos, (b) =>
        [
          b.is_primary ? 'principal' : `adresse « ${b.slug} »`,
          b.published_at ? `publié ${day(b.published_at)}` : `brouillon, ${b.slots} sur 6`,
          b.is_featured && 'coup de cœur',
          b.published_at && a.profile && publicBentoUrl(a.profile.pseudo, b.slug, b.is_primary),
          b.id,
        ]
          .filter(Boolean)
          .join(' | '),
      )}`,
    ];
    if (a.collection?.boxes.length) {
      parts.push(
        `Vignettes\n${list(
          a.collection.boxes,
          (box) =>
            `${quoted(box.series.name)}, ${box.owned} sur ${box.size}${box.complete ? ', complète' : ''}\n${box.copies
              .map(
                (c) =>
                  `    n° ${c.vignette.number} ${quoted(c.vignette.name)} | ${SOURCE_LABELS[c.source]} ${day(c.obtainedAt)}${c.revokedAt ? ` | retirée ${day(c.revokedAt)}` : ''} | exemplaire ${c.id}`,
              )
              .join('\n')}`,
          { max: 30 },
        )}`,
      );
    }
    if (a.capsules?.length) {
      parts.push(
        `Capsules\n${list(
          a.capsules,
          (c) =>
            `${CAPSULE_ORIGIN_LABELS[c.origin]}, ${capsuleReason(c)} | reçue ${day(c.grantedAt)} | ${c.openedAt ? `ouverte ${day(c.openedAt)}${c.gave ? ` : ${quoted(c.gave.name)}` : ''}` : 'fermée'}`,
          { max: 20 },
        )}`,
      );
    }
    if (a.codes?.length) {
      parts.push(
        `Codes saisis\n${list(a.codes, (c) => `${c.kind === 'card' ? 'carte de salon' : `épisode, ${quoted(c.word)}`} | ${when(c.claimedAt)} | ${c.vignette ? quoted(c.vignette.name) : 'vignette en attente'}${c.revoked ? ' | retirée' : ''}`, { max: 20 })}`,
      );
    }
    if (a.trades?.total) parts.push(`${count(a.trades.total, 'échange')} : voir l’outil echanges.`);
    return parts.join('\n\n');
  },
});

const modifierMembre = defineTool({
  name: 'modifier_membre',
  title: 'Modifier un membre de l’app',
  description:
    'Change le pseudo, le nom affiché ou le badge invité d’un compte de l’app. Changer le pseudo change l’adresse de son bento : les anciens liens ne marchent plus.',
  level: 'write',
  input: z.strictObject({
    membre: member,
    pseudo: z
      .string()
      .trim()
      .min(3)
      .max(20)
      .optional()
      .describe('Lettres sans accent, chiffres, point et tiret bas'),
    nom: z.string().trim().max(40).optional().describe('Nom affiché ; une chaîne vide l’efface'),
    badge_invite: z.boolean().optional(),
  }),
  covers: ['utilisateurs/actions.ts#updateMobileUser', 'utilisateurs/actions.ts#setGuestBadge'],
  async run({ membre: ref, pseudo, nom, badge_invite }) {
    needOne({ pseudo, nom, badge_invite });
    const mobile = mobileDb();
    const { id: userId } = await memberOf(mobile, ref);
    const { data: before, error } = await mobile
      .from('users')
      .select('pseudo, display_name, guest_badge_at')
      .eq('id', userId)
      .single();
    if (error) throw new Error(error.message);
    const changes: string[] = [];
    const next = { pseudo: pseudo ?? before.pseudo, displayName: nom ?? before.display_name ?? '' };
    if (next.pseudo !== before.pseudo || next.displayName !== (before.display_name ?? '')) {
      must(await updateMobileUser({ userId, ...next }));
      if (next.pseudo !== before.pseudo)
        changes.push(`pseudo : @${before.pseudo} → @${next.pseudo}`);
      if (next.displayName !== (before.display_name ?? '')) {
        changes.push(`nom affiché : ${quoted(before.display_name)} → ${quoted(next.displayName)}`);
      }
    }
    if (badge_invite !== undefined && badge_invite !== (before.guest_badge_at !== null)) {
      must(await setGuestBadge({ userId, on: badge_invite }));
      changes.push(`badge invité : ${yesNo(badge_invite)}`);
    }
    return {
      text: changes.length
        ? `@${next.pseudo} modifié\n${list(changes, (c) => c)}`
        : 'Rien n’a changé : le compte avait déjà ces valeurs.',
      unchanged: changes.length === 0,
      target: next.pseudo,
      details: { changements: changes },
    };
  },
});

const compterMembres = defineTool({
  name: 'compter_membres',
  title: 'Compter ou non des membres dans la fréquentation',
  description:
    'Sort des comptes de la page Fréquentation (ceux de l’équipe, par exemple) ou les y remet. Les sortir efface leurs jours de visite.',
  level: 'yes',
  input: z.strictObject({ membres: z.array(member).min(1).max(30), compter: z.boolean() }),
  covers: ['utilisateurs/[id]/actions.ts#setMemberCountedAction'],
  async preview({ membres: refs, compter }) {
    const mobile = mobileDb();
    const found = await Promise.all(refs.map((ref) => memberOf(mobile, ref)));
    return {
      title: compter
        ? 'Compter ces membres dans la fréquentation'
        : 'Sortir ces membres de la fréquentation',
      lines: [['Comptes', found.map((m) => `@${m.pseudo}`).join(', ')]],
      warning: compter ? undefined : 'Leurs jours de visite relevés sont effacés.',
    };
  },
  async run({ membres: refs, compter }) {
    const mobile = mobileDb();
    const found = await Promise.all(refs.map((ref) => memberOf(mobile, ref)));
    for (const m of found) must(await setMemberCountedAction(m.id, compter));
    const names = found.map((m) => `@${m.pseudo}`).join(', ');
    return {
      text: `${compter ? 'Comptés' : 'Plus comptés'} dans la fréquentation : ${names}.`,
      target: names,
    };
  },
});

const slot = z.guid().optional();

const creerProfilInvite = defineTool({
  name: 'creer_profil_invite',
  title: 'Créer un profil invité et son bento',
  description:
    'Crée le profil d’un invité, sans compte, avec son bento. Chaque case attend l’identifiant d’une fiche validée du catalogue, du type de la case : cherche-les avec catalogue, crée celles qui manquent avec creer_fiche.',
  level: 'write',
  input: z.strictObject({
    pseudo: z
      .string()
      .trim()
      .min(3)
      .max(20)
      .describe('Lettres sans accent, chiffres, point et tiret bas'),
    nom: z.string().trim().max(40).default('').describe('Nom affiché'),
    cases: z
      .strictObject({
        film: slot,
        series: slot,
        artist: slot,
        track: slot,
        creator: slot,
        place: slot,
      })
      .describe(
        'film, series = série, artist = artiste, track = chanson, creator = créateur, place = lieu',
      ),
    publier: z
      .boolean()
      .default(false)
      .describe('En ligne aussitôt, les six cases remplies. Seulement si la personne le demande.'),
    coup_de_coeur: z.boolean().default(false),
  }),
  covers: [
    'utilisateurs/nouveau/actions.ts#createEditorialBento',
    'utilisateurs/nouveau/actions.ts#searchCatalogItems',
  ],
  async run({ pseudo, nom, cases, publier, coup_de_coeur }) {
    const given = CATEGORY_ORDER.flatMap((key) => (cases[key] ? [[key, cases[key]] as const] : []));
    const titles = await checkSlots(mobileDb(), given);
    const created = must(
      await createEditorialBento({
        pseudo,
        displayName: nom,
        slots: Object.fromEntries(given),
        publish: publier,
        featured: coup_de_coeur,
      }),
    );
    return {
      text: [
        `Profil invité @${created.pseudo} créé, bento ${publier ? `en ligne : ${publicBentoUrl(created.pseudo)}` : 'en brouillon'}.`,
        list(titles, (t) => t),
        `Identifiant : ${created.userId}`,
      ].join('\n'),
      target: created.pseudo,
      details: { publie: publier, coup_de_coeur },
    };
  },
});

/** Vérifie avant d'écrire : la base refuserait au milieu, un profil vide resterait. */
async function checkSlots(
  mobile: MobileClient,
  given: readonly (readonly [CategoryKey, string])[],
) {
  const [cases, items, types] = await Promise.all([
    mobile
      .from('bento_categories')
      .select('id, type_id')
      .in(
        'id',
        given.map(([key]) => CATEGORY_IDS[key]),
      ),
    mobile
      .from('items')
      .select('id, title, status, type_id')
      .in(
        'id',
        given.map(([, item]) => item),
      ),
    mobile.from('item_types').select('id, label_fr'),
  ]);
  const failed = cases.error ?? items.error ?? types.error;
  if (failed) throw new Error(failed.message);
  return given.map(([key, itemId]) => {
    const label = CATEGORY_META[key].label;
    const item = (items.data ?? []).find((i) => i.id === itemId);
    if (!item) throw new ToolError(`${label} : fiche introuvable, ${itemId}. Rien n’est créé.`);
    if (item.status !== 'validated') {
      throw new ToolError(`${label} : ${quoted(item.title)} n’est pas validée. Rien n’est créé.`);
    }
    const typeId = (cases.data ?? []).find((c) => c.id === CATEGORY_IDS[key])?.type_id;
    if (item.type_id !== typeId) {
      const wanted = (types.data ?? []).find((t) => t.id === typeId)?.label_fr ?? label;
      throw new ToolError(
        `${label} : ${quoted(item.title)} n’est pas du type « ${wanted} ». Rien n’est créé.`,
      );
    }
    return `${label} : ${quoted(item.title)}`;
  });
}

const codeMembre = defineTool({
  name: 'code_membre',
  title: 'Tirer ou annuler le code d’un compte',
  description:
    'Tire le code à usage unique qui rend un profil invité à son invité, ou un compte perdu à son membre. Rend le code et le message à lui envoyer. Un nouveau code annule le précédent.',
  level: 'yes',
  input: z.strictObject({ membre: member, geste: z.enum(['tirer', 'annuler']) }),
  covers: ['utilisateurs/actions.ts#issueGuestCode', 'utilisateurs/actions.ts#revokeGuestCode'],
  async preview({ membre: ref, geste }) {
    const m = await memberOf(mobileDb(), ref);
    if (geste === 'annuler') {
      const { rows } = await loadUsers(mobileDb());
      if (rows.find((r) => r.id === m.id)?.guestCode?.kind !== 'live') {
        throw new ToolError(`@${m.pseudo} n’a aucun code en attente.`);
      }
    }
    return geste === 'tirer'
      ? {
          title: `Tirer un code pour @${m.pseudo}`,
          lines: [
            ['Compte', KINDS[m.kind]],
            ['Effet', 'Le code et le message à envoyer s’affichent dans cette conversation.'],
          ],
          warning: 'Qui a ce code prend le compte. Un code tiré avant cesse de marcher.',
        }
      : {
          title: `Annuler le code de @${m.pseudo}`,
          lines: [['Effet', 'Le code déjà envoyé cesse de marcher.']],
        };
  },
  async run({ membre: ref, geste }) {
    const m = await memberOf(mobileDb(), ref);
    if (geste === 'annuler') {
      must(await revokeGuestCode({ userId: m.id }));
      return { text: `Code de @${m.pseudo} annulé.`, target: m.pseudo };
    }
    const issued = must(await issueGuestCode({ userId: m.id }));
    return {
      text: `Code de @${m.pseudo} : ${issued.code}, valable jusqu’au ${when(issued.expiresAt)}.\n\nMessage à envoyer, mot pour mot :\n\n${issued.message}`,
      target: m.pseudo,
    };
  },
});

const giftInput = z.strictObject({
  membre: member,
  quoi: z.enum(['capsule', 'vignette']),
  vignette: z
    .guid()
    .optional()
    .describe('Identifiant de la vignette, rendu par collection. Jamais une légendaire.'),
  motif: z
    .enum([...new Set([...ids(CAPSULE_GIFT_REASONS), ...ids(GIFT_REASONS)])])
    .describe(`Capsule : ${choices(CAPSULE_GIFT_REASONS)}. Vignette : ${choices(GIFT_REASONS)}.`),
  precision: z.string().trim().max(200).default('').describe('Obligatoire avec « autre »'),
});

async function giftPlan({
  membre: ref,
  quoi,
  vignette,
  motif,
  precision,
}: z.output<typeof giftInput>) {
  const mobile = mobileDb();
  const m = await memberOf(mobile, ref);
  if (m.kind !== 'member')
    throw new ToolError('Un profil invité n’a pas d’album : rien ne peut lui être offert.');
  const reason = check(
    quoi === 'capsule'
      ? composeCapsuleMotif(motif, precision)
      : composeMotif(GIFT_REASONS, motif, precision),
  ).motif;
  if (quoi === 'capsule') return { m, reason, vignetteId: null, what: 'une capsule' };
  if (!vignette) throw new ToolError('Dis quelle vignette offrir.');
  const series = await loadGiftableSeries(mobile);
  const found = series
    .flatMap((s) => s.vignettes.map((v) => ({ s, v })))
    .find(({ v }) => v.id === vignette);
  if (!found)
    throw new ToolError(
      'Cette vignette ne peut pas s’offrir : série pas sortie, légendaire ou identifiant inconnu.',
    );
  const { s, v } = found;
  return {
    m,
    reason,
    vignetteId: v.id,
    what: `la vignette ${quoted(v.name)} (n° ${v.number}, ${RARITY_LABELS[v.rarity]}, ${s.name})`,
  };
}

const offrir = defineTool({
  name: 'offrir',
  title: 'Offrir une capsule ou une vignette',
  description:
    'Donne une capsule ou une vignette précise à un membre qui a gardé son compte. Le motif reste dans l’équipe.',
  level: 'yes',
  input: giftInput,
  covers: [
    'utilisateurs/[id]/actions.ts#giveCapsuleAction',
    'utilisateurs/[id]/actions.ts#giveVignetteAction',
  ],
  async preview(args) {
    const { m, reason, what } = await giftPlan(args);
    return { title: `Offrir ${what} à @${m.pseudo}`, lines: [['Motif', reason]] };
  },
  async run(args) {
    const { m, vignetteId, what } = await giftPlan(args);
    must(
      vignetteId
        ? await giveVignetteAction(m.id, vignetteId, args.motif, args.precision)
        : await giveCapsuleAction(m.id, args.motif, args.precision),
    );
    return { text: `Offert à @${m.pseudo} : ${what}.`, target: m.pseudo };
  },
});

const takeInput = z.strictObject({
  membre: member,
  exemplaire: id('de l’exemplaire, rendu par membre'),
  motif: z.enum(ids(REVOKE_REASONS)).describe(choices(REVOKE_REASONS)),
  precision: z.string().trim().max(200).default('').describe('Obligatoire avec « autre »'),
});

async function takePlan({ membre: ref, exemplaire, motif, precision }: z.output<typeof takeInput>) {
  const mobile = mobileDb();
  const m = await memberOf(mobile, ref);
  const copy = (await loadAccountAlbum(mobile, m.id)).find((c) => c.id === exemplaire);
  if (!copy) throw new ToolError(`@${m.pseudo} n’a pas cet exemplaire.`);
  if (copy.revokedAt)
    throw new ToolError(`Cet exemplaire est déjà retiré, depuis le ${day(copy.revokedAt)}.`);
  const reason = check(composeMotif(REVOKE_REASONS, motif, precision)).motif;
  return {
    m,
    reason,
    what: `${quoted(copy.vignette.name)} (${copy.series.name}, reçue ${day(copy.obtainedAt)})`,
  };
}

const reprendreVignette = defineTool({
  name: 'reprendre_vignette',
  title: 'Reprendre la vignette d’un membre',
  description:
    'Retire un exemplaire de l’album d’un membre. Sa trace reste dans sa fiche, il ne compte plus nulle part.',
  level: 'yes',
  input: takeInput,
  covers: ['utilisateurs/[id]/actions.ts#revokeCopyAction'],
  async preview(args) {
    const { m, reason, what } = await takePlan(args);
    return {
      title: `Reprendre une vignette à @${m.pseudo}`,
      lines: [
        ['Vignette', what],
        ['Motif', reason],
      ],
      warning: 'Un exemplaire repris ne se rend pas : il faudrait en offrir un autre.',
    };
  },
  async run(args) {
    const { m, what } = await takePlan(args);
    must(await revokeCopyAction(args.exemplaire, args.motif, args.precision));
    return { text: `Repris à @${m.pseudo} : ${what}.`, target: m.pseudo };
  },
});

const deleteInput = z.strictObject({
  compte: member.describe('Pseudo, ou identifiant pour un compte sans profil'),
  motif: z.enum(ids(DELETION_REASONS)).describe(choices(DELETION_REASONS)),
  precision: z.string().trim().max(300).default('').describe('Obligatoire avec « autre »'),
});

const supprimerCompte = defineTool({
  name: 'supprimer_compte',
  title: 'Supprimer un compte de l’app',
  description:
    'Supprime un membre ou un profil invité, avec tous ses bentos, ses vignettes et ses commentaires. Pour un compte signalé, préfère bannir, qui envoie le motif à la personne.',
  level: 'click',
  input: deleteInput,
  covers: ['utilisateurs/actions.ts#deleteMobileUser', 'bentos/actions.ts#deleteUserAccount'],
  async preview({ compte, motif, precision }) {
    const { account: a, name } = await accountOf(mobileDb(), compte);
    const { reason } = check(composeReason(motif, precision));
    return {
      title: `Supprimer le compte ${name}`,
      lines: [
        ['Genre', a.profile ? KINDS[a.profile.kind] : 'installation sans profil'],
        ['Inscrit', day(a.createdAt)],
        ['Dernière visite', when(a.lastSeenAt)],
        ['Adresse mail', a.email ?? 'aucune'],
        [
          'Bentos',
          `${a.bentos.length}, dont ${a.bentos.filter((b) => b.published_at).length} en ligne`,
        ],
        ['Vignettes', String(a.collection?.boxes.reduce((n, b) => n + b.copies.length, 0) ?? 0)],
        ['Motif au registre', reason],
      ],
      warning: 'Rien ne se récupère : profil, bentos, album et commentaires disparaissent.',
    };
  },
  async run({ compte, motif, precision }) {
    const { userId, account, name } = await accountOf(mobileDb(), compte);
    must(
      await deleteMobileUser({
        userId,
        reasonId: motif,
        detail: precision,
        hasAuthAccount: account.hasAuth,
      }),
    );
    return { text: `Compte supprimé : ${name}.`, target: name };
  },
});

const supprimerSansProfil = defineTool({
  name: 'supprimer_comptes_sans_profil',
  title: 'Supprimer des installations sans profil',
  description:
    'Supprime des comptes qui n’ont jamais choisi de pseudo, listés par membres avec sans_profil.',
  level: 'click',
  input: z.strictObject({
    ids: z.array(z.guid()).min(1).max(200).describe('Identifiants des installations'),
  }),
  covers: ['utilisateurs/actions.ts#deleteOrphanAccounts'],
  async preview({ ids: wanted }) {
    const { orphans } = await loadUsers(mobileDb());
    const found = orphans.filter((o) => wanted.includes(o.id));
    if (found.length < new Set(wanted).size) {
      throw new ToolError(
        'Une de ces installations a un profil ou n’existe plus : relis la liste avec membres.',
      );
    }
    return {
      title: `Supprimer ${count(found.length, 'installation')} sans profil`,
      lines: [
        ['La plus récente', day(found[0]?.createdAt)],
        ['La plus ancienne', day(found.at(-1)?.createdAt)],
      ],
      warning: 'Une personne qui rouvrirait l’app repartirait de zéro.',
    };
  },
  async run({ ids: wanted }) {
    const { deleted } = must(await deleteOrphanAccounts({ ids: [...new Set(wanted)] }));
    return `${count(deleted, 'installation supprimée', 'installations supprimées')}.`;
  },
});

const bentos = defineTool({
  name: 'bentos',
  title: 'Voir les bentos publiés',
  description:
    'Les bentos en ligne de l’app, coups de cœur d’abord, dans l’ordre où l’app les montre.',
  level: 'read',
  input: z.strictObject({
    recherche: z.string().max(100).optional().describe('Dans le pseudo ou le nom affiché'),
    coups_de_coeur: z.boolean().default(false).describe('Seulement les coups de cœur'),
    limite: limit(40),
  }),
  async run({ recherche, coups_de_coeur, limite }) {
    const rows = await loadPublishedBentos(mobileDb());
    const needle = (recherche ?? '').replace(/^@/, '').toLocaleLowerCase('fr');
    const found = rows.filter(
      (b) =>
        (!coups_de_coeur || b.isFeatured) &&
        `${b.pseudo} ${b.displayName ?? ''}`.toLocaleLowerCase('fr').includes(needle),
    );
    return `${count(found.length, 'bento')}\n${list(
      found,
      (b) =>
        [
          `@${b.pseudo}${b.isPrimary ? '' : ` / ${b.slug}`}`,
          b.displayName && b.displayName !== b.pseudo && quoted(b.displayName, 60),
          b.isFeatured &&
            `coup de cœur${b.featuredOrder === null ? '' : `, ordre ${b.featuredOrder}`}`,
          `publié ${day(b.publishedAt)}`,
          b.id,
        ]
          .filter(Boolean)
          .join(' | '),
      { max: limite },
    )}`;
  },
});

const bento = defineTool({
  name: 'bento',
  title: 'Voir un bento',
  description:
    'Un bento de l’app, brouillon compris, case par case, avec la fiche du catalogue posée dans chacune.',
  level: 'read',
  input: z.strictObject({ id: id('du bento, rendu par bentos ou membre') }),
  async run(args) {
    const { bento: b, pseudo, published, rows } = await sheetOf(args.id);
    return [
      fields([
        ['Membre', `@${pseudo}`],
        [
          'Adresse',
          published ? publicBentoUrl(pseudo, b.slug, b.is_primary) : `${b.slug}, pas en ligne`,
        ],
        ['Publié', b.published_at ? when(b.published_at) : 'non, brouillon'],
        ['Coup de cœur', yesNo(b.is_featured)],
        ['Créé', day(b.created_at)],
      ]),
      '',
      list(
        rows,
        (r) =>
          [
            `${r.categoryLabel} : ${quoted(r.title)}`,
            [r.subtitle, r.year].filter(Boolean).join(', '),
            r.status !== 'validated' && 'pas visible de tous',
            !r.hasImage && 'sans image',
            `fiche ${r.itemId}`,
          ]
            .filter(Boolean)
            .join(' | '),
        { empty: 'Aucune case remplie.' },
      ),
    ].join('\n');
  },
});

async function sheetOf(bentoId: string) {
  const sheet = await loadBentoSheet(mobileDb(), bentoId);
  if (!sheet) throw new ToolError(`Bento introuvable : ${bentoId}`);
  return sheet;
}

const coupDeCoeur = defineTool({
  name: 'coup_de_coeur',
  title: 'Mettre un bento en coup de cœur',
  description:
    'Met un bento publié en avant dans l’app, ou l’en retire. Un ordre plus petit passe devant.',
  level: 'write',
  input: z.strictObject({
    id: id('du bento'),
    actif: z.boolean(),
    ordre: z
      .number()
      .int()
      .min(0)
      .max(999)
      .nullable()
      .optional()
      .describe('null : sans place imposée'),
  }),
  covers: ['bentos/actions.ts#setBentoFeatured'],
  async run({ id: bentoId, actif, ordre }) {
    const { bento: b, pseudo, published } = await sheetOf(bentoId);
    if (actif && !published)
      throw new ToolError('Ce bento est en brouillon : il ne peut pas être mis en avant.');
    if (!actif && !b.is_featured)
      return { text: 'Ce bento n’était pas en coup de cœur.', unchanged: true };
    must(await setBentoFeatured({ bentoId, isFeatured: actif, featuredOrder: ordre ?? null }));
    return {
      text: `Bento de @${pseudo} ${actif ? `en coup de cœur${ordre == null ? '' : `, ordre ${ordre}`}` : 'retiré des coups de cœur'}.`,
      target: pseudo,
      details: { actif, ordre: ordre ?? null },
    };
  },
});

const ajouterBento = defineTool({
  name: 'ajouter_bento',
  title: 'Ajouter un bento à un compte',
  description:
    'Ajoute un bento secondaire, vide et en brouillon, à un compte de l’app. Son adresse est définitive.',
  level: 'write',
  input: z.strictObject({
    membre: member,
    adresse: z.string().trim().min(3).max(40).describe('Minuscules, chiffres et tirets'),
  }),
  covers: ['bentos/actions.ts#addBentoToAccount'],
  async run({ membre: ref, adresse }) {
    const m = await memberOf(mobileDb(), ref);
    const { bentoId } = must(await addBentoToAccount({ userId: m.id, slug: adresse }));
    return {
      text: `Bento « ${adresse} » ajouté à @${m.pseudo}, en brouillon. Identifiant : ${bentoId}`,
      target: m.pseudo,
      details: { adresse },
    };
  },
});

const back = (r: Return) => (r === null ? 'trop tôt' : `${r.back} sur ${r.of}`);

const frequentation = defineTool({
  name: 'frequentation',
  title: 'Voir la fréquentation de l’app',
  description:
    'Qui revient dans l’app : visites par jour et par semaine, retours par mois d’inscription. Des totaux, sans nom.',
  level: 'read',
  input: z.strictObject({
    periode: z.enum(PERIODS.map((p) => p.id) as [PeriodId, ...PeriodId[]]).default('5-semaines'),
  }),
  async run({ periode }) {
    const now = new Date();
    const data = await loadFrequentation(mobileDb(), periode, now);
    const sentence = firstWeekSentence(data.firsts);
    return [
      isStale(data.swept_at, now)
        ? `Attention, le relevé ne tourne plus. Dernier passage : ${when(data.swept_at)}.`
        : `Dernier relevé : ${when(data.swept_at)}.`,
      `Semaines\n${list([...buildWeekBlocks(data)].reverse(), (w) => {
        const days = w.days.filter((d) => !d.future).map((d) => `${d.tick} ${d.came}`);
        return `${w.label} : ${w.members}, ${w.newcomers}, ${w.visits}${periode === '5-semaines' ? ` | venus par jour : ${days.join(', ')}` : ''}`;
      })}`,
      `Revenus, par mois d’inscription\n${list(
        buildReturnRows(data, periode === 'tout'),
        (r) =>
          `${r.label} : ${count(r.arrived, 'inscrit')} | le lendemain ${back(r.nextDay)} | la semaine d’après ${back(r.nextWeek)} | le deuxième mois ${back(r.secondMonth)}`,
      )}`,
      `Premier retour\n${list(
        buildFirstReturns(data.firsts),
        (r) => `${r.label} : ${r.members}${r.note ? ` (${r.note})` : ''}`,
      )}${sentence ? `\n${sentence}` : ''}`,
    ].join('\n\n');
  },
});

export const MEMBRES_TOOLS: readonly ToolDef[] = [
  membres,
  membre,
  bentos,
  bento,
  frequentation,
  modifierMembre,
  compterMembres,
  creerProfilInvite,
  ajouterBento,
  coupDeCoeur,
  codeMembre,
  offrir,
  reprendreVignette,
  supprimerCompte,
  supprimerSansProfil,
];
