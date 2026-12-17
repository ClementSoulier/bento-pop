import 'server-only';
import * as z from 'zod4';
import {
  ACHIEVEMENT_COUNTERS,
  ACHIEVEMENT_COUNTER_META,
  ACHIEVEMENT_POPYS,
  ACHIEVEMENT_TINTS,
  CAPSULE_ODDS,
  CAPSULE_ORIGINS,
  CAPSULE_RARITIES,
} from '@bento-pop/supabase-mobile/bento';
import {
  announceSeriesAction,
  createSeriesAction,
  createVignetteAction,
  deleteSeriesAction,
  deleteVignetteAction,
  moveSeriesAction,
  reorderVignettesAction,
  setSeriesInCapsulesAction,
  setSeriesStatusAction,
  updateSeriesAction,
  updateVignetteAction,
} from '@/app/(protected)/collection/actions';
import {
  activateAchievementAction,
  createAchievementAction,
  deactivateAchievementAction,
  deleteAchievementAction,
  moveAchievementAction,
  updateAchievementAction,
} from '@/app/(protected)/collection/succes/actions';
import {
  ACHIEVEMENT_TEXT_MAX,
  THRESHOLD_MAX,
  deletionBlocker,
  loadAchievement,
  loadAchievements,
  loadAchievementsEnabled,
  type AchievementInput,
  type AchievementRow,
} from '@/lib/achievements';
import {
  CAPSULE_ORIGIN_LABELS,
  capsulePool,
  decimal,
  loadCapsuleActivity,
  loadCapsulesEnabled,
  loadPoolSeries,
  percent,
  poolAlerts,
  poolExclusion,
  thousandCapsules,
} from '@/lib/capsules';
import {
  CONTENT_LABELS,
  RARITY_LABELS,
  SERIES_KINDS,
  SERIES_KIND_LABELS,
  SERIES_SIZE_MAX,
  SERIES_STATUS_LABELS,
  SERIES_TEXT_MAX,
  SOURCE_LABELS,
  VIGNETTE_CONTENTS,
  VIGNETTE_RARITIES,
  VIGNETTE_TEXT_MAX,
  effectiveStatus,
  frenchList,
  isImageContent,
  loadCollectionEnabled,
  loadCollectionStats,
  loadSeries,
  loadSeriesList,
  loadVignettesById,
  publishBlockers,
  quoteMeta,
  seriesActions,
  shareText,
  vignetteInputOf,
  vignetteMissing,
  type SeriesAction,
  type SeriesInput,
  type SeriesRow,
  type VignetteInput,
  type VignetteRow,
} from '@/lib/collection';
import { collectionSeriesText } from '@/lib/push/content';
import { seriesAudience } from '@/lib/push/pipeline';
import { createPushRuntime } from '@/lib/push/runtime';
import { adminUrl } from '../config';
import { count, day, fields, fromParis, list, patch, quoted, when, yesNo } from '../format';
import type { ImageUseId } from '../image-uses';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { resolveImage } from '../uploads';
import type { Deletion } from './deletions';
import { id, image, mobileDb, needOne, parisTime } from './input';

/**
 * La collection de l'app : des boîtes (« séries » au back-office) de 1 à 9 vignettes, les
 * capsules qui les donnent, et les succès.
 */

/** « nom : « A » → « B » », seulement pour ce qui change. Sert aux rubriques voisines. */
export function changes(
  rows: readonly (readonly [label: string, before: string | null, after: string | null])[],
): string[] {
  return rows
    .filter(([, before, after]) => (before || null) !== (after || null))
    .map(([label, before, after]) => `${label} : ${before || 'rien'} → ${after || 'rien'}`);
}

const said = (text: string) => (text ? quoted(text) : '');
const tint = z.enum(ACHIEVEMENT_TINTS);
const popy = z
  .enum(ACHIEVEMENT_POPYS)
  .describe('Humeur de la mascotte : fille est le bisou, gene est gêné, nani est surpris');

// ─── Les boîtes ──────────────────────────────────────────────────────────

// Les suppressions passent un identifiant libre : la base refuserait sa forme par une panne.
const isGuid = (value: string) => z.guid().safeParse(value).success;

async function boxOf(boxId: string) {
  const box = isGuid(boxId) ? await loadSeries(mobileDb(), boxId) : null;
  if (!box) throw new ToolError(`Boîte introuvable : ${boxId}`);
  return box;
}

async function vignetteOf(vignetteId: string) {
  const found =
    isGuid(vignetteId) && (await loadVignettesById(mobileDb(), [vignetteId])).get(vignetteId);
  if (!found) throw new ToolError(`Vignette introuvable : ${vignetteId}`);
  return found;
}

function statusText(s: SeriesRow): string {
  const status = effectiveStatus(s);
  return status === 'scheduled'
    ? `programmée pour ${when(s.publishAt)}`
    : SERIES_STATUS_LABELS[status].toLocaleLowerCase('fr');
}

