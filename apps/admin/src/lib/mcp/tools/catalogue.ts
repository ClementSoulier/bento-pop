import 'server-only';
import * as z from 'zod4';
import {
  acceptImageSuggestion,
  acceptStoredSuggestion,
  dismissItemSuggestions,
  mergeItems,
  rejectItem,
  suggestImageForItem,
  validateDraftsAction,
  validateItem,
} from '@/app/(protected)/catalogue/actions';
import {
  addAlias,
  changeItemTypeAction,
  deleteAlias,
  removeItemImage,
  updateItemAbout,
  updateItemMeta,
  uploadItemImage,
} from '@/app/(protected)/catalogue/[id]/actions';
import { loadItemSheet, type ItemSheet } from '@/app/(protected)/catalogue/[id]/load';
import type { HubItem } from '@/app/(protected)/catalogue/hub/shared';
import { loadSuggestionGroups } from '@/app/(protected)/catalogue/illustrations/load';
import { loadCatalogue } from '@/app/(protected)/catalogue/load';
import {
  createTypeAction,
  importStarterListAction,
  setTypeActiveAction,
  updateTypeAction,
} from '@/app/(protected)/catalogue/types/actions';
import { recentByDay } from '@/lib/catalogue-insights';
import { createDraft, loadItemTypes, STATUS_LABELS, type ItemStatus } from '@/lib/catalogue-types';
import { aboutProblems, tidyAbout } from '@/lib/item-about';
import { loadStarterStatuses } from '@/lib/starter-import';
import { count, day, fields, list, quoted, when, yesNo } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { resolveImage } from '../uploads';
import { id, image, limit, mobileDb, needOne, plain } from './input';

/** Le catalogue de l'app : les fiches que les membres posent dans leurs bentos. */

const STATUSES = Object.keys(STATUS_LABELS) as [ItemStatus, ...ItemStatus[]];
const ABOUT_LABELS = {
  written: null,
  none: null,
  todo: 'sans texte',
  team: 'texte à écrire par l’équipe',
};

function itemLine(i: HubItem): string {
  return [
    quoted(i.title),
    [i.subtitle, i.year].filter(Boolean).join(', '),
    i.typeLabel,
    STATUS_LABELS[i.status],
    count(i.bentoCount, 'bento'),
    i.imageUrl ? null : 'sans image',
    ABOUT_LABELS[i.aboutState],
    i.author
      ? `proposée par ${i.author.pseudo ? `@${i.author.pseudo}` : 'un compte sans profil'}`
      : null,
    i.id,
  ]
    .filter(Boolean)
    .join(' | ');
}

async function sheetOf(itemId: string): Promise<ItemSheet> {
  const sheet = await loadItemSheet(mobileDb(), itemId);
  if (!sheet) throw new ToolError(`Fiche introuvable : ${itemId}`);
  return sheet;
}

const nameOf = ({ detail }: ItemSheet) =>
  `${quoted(detail.title)} (${[detail.typeLabel, detail.subtitle, detail.year].filter(Boolean).join(', ')})`;

async function typeOf(key: string) {
  const types = await loadItemTypes(mobileDb());
  const type = types.find((t) => t.key === key);
  if (!type) {
    throw new ToolError(`Type inconnu : ${key}. Types : ${types.map((t) => t.key).join(', ')}.`);
  }
  return type;
}