const collection = defineTool({
  name: 'collection',
  title: 'Voir la collection de vignettes',
  description:
    'Les boîtes de vignettes de l’app, dans l’ordre de l’album, avec leur statut, et les chiffres de la collection.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const db = mobileDb();
    const [on, { rows, keptMembers }, stats] = await Promise.all([
      loadCollectionEnabled(db),
      loadSeriesList(db),
      loadCollectionStats(db),
    ]);
    const bySource = Object.entries(stats.bySource).filter(([, n]) => n > 0);
    return [
      fields([
        ['Collection dans l’app', on ? 'allumée' : 'éteinte, les membres ne la voient pas'],
        ['Boîtes', `${count(stats.released, 'sortie')}, ${count(stats.drafts, 'brouillon')}`],
        [
          'Vignettes données',
          count(stats.copies, 'exemplaire') +
            (bySource.length
              ? ` (${bySource.map(([s, n]) => `${SOURCE_LABELS[s as keyof typeof SOURCE_LABELS]} ${n}`).join(', ')})`
              : ''),
        ],
        ['Membres qui collectionnent', shareText(stats.collectors, stats.keptMembers)],
        ['Boîtes complétées', stats.completeBoxes],
      ]),
      '',
      'Dans l’ordre de l’album',
      list(
        rows,
        (s) =>
          [
            quoted(s.name),
            SERIES_KIND_LABELS[s.kind],
            statusText(s),
            `${count(s.size, 'vignette')}${s.incomplete ? `, ${count(s.incomplete, 'incomplète')}` : ''}`,
            s.inCapsules ? 'dans les capsules' : null,
            s.announcedAt ? 'annoncée' : null,
            s.copies ? count(s.copies, 'exemplaire') : null,
            s.completedBy ? `complétée par ${shareText(s.completedBy, keptMembers)}` : null,
            s.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { empty: 'Aucune boîte.', max: 200 },
      ),
    ].join('\n');
  },
});

function vignetteText(v: VignetteRow): string {
  const missing = vignetteMissing(v);
  return [
    `${v.number}. ${quoted(v.name)} | ${RARITY_LABELS[v.rarity]} | ${CONTENT_LABELS[v.content]}${v.popy ? ` (${v.popy})` : ''} | teinte ${v.tint} | ${count(v.copies, 'exemplaire')} | ${v.id}`,
    missing.length ? `Il manque ${frenchList(missing)}` : null,
    v.quoteText &&
      `Réplique : ${quoted(v.quoteText)} ${quoteMeta(v.quoteEpisode, v.quoteDate) ?? ''}`.trimEnd(),
    v.provenance && `Provenance : ${quoted(v.provenance)}`,
    v.backText && `Dos : ${quoted(v.backText)}`,
    v.imageUrl && `Image : ${v.imageUrl}`,
    v.isGuest &&
      (v.guestConsentAt || v.guestConsentNote
        ? `Invité : accord du ${day(v.guestConsentAt)}, trace ${quoted(v.guestConsentNote)}`
        : 'Invité, sans accord noté'),
  ]
    .filter(Boolean)
    .join('\n   ');
}

const boite = defineTool({
  name: 'boite',
  title: 'Voir une boîte de vignettes',
  description:
    'Une boîte de la collection : sa fiche, ses vignettes case par case, et ce qui manque pour la publier.',
  level: 'read',
  input: z.strictObject({ id: id('de la boîte') }),
  async run(args) {
    const { series: s, vignettes } = await boxOf(args.id);
    const blockers = effectiveStatus(s) === 'draft' ? publishBlockers(vignettes) : [];
    return [
      fields([
        ['Nom', quoted(s.name)],
        ['Présentation', s.intro && quoted(s.intro)],
        ['Type', `${SERIES_KIND_LABELS[s.kind]} (${s.kind})`],
        ['Statut', statusText(s)],
        ['Dans les capsules', s.kind === 'permanent' ? yesNo(s.inCapsules) : null],
        ['Annoncée', s.announcedAt ? when(s.announcedAt) : 'non'],
        ['Teinte', s.tint],
        ['Couverture', s.coverUrl ?? 'aucune'],
        ['Identifiant', s.id],
        ['Page', `${adminUrl()}/collection/series/${s.id}`],
      ]),
      '',
      vignettes.map(vignetteText).join('\n') || 'Aucune vignette.',
      ...(blockers.length ? ['', 'Avant de publier', list(blockers, (b) => b)] : []),
    ].join('\n');
  },
});

const capsules = defineTool({
  name: 'capsules',
  title: 'Voir les capsules',
  description:
    'Les capsules de l’app : boîtes en jeu, chances par rareté et par vignette, capsules données et ouvertes ces deux semaines. Une boîte y entre par enregistrer_boite.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const db = mobileDb();
    const now = new Date();
    const [collectionOn, capsulesOn, series, activity] = await Promise.all([
      loadCollectionEnabled(db),
      loadCapsulesEnabled(db),
      loadPoolSeries(db),
      loadCapsuleActivity(db, now),
    ]);
    const pool = capsulePool(series, now);
    const thousand = thousandCapsules(pool);
    return [
      fields([
        [
          'Capsules',
          capsulesOn
            ? collectionOn
              ? 'ouvertes'
              : 'allumées, mais la collection est éteinte'
            : 'éteintes',
        ],
        ['Vignettes en jeu', pool.vignettes.length],
      ]),
      ...poolAlerts(pool.counts),
      '',
      'Les chances, fixées dans le code',
      list(
        CAPSULE_RARITIES,
        (r) =>
          `${RARITY_LABELS[r]} : ${percent(CAPSULE_ODDS[r])}, ${count(pool.counts[r], 'vignette')} en jeu, ${thousand.byRarity[r]} sur 1 000 capsules`,
      ),
      '',
      'Les boîtes permanentes',
      list(
        series.filter((s) => s.kind === 'permanent'),
        (s) => `${quoted(s.name)} | ${poolExclusion(s, now) ?? 'en jeu'} | ${s.id}`,
        { empty: 'Aucune boîte permanente.' },
      ),
      '',
      'Vignette par vignette, sur 1 000 capsules',
      list(
        thousand.rows,
        (v) =>
          `${quoted(v.name)} (${quoted(v.seriesName)}, ${RARITY_LABELS[v.rarity]}) : ${decimal(v.outOf)}`,
        { empty: 'Aucune vignette en jeu.', max: 200 },
      ),
      '',
      'Capsules données et ouvertes',
      list(CAPSULE_ORIGINS, (o) => {
        const { thisWeek, lastWeek, waiting } = activity.byOrigin[o];
        return `${CAPSULE_ORIGIN_LABELS[o]} : ${thisWeek.given} et ${thisWeek.opened} cette semaine, ${lastWeek.given} et ${lastWeek.opened} la précédente, ${waiting} en attente`;
      }),
    ].join('\n');
  },
});

const enregistrerBoite = defineTool({
  name: 'enregistrer_boite',
  title: 'Créer ou modifier une boîte de vignettes',
  description:
    'Sans id, crée une boîte en brouillon, permanente et jaune si rien n’est dit. Avec id, change les champs donnés, aussitôt visibles si la boîte est sortie. Une chaîne vide efface la présentation ou la couverture.',
  level: 'write',
  input: z.strictObject({
    id: id('de la boîte').optional(),
    nom: z.string().trim().min(1).max(SERIES_TEXT_MAX.name).optional(),
    presentation: z.string().trim().max(SERIES_TEXT_MAX.intro).optional(),
    type: z
      .enum(SERIES_KINDS)
      .optional()
      .describe('event : un salon ou un live, la seule à porter des légendaires'),
    teinte: tint.optional().describe('Le couvercle d’une boîte sans couverture'),
    couverture: image.optional(),
    dans_les_capsules: z
      .boolean()
      .optional()
      .describe(
        'Boîte permanente seulement : ses vignettes sortent des capsules dès qu’elle est publiée',
      ),
  }),
  covers: [
    'collection/actions.ts#createSeriesAction',
    'collection/actions.ts#updateSeriesAction',
    'collection/actions.ts#setSeriesInCapsulesAction',
  ],
  async run({ id: boxId, nom, presentation, type, teinte, couverture, dans_les_capsules }) {
    needOne({ nom, presentation, type, teinte, couverture, dans_les_capsules });
    const s = boxId ? (await boxOf(boxId)).series : null;
    if (!s && !nom) throw new ToolError('Pour créer une boîte, donne son nom.');
    const before: SeriesInput = {
      name: s?.name ?? '',
      intro: s?.intro ?? '',
      kind: s?.kind ?? 'permanent',
      tint: s?.tint ?? 'yolk',
      coverUrl: s?.coverUrl ?? '',
    };
    const after = patch(before, {
      name: nom,
      intro: presentation,
      kind: type,
      tint: teinte,
      coverUrl: couverture && (await resolveImage(couverture, ['couverture_boite'])).url,
    });
    if (dans_les_capsules && after.kind !== 'permanent') {
      throw new ToolError('Seule une boîte permanente entre dans les capsules.');
    }

    if (!s) {
      const newId = must(await createSeriesAction(after)).value;
      if (dans_les_capsules) must(await setSeriesInCapsulesAction(newId, true));
      return {
        text: `Boîte créée, en brouillon : ${quoted(after.name)} (${SERIES_KIND_LABELS[after.kind as SeriesRow['kind']]}${dans_les_capsules ? ', dans les capsules dès sa sortie' : ''}). Identifiant : ${newId}\nAjoute ses vignettes, de 1 à ${SERIES_SIZE_MAX}, avec enregistrer_vignette.`,
        target: after.name,
      };
    }
    const capsulesChange = dans_les_capsules !== undefined && dans_les_capsules !== s.inCapsules;
    // Une boîte sort des capsules avant de changer de type, et y entre après.
    if (capsulesChange && !dans_les_capsules) must(await setSeriesInCapsulesAction(s.id, false));
    const done = changes([
      ['nom', said(before.name), said(after.name)],
      ['présentation', said(before.intro), said(after.intro)],
      ['type', before.kind, after.kind],
      ['teinte', before.tint, after.tint],
      ['couverture', before.coverUrl, after.coverUrl],
    ]);
    if (done.length) must(await updateSeriesAction(s.id, after));
    if (capsulesChange && dans_les_capsules) must(await setSeriesInCapsulesAction(s.id, true));
    if (capsulesChange) done.push(`dans les capsules : ${yesNo(dans_les_capsules!)}`);
    return {
      text: done.length
        ? `Boîte ${quoted(after.name)} modifiée\n${list(done, (c) => c)}`
        : 'Rien n’a changé : la boîte avait déjà ces valeurs.',
      unchanged: done.length === 0,
      target: after.name,
    };
  },
});