const catalogue = defineTool({
  name: 'catalogue',
  title: 'Voir le catalogue',
  description:
    'Les fiches du catalogue de l’app et leurs files d’attente. Sans valeur : le résumé et les fiches à valider. Avec recherche, type ou statut : cherche dans toutes les fiches.',
  level: 'read',
  input: z.strictObject({
    file: z
      .enum(['a_valider', 'doublons', 'sans_image', 'sans_texte', 'nouveautes'])
      .optional()
      .describe('Une file de tri'),
    recherche: z.string().max(100).optional().describe('Dans le titre ou le sous-titre'),
    type: z.string().max(20).optional().describe('Clé du type, rendue par types_de_fiche'),
    statut: z.enum(STATUSES).optional(),
    limite: limit(40),
  }),
  covers: ['catalogue/actions.ts#searchAnyItems', 'catalogue/actions.ts#getSimilarsForItem'],
  async run({ file, recherche, type, statut, limite }) {
    const { data, types } = await loadCatalogue(mobileDb());
    if (type && !types.some((t) => t.key === type)) await typeOf(type);
    const byId = new Map(data.items.map((i) => [i.id, i]));
    const pick = (wanted: readonly string[]) => wanted.flatMap((x) => byId.get(x) ?? []);
    const matches = (i: HubItem) =>
      (!type || i.typeKey === type) &&
      (!statut || i.status === statut) &&
      (!recherche || plain(`${i.title} ${i.subtitle ?? ''}`).includes(plain(recherche)));

    if (!file && (recherche || type || statut)) {
      const found = data.items.filter(matches);
      return `${count(found.length, 'fiche')}\n${list(found, itemLine, { max: limite })}`;
    }
    if (file === 'doublons') {
      const groups = data.merges.filter((m) => pick(m.ids).some(matches));
      return `${count(groups.length, 'doublon probable', 'doublons probables')}, la fiche à garder en premier\n${list(
        groups,
        (m) => pick(m.ids).map(itemLine).join('\n  '),
        { max: limite },
      )}`;
    }
    if (file === 'nouveautes') {
      const days = recentByDay(
        data.items.filter((i) => i.status !== 'merged' && matches(i)),
        new Date(data.nowIso),
        7,
      );
      return days.length === 0
        ? 'Aucune fiche créée depuis sept jours.'
        : days.map((d) => `${d.label}\n${list(d.items, itemLine, { max: limite })}`).join('\n\n');
    }
    if (file === 'sans_image' || file === 'sans_texte') {
      const found =
        file === 'sans_image'
          ? pick(data.imageIds)
          : data.items.filter(
              (i) =>
                i.status === 'validated' && (i.aboutState === 'todo' || i.aboutState === 'team'),
            );
      const kept = found.filter(matches);
      return `${count(kept.length, 'fiche')}\n${list(kept, itemLine, { max: limite })}`;
    }

    const toCheck = pick([...data.pendingIds, ...data.draftIds]).filter(matches);
    const lines = list(
      toCheck,
      (i) => {
        const twin = data.lookalikes[i.id]?.[0];
        const other = twin && byId.get(twin.id);
        return (
          itemLine(i) +
          (other
            ? `\n  ressemble à : ${itemLine(other)}${twin.warning ? ` (${twin.warning})` : ''}`
            : '')
        );
      },
      { max: limite, empty: 'Rien à valider.' },
    );
    if (file) return `${count(toCheck.length, 'fiche')} à valider\n${lines}`;
    return [
      fields([
        ['Fiches', data.items.filter((i) => i.status === 'validated').length],
        ['Proposées par des membres, à valider', data.pendingIds.length],
        ['Brouillons de l’équipe', data.draftIds.length],
        ['Doublons probables', data.merges.length],
        ['Sans image', data.imageIds.length],
        ['Images proposées à trancher', data.suggestionTotal],
        ['Créées depuis sept jours', data.recentCount],
      ]),
      '',
      'À valider',
      lines,
    ].join('\n');
  },
});