const IMAGE_USES: Record<string, ImageUseId> = {
  cutout: 'vignette_detouree',
  full: 'vignette_photo',
  wide: 'vignette_image',
};

const enregistrerVignette = defineTool({
  name: 'enregistrer_vignette',
  title: 'Créer ou modifier une vignette',
  description:
    'Avec boite, ajoute une vignette au bout d’une boîte en brouillon : courante et jaune si rien n’est dit. Avec id, change les champs donnés, aussitôt visibles si la boîte est sortie. Une chaîne vide efface un texte.',
  level: 'write',
  input: z.strictObject({
    id: id('de la vignette à modifier').optional(),
    boite: id('de la boîte où l’ajouter').optional(),
    nom: z
      .string()
      .trim()
      .min(1)
      .max(VIGNETTE_TEXT_MAX.name)
      .optional()
      .describe('Deux lignes au plus sur l’étiquette : une vingtaine de signes est sûre'),
    contenu: z
      .enum(VIGNETTE_CONTENTS)
      .optional()
      .describe(
        'popy : la mascotte ; cutout : photo détourée ; full : photo pleine ; wide : image 16:9 ; quote : réplique',
      ),
    popy: popy.optional(),
    image: image.optional(),
    replique: z.string().trim().max(VIGNETTE_TEXT_MAX.quoteText).optional(),
    replique_episode: z
      .string()
      .trim()
      .max(VIGNETTE_TEXT_MAX.quoteEpisode)
      .optional()
      .describe('Par exemple « Ép. 138 »'),
    replique_date: z
      .union([z.iso.date(), z.literal('')])
      .optional()
      .describe('AAAA-MM-JJ'),
    teinte: tint.optional(),
    rarete: z
      .enum(VIGNETTE_RARITIES)
      .optional()
      .describe(
        'Figée dès qu’un membre a la vignette. legendary : boîtes event seulement, jamais échangeable',
      ),
    provenance: z
      .string()
      .trim()
      .max(VIGNETTE_TEXT_MAX.provenance)
      .optional()
      .describe('Où la trouver, écrit sur la case vide'),
    dos: z.string().trim().max(VIGNETTE_TEXT_MAX.backText).optional().describe('Le texte du dos'),
    invite: z
      .boolean()
      .optional()
      .describe('Montre un invité : sa boîte ne se publie qu’avec son accord écrit'),
    accord_date: z
      .union([z.iso.date(), z.literal('')])
      .optional()
      .describe('Date de l’accord de l’invité, AAAA-MM-JJ'),
    accord_trace: z
      .string()
      .trim()
      .max(VIGNETTE_TEXT_MAX.guestConsentNote)
      .optional()
      .describe('Où est l’accord écrit. Jamais inventé.'),
  }),
  covers: [
    'collection/actions.ts#createVignetteAction',
    'collection/actions.ts#updateVignetteAction',
  ],
  async run({ id: vignetteId, boite: boxId, ...given }) {
    needOne(given);
    if (Boolean(vignetteId) === Boolean(boxId)) {
      throw new ToolError('Donne boite pour ajouter une vignette, ou id pour en modifier une.');
    }
    const found = vignetteId ? await vignetteOf(vignetteId) : null;
    const { series } = found ?? (await boxOf(boxId!));
    const before = vignetteInputOf(found ? found.vignette : null, series.kind);
    if (!found && (!given.nom || !given.contenu)) {
      throw new ToolError('Pour ajouter une vignette, donne au moins son nom et son contenu.');
    }
    const content = given.contenu ?? before.content;
    if (given.image && !isImageContent(content)) {
      throw new ToolError('Une image demande le contenu cutout, full ou wide.');
    }
    const after: VignetteInput = patch(before, {
      name: given.nom,
      content,
      popy: given.popy,
      // Une image est recadrée pour un seul contenu : en changer demande la sienne.
      imageUrl: given.image
        ? (await resolveImage(given.image, [IMAGE_USES[content]!])).url
        : (given.image ?? (content === before.content ? undefined : '')),
      quoteText: given.replique,
      quoteEpisode: given.replique_episode,
      quoteDate: given.replique_date,
      tint: given.teinte,
      rarity: given.rarete,
      provenance: given.provenance,
      backText: given.dos,
      isGuest: given.invite,
      guestConsentAt: given.accord_date,
      guestConsentNote: given.accord_trace,
    });
    const unseen = [
      given.popy && content !== 'popy' && 'popy',
      (given.replique || given.replique_episode || given.replique_date) &&
        content !== 'quote' &&
        'la réplique',
      (given.accord_date || given.accord_trace) && !after.isGuest && 'l’accord',
    ].filter((x): x is string => Boolean(x));
    if (unseen.length) {
      throw new ToolError(
        `Sans effet sur cette vignette : ${frenchList(unseen)}. La Popy va avec le contenu popy, la réplique avec quote, l’accord avec invite.`,
      );
    }

    const done = changes([
      ['nom', said(before.name), said(after.name)],
      ['contenu', before.content, after.content],
      ['Popy', before.popy, after.popy],
      ['image', before.imageUrl, after.imageUrl],
      ['réplique', said(before.quoteText), said(after.quoteText)],
      ['épisode', said(before.quoteEpisode), said(after.quoteEpisode)],
      ['date de la réplique', before.quoteDate, after.quoteDate],
      ['teinte', before.tint, after.tint],
      ['rareté', before.rarity, after.rarity],
      ['provenance', said(before.provenance), said(after.provenance)],
      ['dos', said(before.backText), said(after.backText)],
      ['invité', yesNo(before.isGuest), yesNo(after.isGuest)],
      ['date de l’accord', before.guestConsentAt, after.guestConsentAt],
      ['trace de l’accord', said(before.guestConsentNote), said(after.guestConsentNote)],
    ]);
    if (found && done.length === 0) {
      return { text: 'Rien n’a changé : la vignette avait déjà ces valeurs.', unchanged: true };
    }
    let savedId = vignetteId;
    if (found) must(await updateVignetteAction(found.vignette.id, after));
    else savedId = must(await createVignetteAction(series.id, after)).value;
    const saved = await vignetteOf(savedId!);
    const missing = vignetteMissing(saved.vignette);
    const page = `${adminUrl()}/collection/series/${series.id}/vignettes/${savedId}`;
    return {
      text: [
        found
          ? `Vignette ${quoted(after.name)} modifiée, dans ${quoted(series.name)}\n${list(done, (c) => c)}`
          : `Vignette ajoutée, case ${saved.vignette.number} de ${quoted(series.name)} : ${quoted(after.name)} (${RARITY_LABELS[saved.vignette.rarity]}). Identifiant : ${savedId}`,
        ...(missing.length ? [`Il manque ${frenchList(missing)} pour publier la boîte.`] : []),
        // L'écran mesure l'étiquette et refuse un nom trop large : ici, rien ne la mesure.
        ...(after.name !== before.name && after.name.length > 20
          ? [`Nom long : à vérifier à l’œil sur ${page}, il doit tenir sur deux lignes.`]
          : []),
      ].join('\n'),
      target: after.name,
    };
  },
});

const rangerBoite = defineTool({
  name: 'ranger_boite',
  title: 'Ranger la collection',
  description:
    'Change la place d’une boîte dans l’album, ou l’ordre de ses vignettes. Visible aussitôt dans l’app.',
  level: 'write',
  input: z.strictObject({
    id: id('de la boîte'),
    place: z.number().int().min(1).max(500).optional().describe('Sa place dans l’album, 1 en haut'),
    vignettes: z
      .array(z.guid())
      .min(1)
      .max(SERIES_SIZE_MAX)
      .optional()
      .describe('Toutes ses vignettes, dans le nouvel ordre'),
  }),
  covers: [
    'collection/actions.ts#moveSeriesAction',
    'collection/actions.ts#reorderVignettesAction',
  ],
  async run({ id: boxId, place, vignettes }) {
    needOne({ place, vignettes });
    const { series, vignettes: current } = await boxOf(boxId);
    if (
      vignettes &&
      [...vignettes].sort().join() !==
        current
          .map((v) => v.id)
          .sort()
          .join()
    ) {
      throw new ToolError(
        `Donne les ${count(current.length, 'vignette')} de cette boîte, chacune une fois. L’outil boite les liste.`,
      );
    }
    const album = (await loadSeriesList(mobileDb())).rows;
    const from = album.findIndex((s) => s.id === boxId) + 1;
    const to = Math.min(place ?? from, album.length);
    const reorder = vignettes?.some((v, i) => v !== current[i]?.id) ? vignettes : null;
    if (to === from && !reorder) {
      return { text: 'Rien n’a changé : elle est déjà rangée ainsi.', unchanged: true };
    }

    for (let step = from; step !== to; step += to < from ? -1 : 1) {
      must(await moveSeriesAction(boxId, to < from ? 'up' : 'down'));
    }
    if (reorder) must(await reorderVignettesAction(boxId, reorder));
    const names = new Map(current.map((v) => [v.id, v.name]));
    return {
      text: [
        `Boîte ${quoted(series.name)} rangée`,
        ...(to === from ? [] : [`- place dans l’album : ${from} → ${to}`]),
        ...(reorder
          ? [
              `- vignettes : ${reorder.map((v, i) => `${i + 1}. ${quoted(names.get(v))}`).join(', ')}`,
            ]
          : []),
      ].join('\n'),
      target: series.name,
    };
  },
});