const fiche = defineTool({
  name: 'fiche',
  title: 'Voir une fiche du catalogue',
  description:
    'Une fiche du catalogue : textes, image, alias, bentos où elle est posée, fiches qui lui ressemblent.',
  level: 'read',
  input: z.strictObject({ id: id('de la fiche') }),
  async run(args) {
    const sheet = await sheetOf(args.id);
    const { detail: d, usage, lookalikes } = sheet;
    return [
      fields([
        ['Titre', quoted(d.title)],
        ['Sous-titre', d.subtitle && quoted(d.subtitle)],
        ['Année', d.year],
        ['Type', `${d.typeLabel} (${d.typeKey})`],
        ['Statut', STATUS_LABELS[d.status]],
        ['Texte', d.about ? quoted(d.about) : 'aucun'],
        ['Image', d.imageUrl ?? 'aucune'],
        ['Crédit de l’image', d.imageCredit],
        ['Alias', d.aliases.map((a) => quoted(a.alias)).join(', ')],
        ['Proposée par', d.submittedByPseudo && `@${d.submittedByPseudo}, ${when(d.submittedAt)}`],
        ['Refusée', d.rejectedAt && `${when(d.rejectedAt)}, ${quoted(d.rejectedReason)}`],
        ['Fusionnée dans', d.mergedIntoId],
        ['Créée', day(d.createdAt)],
        ['Identifiant', d.id],
      ]),
      '',
      `Dans ${count(usage.length, 'bento')}${usage.length ? ' : ' : ''}${usage
        .slice(0, 40)
        .map((u) => `@${u.pseudo}${u.published ? '' : ' (brouillon)'}`)
        .join(', ')}`,
      ...(lookalikes.length
        ? [
            '',
            'Se ressemblent',
            list(lookalikes, (l) =>
              [quoted(l.title), l.meta, l.warning, l.id].filter(Boolean).join(' | '),
            ),
          ]
        : []),
    ].join('\n');
  },
});

const creerFiche = defineTool({
  name: 'creer_fiche',
  title: 'Créer une fiche du catalogue',
  description:
    'Crée une fiche, en brouillon sauf si valider vaut true. Cherche d’abord avec catalogue : la fiche existe peut-être déjà.',
  level: 'write',
  input: z.strictObject({
    type: z.string().max(20).describe('Clé du type, rendue par types_de_fiche'),
    titre: z.string().trim().min(1).max(200),
    sous_titre: z.string().trim().max(280).optional(),
    annee: z.number().int().min(0).max(9999).optional(),
    texte: z
      .string()
      .max(400)
      .optional()
      .describe('Présentation, 40 à 240 signes : des faits sûrs, sans jugement'),
    alias: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
    valider: z
      .boolean()
      .default(false)
      .describe('Visible de tous aussitôt. Seulement si la personne le demande.'),
    meme_titre: z.boolean().default(false).describe('Créer même si une fiche porte déjà ce titre'),
  }),
  covers: ['catalogue/[id]/actions.ts#createDraftItem'],
  async run({ type, titre, sous_titre, annee, texte, alias, valider, meme_titre }, { admin }) {
    const mobile = mobileDb();
    const { label } = await typeOf(type);
    if (!meme_titre) {
      const { data } = await loadCatalogue(mobile);
      const twins = data.items.filter(
        (i) => i.typeKey === type && i.status !== 'merged' && plain(i.title) === plain(titre),
      );
      if (twins.length > 0) {
        throw new ToolError(
          `Ce titre existe déjà :\n${list(twins, itemLine)}\nPour en créer une autre quand même : meme_titre: true.`,
        );
      }
    }
    const created = must(await createDraft(mobile, { typeKey: type, title: titre }, admin.userId));
    const itemId = created.value;
    if (sous_titre || annee !== undefined) {
      must(
        await updateItemMeta({
          itemId,
          title: titre,
          subtitle: sous_titre || null,
          year: annee ?? null,
        }),
      );
    }
    const problems = texte
      ? aboutProblems(texte, { title: titre, subtitle: sous_titre ?? null, typeKey: type })
      : [];
    if (texte) must(await updateItemAbout({ itemId, about: texte }));
    for (const a of alias ?? []) must(await addAlias({ itemId, alias: a }));
    if (valider) must(await validateDraftsAction({ itemIds: [itemId] }));
    return {
      text: [
        `Fiche créée, ${valider ? 'validée et visible de tous' : 'en brouillon'} : ${quoted(titre)} (${label}). Identifiant : ${itemId}`,
        ...(problems.length ? [`Texte à relire : ${problems.join(', ')}.`] : []),
      ].join('\n'),
      target: titre,
      details: { fiche: itemId, validee: valider },
    };
  },
});

const modifierFiche = defineTool({
  name: 'modifier_fiche',
  title: 'Modifier une fiche du catalogue',
  description:
    'Change les champs donnés d’une fiche. Une chaîne vide efface le sous-titre ou le texte.',
  level: 'write',
  input: z.strictObject({
    id: id('de la fiche'),
    titre: z.string().trim().min(1).max(200).optional(),
    sous_titre: z.string().trim().max(280).optional(),
    annee: z.number().int().min(0).max(9999).nullable().optional().describe('null pour l’effacer'),
    texte: z
      .string()
      .max(400)
      .optional()
      .describe('Présentation, 40 à 240 signes : des faits sûrs, sans jugement'),
    type: z.string().max(20).optional().describe('Clé du type, rendue par types_de_fiche'),
    ajouter_alias: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
    retirer_alias: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  }),
  covers: [
    'catalogue/[id]/actions.ts#updateItemMeta',
    'catalogue/[id]/actions.ts#updateItemAbout',
    'catalogue/[id]/actions.ts#addAlias',
    'catalogue/[id]/actions.ts#deleteAlias',
    'catalogue/[id]/actions.ts#changeItemTypeAction',
  ],
  async run({ id: itemId, titre, sous_titre, annee, texte, type, ajouter_alias, retirer_alias }) {
    needOne({ titre, sous_titre, annee, texte, type, ajouter_alias, retirer_alias });
    const { detail: d } = await sheetOf(itemId);
    const newType = type === undefined ? null : await typeOf(type);
    const removed = (retirer_alias ?? []).map((name) => {
      const found = d.aliases.find((a) => plain(a.alias) === plain(name));
      if (!found) throw new ToolError(`Alias introuvable sur cette fiche : ${quoted(name)}`);
      return found;
    });

    const changes: string[] = [];
    if (newType && newType.id !== d.typeId) {
      must(await changeItemTypeAction({ itemId, typeId: newType.id }));
      changes.push(`type : ${d.typeLabel} → ${newType.label}`);
    }
    const meta = {
      title: titre ?? d.title,
      subtitle: sous_titre === undefined ? d.subtitle : sous_titre || null,
      year: annee === undefined ? d.year : annee,
    };
    if (meta.title !== d.title || meta.subtitle !== d.subtitle || meta.year !== d.year) {
      must(await updateItemMeta({ itemId, ...meta }));
      if (meta.title !== d.title)
        changes.push(`titre : ${quoted(d.title)} → ${quoted(meta.title)}`);
      if (meta.subtitle !== d.subtitle)
        changes.push(`sous-titre : ${quoted(d.subtitle)} → ${quoted(meta.subtitle)}`);
      if (meta.year !== d.year)
        changes.push(`année : ${d.year ?? 'aucune'} → ${meta.year ?? 'aucune'}`);
    }
    let problems: string[] = [];
    if (texte !== undefined) {
      const tidy = tidyAbout(texte);
      must(await updateItemAbout({ itemId, about: tidy }));
      changes.push(tidy ? `texte : ${quoted(tidy)}` : 'texte effacé');
      if (tidy) {
        problems = aboutProblems(tidy, {
          title: meta.title,
          subtitle: meta.subtitle,
          typeKey: newType?.key ?? d.typeKey,
        });
      }
    }
    for (const alias of ajouter_alias ?? []) {
      must(await addAlias({ itemId, alias }));
      changes.push(`alias ajouté : ${quoted(alias)}`);
    }
    for (const alias of removed) {
      must(await deleteAlias({ aliasId: alias.id }));
      changes.push(`alias retiré : ${quoted(alias.alias)}`);
    }
    return {
      text: [
        changes.length
          ? `Fiche ${quoted(meta.title)} modifiée\n${list(changes, (c) => c)}`
          : 'Rien n’a changé : la fiche avait déjà ces valeurs.',
        ...(problems.length ? [`Texte à relire : ${problems.join(', ')}.`] : []),
      ].join('\n'),
      unchanged: changes.length === 0,
      target: meta.title,
      details: { fiche: itemId, changements: changes },
    };
  },
});