const STATUS_GESTURES = {
  publier: 'publish',
  programmer: 'schedule',
  brouillon: 'draft',
  retirer: 'retire',
  republier: 'republish',
} as const satisfies Record<string, SeriesAction>;
type StatusGesture = keyof typeof STATUS_GESTURES;

const publierBoite = defineTool({
  name: 'publier_boite',
  title: 'Publier, programmer ou retirer une boîte',
  description:
    'Change le statut d’une boîte de vignettes. Sortie, elle ne gagne ni ne perd plus de case, et ses vignettes peuvent se gagner ; retirée, ceux qui l’ont la gardent. Personne n’est prévenu : voir annoncer_boite.',
  level: 'write',
  input: z.strictObject({
    id: id('de la boîte'),
    geste: z.enum(Object.keys(STATUS_GESTURES) as [StatusGesture, ...StatusGesture[]]),
    sortie: parisTime('Pour programmer : date et heure de sortie').optional(),
  }),
  covers: ['collection/actions.ts#setSeriesStatusAction'],
  async run({ id: boxId, geste, sortie }) {
    const { series, vignettes } = await boxOf(boxId);
    if ((geste === 'programmer') !== Boolean(sortie)) {
      throw new ToolError('La date de sortie va avec le geste programmer, et lui seul.');
    }
    const possible = seriesActions(
      series,
      vignettes.reduce((n, v) => n + v.copies, 0),
    );
    if (!possible.includes(STATUS_GESTURES[geste])) {
      const names = (Object.keys(STATUS_GESTURES) as StatusGesture[]).filter((g) =>
        possible.includes(STATUS_GESTURES[g]),
      );
      throw new ToolError(
        `Cette boîte est ${statusText(series)}. Gestes possibles : ${names.join(', ')}.`,
      );
    }
    const at = sortie && fromParis(sortie);
    must(await setSeriesStatusAction(boxId, STATUS_GESTURES[geste], at || undefined));
    const { series: after } = await boxOf(boxId);
    return {
      text: [
        `Boîte ${quoted(series.name)} : ${statusText(series)} → ${statusText(after)}.`,
        ...(geste === 'publier' && !(await loadCollectionEnabled(mobileDb()))
          ? ['La collection est éteinte : les membres ne la voient pas encore.']
          : []),
      ].join('\n'),
      target: series.name,
    };
  },
});

const annoncerBoite = defineTool({
  name: 'annoncer_boite',
  title: 'Annoncer une boîte par notification',
  description:
    'Envoie une notification aux membres pour une boîte sortie. Une seule fois par boîte.',
  level: 'yes',
  input: z.strictObject({ id: id('de la boîte') }),
  covers: ['collection/actions.ts#announceSeriesAction'],
  async preview({ id: boxId }) {
    const { series } = await boxOf(boxId);
    if (!(await loadCollectionEnabled(mobileDb()))) {
      throw new ToolError(
        'La collection est éteinte dans l’app : l’annonce mènerait à un écran que les membres ne voient pas.',
      );
    }
    if (effectiveStatus(series) !== 'published') {
      throw new ToolError(
        `Cette boîte est ${statusText(series)} : elle s’annonce une fois publiée.`,
      );
    }
    if (series.announcedAt)
      throw new ToolError(
        `Déjà annoncée ${when(series.announcedAt)} : une boîte s’annonce une fois.`,
      );
    const runtime = createPushRuntime();
    const devices = runtime ? (await seriesAudience(runtime, new Date())).length : 0;
    if (devices === 0) {
      throw new ToolError(
        'Aucun appareil d’une app 2.5 ou plus n’accepte les nouveautés : l’annonce ne partirait vers personne.',
      );
    }
    const { title, body } = collectionSeriesText(series.name, series.inCapsules);
    return {
      title: `Annoncer la boîte ${quoted(series.name)}`,
      lines: [
        ['Notification', `${title} / ${body}`],
        ['Destinataires', `${count(devices, 'appareil')}, ceux qui acceptent les nouveautés`],
      ],
      warning: 'Elle part tout de suite, une seule fois par boîte, et ne se rattrape pas.',
    };
  },
  async run({ id: boxId }) {
    const { series } = await boxOf(boxId);
    const { recipients, accepted } = must(await announceSeriesAction(boxId)).value;
    return {
      text: `Boîte ${quoted(series.name)} annoncée : envoyée à ${count(recipients, 'appareil')}, ${count(accepted, 'acceptée')}.`,
      target: series.name,
    };
  },
});

// ─── Les succès ──────────────────────────────────────────────────────────

const counterText = (a: Pick<AchievementRow, 'counter' | 'threshold'>) =>
  `${a.threshold.toLocaleString('fr-FR')} × ${ACHIEVEMENT_COUNTER_META[a.counter].label}`;

async function achievementOf(key: string): Promise<AchievementRow> {
  const row = await loadAchievement(mobileDb(), key);
  if (!row) throw new ToolError(`Succès introuvable : ${key}. L’outil succes liste leurs clés.`);
  return row;
}