const validerFiches = defineTool({
  name: 'valider_fiches',
  title: 'Valider des fiches du catalogue',
  description:
    'Rend visibles de tous des fiches proposées par des membres ou des brouillons de l’équipe. L’auteur d’une proposition est prévenu, et son bento peut se publier avec elle.',
  level: 'write',
  input: z.strictObject({
    ids: z.array(z.guid()).min(1).max(100).describe('Identifiants des fiches'),
  }),
  covers: [
    'catalogue/actions.ts#validateItem',
    'catalogue/actions.ts#validateDraftsAction',
    'catalogue/[id]/actions.ts#validateDraftAction',
  ],
  async run({ ids }) {
    const { data } = await loadCatalogue(mobileDb());
    const byId = new Map(data.items.map((i) => [i.id, i]));
    const wanted = [...new Set(ids)];
    const unknown = wanted.filter((x) => !byId.has(x));
    if (unknown.length)
      throw new ToolError(`Fiches introuvables, rien n’est validé : ${unknown.join(', ')}`);
    const items = wanted.map((x) => byId.get(x)!);
    const drafts = items.filter((i) => i.status === 'draft');
    const pending = items.filter((i) => i.status === 'pending');
    const other = items.filter((i) => i.status !== 'draft' && i.status !== 'pending');

    if (drafts.length) must(await validateDraftsAction({ itemIds: drafts.map((i) => i.id) }));
    const done = [...drafts];
    const failed: string[] = [];
    for (const i of pending) {
      const res = await validateItem({ itemId: i.id });
      if (res.ok) done.push(i);
      else failed.push(`${quoted(i.title)} : ${res.error}`);
    }
    return {
      text: [
        `${count(done.length, 'fiche validée', 'fiches validées')}${pending.length ? `, ${count(pending.length - failed.length, 'auteur prévenu', 'auteurs prévenus')}` : ''}`,
        list(done, (i) => quoted(i.title), { max: 100, empty: '' }),
        ...(other.length
          ? [
              'Laissées telles quelles',
              list(other, (i) => `${quoted(i.title)} : ${STATUS_LABELS[i.status]}`),
            ]
          : []),
        ...(failed.length ? ['En échec', list(failed, (f) => f)] : []),
      ]
        .filter(Boolean)
        .join('\n'),
      unchanged: done.length === 0,
      target: done.length === 1 ? done[0]!.title : count(done.length, 'fiche'),
      details: { fiches: done.map((i) => i.title) },
    };
  },
});

const refuserFiche = defineTool({
  name: 'refuser_fiche',
  title: 'Refuser une fiche proposée',
  description:
    'Refuse une fiche du catalogue. Elle disparaît des bentos où elle est posée, et son auteur reçoit la raison. Pour un doublon, préfère fusionner_fiches.',
  level: 'write',
  input: z.strictObject({
    id: id('de la fiche'),
    raison: z.string().trim().max(280).optional().describe('Envoyée telle quelle à l’auteur'),
  }),
  covers: ['catalogue/actions.ts#rejectItem'],
  async run({ id: itemId, raison }) {
    const sheet = await sheetOf(itemId);
    const { detail, usage } = sheet;
    if (detail.status === 'merged' || detail.status === 'rejected') {
      throw new ToolError(`Cette fiche est déjà ${STATUS_LABELS[detail.status]}.`);
    }
    must(await rejectItem({ itemId, reason: raison }));
    return {
      text: `Fiche refusée : ${nameOf(sheet)}. Elle disparaît de ${count(usage.length, 'bento')}.${detail.submittedByPseudo ? ` @${detail.submittedByPseudo} est prévenu.` : ''}`,
      target: detail.title,
      details: { fiche: itemId, raison: raison ?? null },
    };
  },
});

async function mergePlan(keep: string, merged: readonly string[]) {
  const losers = [...new Set(merged)];
  if (losers.includes(keep))
    throw new ToolError('La fiche gardée ne peut pas être aussi dans les fiches absorbées.');
  const kept = await sheetOf(keep);
  if (kept.detail.status !== 'validated') throw new ToolError('La fiche gardée doit être validée.');
  const others = await Promise.all(losers.map(sheetOf));
  const gone = others.filter((o) => o.detail.status === 'merged');
  if (gone.length) throw new ToolError(`Déjà fusionnée : ${gone.map(nameOf).join(', ')}`);
  return { kept, others, losers };
}

const fusionnerFiches = defineTool({
  name: 'fusionner_fiches',
  title: 'Fusionner des doublons du catalogue',
  description:
    'Absorbe des fiches en double dans une fiche validée : les bentos passent sur la fiche gardée, les titres absorbés deviennent des alias.',
  level: 'yes',
  input: z.strictObject({
    garder: id('de la fiche à garder'),
    absorber: z.array(z.guid()).min(1).max(50).describe('Identifiants des fiches en double'),
  }),
  covers: ['catalogue/actions.ts#mergeItems'],
  async preview({ garder, absorber }) {
    const { kept, others } = await mergePlan(garder, absorber);
    return {
      title: `Fusionner ${count(others.length, 'fiche')} dans ${nameOf(kept)}`,
      lines: others.map((o) => [
        `Absorbée (${STATUS_LABELS[o.detail.status]})`,
        `${nameOf(o)}, dans ${count(o.usage.length, 'bento')}`,
      ]),
      warning: 'Une fusion ne se défait pas.',
    };
  },
  async run({ garder, absorber }) {
    const { kept, others, losers } = await mergePlan(garder, absorber);
    must(await mergeItems({ canonicalId: garder, loserIds: losers }));
    return {
      text: `${count(others.length, 'fiche fusionnée', 'fiches fusionnées')} dans ${nameOf(kept)}.`,
      target: kept.detail.title,
      details: { absorbees: others.map((o) => o.detail.title) },
    };
  },
});

const imagesProposees = defineTool({
  name: 'images_proposees',
  title: 'Chercher une image libre pour une fiche',
  description:
    'Sans identifiant : les fiches qui ont des images Wikimedia Commons à trancher. Avec : celles de cette fiche, et une recherche en direct. Seul Commons est libre : pas d’affiches de films.',
  level: 'read',
  input: z.strictObject({ id: id('de la fiche').optional(), limite: limit(20, 100) }),
  covers: ['catalogue/actions.ts#suggestImageForItem'],
  async run({ id: itemId, limite }) {
    const groups = await loadSuggestionGroups(mobileDb());
    const stored = (g: (typeof groups)[number]) =>
      list(
        g.candidates,
        (c) =>
          `proposition ${c.id} | ${c.licenseCode ?? 'licence ?'} | ${quoted(c.attribution, 120)} | ${c.thumbnailUrl}`,
      );
    if (!itemId) {
      return `${count(groups.length, 'fiche')} à trancher\n${list(
        groups,
        (g) =>
          `${quoted(g.title)} | ${g.typeLabel} | ${count(g.bentoCount, 'bento')} | ${g.itemId}\n${stored(g)}`,
        { max: limite },
      )}`;
    }
    const sheet = await sheetOf(itemId);
    const group = groups.find((g) => g.itemId === itemId);
    const live = must(await suggestImageForItem({ itemId }));
    return [
      nameOf(sheet),
      ...(group ? ['Déjà proposées', stored(group)] : []),
      'Trouvées sur Wikimedia Commons',
      list(
        live.candidates,
        (c) =>
          [
            quoted(c.pageTitle),
            quoted(c.description, 120),
            c.licenseCode ?? 'licence ?',
            `crédit ${quoted(c.attribution, 200)}`,
            c.sourceUrl,
          ].join(' | '),
        { empty: 'Aucune image libre trouvée.' },
      ),
    ].join('\n');
  },
});