const succes = defineTool({
  name: 'succes',
  title: 'Voir les succès',
  description:
    'Les succès que les membres de l’app débloquent. Avec cle : un seul, avec tous ses textes.',
  level: 'read',
  input: z.strictObject({ cle: z.string().max(40).optional().describe('Clé du succès') }),
  async run({ cle }) {
    if (cle) {
      const a = await achievementOf(cle);
      return fields([
        ['Titre', quoted(a.title)],
        ['Statut', a.active ? 'actif' : 'inactif'],
        ['Se débloque à', `${counterText(a)} (${a.counter})`],
        ['Obtenu par', count(a.holders, 'compte')],
        ['Règle', quoted(a.rule)],
        ['Récompense', quoted(a.reward)],
        ['Conseil', quoted(a.tip)],
        ['Notification', `${quoted(a.pushTitle)} / ${quoted(a.pushBody)}`],
        ['Médaille', `Popy ${a.popy}, teinte ${a.tint}`],
        ['Clé', a.key],
      ]);
    }
    const db = mobileDb();
    const [on, rows] = await Promise.all([loadAchievementsEnabled(db), loadAchievements(db)]);
    return [
      `Succès ${on ? 'allumés' : 'éteints'} dans l’app, ${count(rows.length, 'succès', 'succès')}, dans l’ordre`,
      list(
        rows,
        (a) =>
          `${quoted(a.title)} | ${a.active ? 'actif' : 'inactif'} | ${counterText(a)} | ${count(a.holders, 'compte')} | ${a.key}`,
        { max: 200 },
      ),
    ].join('\n');
  },
});

const text = (max: number) => z.string().trim().min(1).max(max).optional();

const enregistrerSucces = defineTool({
  name: 'enregistrer_succes',
  title: 'Créer ou modifier un succès',
  description:
    'Sans cle, crée un succès, inactif : tous les champs sauf place sont demandés. Avec cle, change les champs donnés ; le compteur et le seuil se figent dès qu’un membre l’a.',
  level: 'write',
  input: z.strictObject({
    cle: z.string().max(40).optional().describe('Clé du succès à modifier'),
    titre: text(ACHIEVEMENT_TEXT_MAX.title),
    compteur: z
      .enum(ACHIEVEMENT_COUNTERS)
      .optional()
      .describe(
        `Ce qu’il compte. ${ACHIEVEMENT_COUNTERS.map((c) => `${c} : ${ACHIEVEMENT_COUNTER_META[c].label}`).join(' ; ')}`,
      ),
    seuil: z.number().int().min(1).max(THRESHOLD_MAX).optional(),
    regle: text(ACHIEVEMENT_TEXT_MAX.rule),
    recompense: text(ACHIEVEMENT_TEXT_MAX.reward).describe('Le mot affiché une fois débloqué'),
    conseil: text(ACHIEVEMENT_TEXT_MAX.tip),
    notification_titre: text(ACHIEVEMENT_TEXT_MAX.pushTitle),
    notification_texte: text(ACHIEVEMENT_TEXT_MAX.pushBody),
    popy: popy.optional(),
    teinte: tint.optional(),
    place: z
      .number()
      .int()
      .min(1)
      .max(500)
      .optional()
      .describe('Sa place dans la liste, 1 en haut'),
  }),
  covers: [
    'collection/succes/actions.ts#createAchievementAction',
    'collection/succes/actions.ts#updateAchievementAction',
    'collection/succes/actions.ts#moveAchievementAction',
  ],
  async run({ cle, place, ...given }) {
    needOne({ place, ...given });
    const current = cle ? await achievementOf(cle) : null;
    const before: AchievementInput = {
      counter: current?.counter ?? '',
      threshold: current?.threshold ?? '',
      title: current?.title ?? '',
      rule: current?.rule ?? '',
      reward: current?.reward ?? '',
      tip: current?.tip ?? '',
      pushTitle: current?.pushTitle ?? '',
      pushBody: current?.pushBody ?? '',
      popy: current?.popy ?? '',
      tint: current?.tint ?? '',
    };
    const after = patch(before, {
      counter: given.compteur,
      threshold: given.seuil,
      title: given.titre,
      rule: given.regle,
      reward: given.recompense,
      tip: given.conseil,
      pushTitle: given.notification_titre,
      pushBody: given.notification_texte,
      popy: given.popy,
      tint: given.teinte,
    });
    const done = changes([
      ['titre', said(before.title), said(after.title)],
      ['compteur', before.counter, after.counter],
      ['seuil', String(before.threshold), String(after.threshold)],
      ['règle', said(before.rule), said(after.rule)],
      ['récompense', said(before.reward), said(after.reward)],
      ['conseil', said(before.tip), said(after.tip)],
      ['titre de la notification', said(before.pushTitle), said(after.pushTitle)],
      ['texte de la notification', said(before.pushBody), said(after.pushBody)],
      ['Popy', before.popy, after.popy],
      ['teinte', before.tint, after.tint],
    ]);
    let key = cle;
    if (!current) key = must(await createAchievementAction(after)).value;
    else if (done.length) must(await updateAchievementAction(current.key, after));

    if (place !== undefined) {
      const rows = await loadAchievements(mobileDb());
      const from = rows.findIndex((a) => a.key === key) + 1;
      const to = Math.min(place, rows.length);
      for (let step = from; step !== to; step += to < from ? -1 : 1) {
        must(await moveAchievementAction(key!, to < from ? 'up' : 'down'));
      }
      if (to !== from) done.push(`place : ${from} → ${to}`);
    }
    return {
      text: !current
        ? `Succès créé, inactif : ${quoted(after.title)}. Clé : ${key}\nPersonne ne le voit avant activer_succes.`
        : done.length
          ? `Succès ${quoted(after.title)} modifié\n${list(done, (c) => c)}`
          : 'Rien n’a changé : le succès avait déjà ces valeurs.',
      unchanged: Boolean(current) && done.length === 0,
      target: after.title,
    };
  },
});

const activerSucces = defineTool({
  name: 'activer_succes',
  title: 'Activer ou désactiver un succès',
  description:
    'Activé, il entre dans l’app et s’accorde aussitôt, sans notification, aux membres qui le méritent déjà. Désactivé, ceux qui l’ont le gardent.',
  level: 'write',
  input: z.strictObject({
    cle: z.string().max(40).describe('Clé du succès'),
    actif: z.boolean(),
  }),
  covers: [
    'collection/succes/actions.ts#activateAchievementAction',
    'collection/succes/actions.ts#deactivateAchievementAction',
  ],
  async run({ cle, actif }) {
    const a = await achievementOf(cle);
    if (a.active === actif) {
      return {
        text: `Rien n’a changé : ${quoted(a.title)} est déjà ${actif ? 'actif' : 'inactif'}.`,
        unchanged: true,
      };
    }
    const holders = must(
      await (actif ? activateAchievementAction(cle) : deactivateAchievementAction(cle)),
    ).value;
    return {
      text: actif
        ? `Succès ${quoted(a.title)} activé, accordé à ${count(holders, 'membre')}.`
        : `Succès ${quoted(a.title)} désactivé. ${holders ? `${count(holders, 'membre le garde', 'membres le gardent')}.` : 'Personne ne l’avait.'}`,
      target: a.title,
    };
  },
});

export const COLLECTION_TOOLS: readonly ToolDef[] = [
  collection,
  boite,
  capsules,
  succes,
  enregistrerBoite,
  enregistrerVignette,
  rangerBoite,
  publierBoite,
  annoncerBoite,
  enregistrerSucces,
  activerSucces,
];

export const COLLECTION_DELETIONS: Record<string, Deletion> = {
  boite: {
    label: 'une boîte de vignettes en brouillon',
    covers: ['collection/actions.ts#deleteSeriesAction'],
    async preview(boxId) {
      const { series, vignettes } = await boxOf(boxId);
      if (series.status !== 'draft') {
        throw new ToolError(
          `Cette boîte est ${statusText(series)} : seul un brouillon se supprime. Une boîte sortie se retire avec publier_boite.`,
        );
      }
      return {
        title: `Supprimer la boîte ${quoted(series.name)}`,
        lines: [
          [
            'Vignettes supprimées avec elle',
            vignettes.map((v) => quoted(v.name)).join(', ') || 'aucune',
          ],
        ],
      };
    },
    async run(boxId) {
      const { series } = await boxOf(boxId);
      must(await deleteSeriesAction(boxId));
      return { text: `Boîte supprimée : ${quoted(series.name)}`, target: series.name };
    },
  },
  vignette: {
    label: 'une vignette d’une boîte en brouillon',
    covers: ['collection/actions.ts#deleteVignetteAction'],
    async preview(vignetteId) {
      const found = await vignetteOf(vignetteId);
      if (found.series.status !== 'draft') {
        throw new ToolError(
          `Sa boîte est ${statusText(found.series)} : une vignette ne se retire que d’un brouillon.`,
        );
      }
      return {
        title: `Supprimer la vignette ${quoted(found.vignette.name)}`,
        lines: [
          ['Boîte', quoted(found.series.name)],
          ['Case', `${found.vignette.number} sur ${found.size}, les suivantes se resserrent`],
        ],
      };
    },
    async run(vignetteId) {
      const { name } = (await vignetteOf(vignetteId)).vignette;
      must(await deleteVignetteAction(vignetteId));
      return { text: `Vignette supprimée : ${quoted(name)}`, target: name };
    },
  },
  succes: {
    label: 'un succès de l’app, inactif et que personne n’a (id : sa clé)',
    covers: ['collection/succes/actions.ts#deleteAchievementAction'],
    async preview(key) {
      const a = await achievementOf(key);
      const blocker = deletionBlocker(a);
      if (blocker) throw new ToolError(blocker);
      return {
        title: `Supprimer le succès ${quoted(a.title)}`,
        lines: [
          ['Se débloque à', counterText(a)],
          ['Règle', quoted(a.rule)],
        ],
      };
    },
    async run(key) {
      const a = await achievementOf(key);
      must(await deleteAchievementAction(key));
      return { text: `Succès supprimé : ${quoted(a.title)}`, target: a.title };
    },
  },
};