const illustrerFiche = defineTool({
  name: 'illustrer_fiche',
  title: 'Poser l’image d’une fiche',
  description:
    'Pose, remplace ou retire l’image d’une fiche. Donne UNE source : une proposition ou une image Commons rendue par images_proposees, ou une image déposée (usage fiche_catalogue).',
  level: 'write',
  input: z.strictObject({
    id: id('de la fiche'),
    proposition: z.guid().optional().describe('Identifiant d’une image déjà proposée'),
    commons: z
      .strictObject({
        url: z.url().max(1000),
        credit: z.string().max(500),
        licence: z.string().max(50).optional(),
      })
      .optional()
      .describe('Image trouvée sur Wikimedia Commons, avec son crédit exact'),
    image: image.optional(),
    credit: z.string().max(500).optional().describe('Crédit de l’image déposée'),
    retirer: z.literal(true).optional().describe('Retire l’image en place'),
    ecarter: z
      .literal(true)
      .optional()
      .describe('Écarte toutes les images proposées, sans en poser'),
  }),
  covers: [
    'catalogue/actions.ts#acceptImageSuggestion',
    'catalogue/actions.ts#acceptStoredSuggestion',
    'catalogue/actions.ts#dismissItemSuggestions',
    'catalogue/[id]/actions.ts#uploadItemImage',
    'catalogue/[id]/actions.ts#removeItemImage',
  ],
  async run({ id: itemId, proposition, commons, image: reference, credit, retirer, ecarter }) {
    const sheet = await sheetOf(itemId);
    const sources = [proposition, commons, reference, retirer, ecarter].filter(
      (s) => s !== undefined,
    );
    if (sources.length !== 1)
      throw new ToolError(
        'Donne une seule source : proposition, commons, image, retirer ou ecarter.',
      );
    let done = 'Image posée';
    if (proposition) {
      const groups = await loadSuggestionGroups(mobileDb());
      const mine = groups
        .find((g) => g.itemId === itemId)
        ?.candidates.some((c) => c.id === proposition);
      if (!mine)
        throw new ToolError(
          'Cette proposition n’est pas celle de cette fiche, ou elle est déjà tranchée.',
        );
      must(await acceptStoredSuggestion({ suggestionId: proposition }));
    } else if (commons) {
      must(
        await acceptImageSuggestion({
          itemId,
          sourceUrl: commons.url,
          attribution: commons.credit,
          licenseCode: commons.licence ?? null,
        }),
      );
    } else if (reference) {
      const { url } = await resolveImage(reference, ['fiche_catalogue']);
      const response = await fetch(url, { redirect: 'error' });
      if (!response.ok) throw new ToolError('L’image déposée est introuvable.');
      const form = new FormData();
      form.set(
        'file',
        new File([await response.arrayBuffer()], 'image.webp', { type: 'image/webp' }),
      );
      form.set('attribution', credit ?? '');
      must(await uploadItemImage(itemId, form));
    } else if (retirer) {
      must(await removeItemImage({ itemId }));
      done = 'Image retirée';
    } else {
      must(await dismissItemSuggestions({ itemId }));
      done = 'Images proposées écartées';
    }
    return {
      text: `${done} : ${nameOf(sheet)}.`,
      target: sheet.detail.title,
      details: { fiche: itemId, geste: done },
    };
  },
});

const typesDeFiche = defineTool({
  name: 'types_de_fiche',
  title: 'Voir les types du catalogue',
  description:
    'Les types de fiche (film, personne, livre…) : clé, nom, actif ou non, nombre de fiches, liste de départ.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const mobile = mobileDb();
    const [types, starters] = await Promise.all([
      loadItemTypes(mobile),
      loadStarterStatuses(mobile),
    ]);
    return list(types, (t) => {
      const starter = starters.find((s) => s.typeKey === t.key);
      return [
        `${t.key} | ${t.label} | ${t.active ? 'actif' : 'inactif'} | ordre ${t.order}`,
        `${t.counts.validated} validées, ${t.counts.pending} à valider, ${t.counts.draft} brouillons`,
        t.cases.length ? `cases : ${t.cases.join(', ')}` : null,
        starter?.toInsert ? `liste de départ : ${starter.toInsert} à importer` : null,
      ]
        .filter(Boolean)
        .join(' | ');
    });
  },
});

const reglerType = defineTool({
  name: 'regler_type',
  title: 'Créer ou régler un type de fiche',
  description:
    'Change le nom, l’ordre ou l’activation d’un type, ou importe sa liste de départ en brouillons. Une clé inconnue crée le type, inactif : sa clé est définitive.',
  level: 'write',
  input: z.strictObject({
    cle: z
      .string()
      .regex(/^[a-z][a-z0-9_]{2,19}$/)
      .describe('Minuscules, chiffres et tirets bas'),
    creer: z.boolean().default(false).describe('Créer ce type s’il n’existe pas'),
    nom: z.string().trim().min(1).max(40).optional(),
    ordre: z.number().int().min(0).max(999).optional(),
    actif: z.boolean().optional().describe('Actif : les membres peuvent y chercher et proposer'),
    importer_liste_depart: z.literal(true).optional(),
  }),
  covers: [
    'catalogue/types/actions.ts#createTypeAction',
    'catalogue/types/actions.ts#updateTypeAction',
    'catalogue/types/actions.ts#setTypeActiveAction',
    'catalogue/types/actions.ts#importStarterListAction',
  ],
  async run({ cle, creer, nom, ordre, actif, importer_liste_depart }) {
    const done: string[] = [];
    let type = (await loadItemTypes(mobileDb())).find((t) => t.key === cle);
    if (!type) {
      if (!creer) await typeOf(cle);
      if (!nom) throw new ToolError('Un nouveau type demande un nom.');
      must(await createTypeAction({ key: cle, label: nom, order: ordre ?? 100 }));
      type = await typeOf(cle);
      done.push('créé, inactif');
    } else {
      needOne({ nom, ordre, actif, importer_liste_depart });
      if (nom !== undefined || ordre !== undefined) {
        must(
          await updateTypeAction({
            id: type.id,
            label: nom ?? type.label,
            order: ordre ?? type.order,
          }),
        );
        done.push(`${nom ?? type.label}, ordre ${ordre ?? type.order}`);
      }
    }
    if (importer_liste_depart) {
      const res = must(await importStarterListAction({ typeKey: cle }));
      done.push(
        `${count(res.inserted, 'brouillon importé', 'brouillons importés')}, ${res.alreadyThere} déjà là`,
      );
    }
    if (actif !== undefined && actif !== type.active) {
      must(await setTypeActiveAction({ id: type.id, active: actif }));
      done.push(`actif : ${yesNo(actif)}`);
    }
    return {
      text: `Type ${cle} : ${done.join(' ; ') || 'rien n’a changé'}.`,
      unchanged: done.length === 0,
      target: cle,
      details: { changements: done },
    };
  },
});

export const CATALOGUE_TOOLS: readonly ToolDef[] = [
  catalogue,
  fiche,
  imagesProposees,
  typesDeFiche,
  creerFiche,
  modifierFiche,
  validerFiches,
  refuserFiche,
  illustrerFiche,
  reglerType,
  fusionnerFiches,
];
