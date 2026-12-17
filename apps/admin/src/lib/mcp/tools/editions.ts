import 'server-only';
import * as z from 'zod4';
import {
  createEditionAction,
  createEditionVignetteAction,
  deleteEditionAction,
  saveCasesAction,
  setEditionVignetteAction,
  updateEditionAction,
} from '@/app/(protected)/editions/actions';
import { loadEditionVignetteState } from '@/lib/capsules';
import { loadItemTypes, type ItemTypeRow } from '@/lib/catalogue-types';
import { SERIES_STATUS_LABELS, effectiveStatus } from '@/lib/collection';
import {
  EDITION_MIN_CASES,
  EDITION_SLUG_PATTERN,
  EDITION_STATUS_LABELS,
  EDITION_TITLE_MAX,
  STAMP_MAX,
  caseVerdicts,
  checkCadre,
  checkCasesEditable,
  editionStatus,
  listEditions,
  loadEdition,
  validateCases,
  type EditionCase,
  type EditionDetail,
  type Result,
} from '@/lib/editions';
import { EDITION_ANNOUNCE_WINDOW_MS } from '@/lib/push/announce';
import { editionReleasedText } from '@/lib/push/content';
import { adminUrl } from '../config';
import { count, fields, fromParis, list, quoted, when } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { changes } from './collection';
import type { Deletion } from './deletions';
import { limit, mobileDb, needOne, parisTime } from './input';

/**
 * Les éditions du lundi : un bento de 2 à 6 questions, composé par les membres. Une date
 * la fait sortir et l'annonce à tout le monde : seul programmer_edition y touche.
 */

const editionId = z.number().int().min(1).max(32767).describe('Numéro de l’édition');

/** Une règle de l'écran, vérifiée avant la première écriture. */
function check(result: Result): void {
  if (!result.ok) throw new ToolError(result.error);
}

async function editionOf(wanted: number): Promise<EditionDetail> {
  const res = await loadEdition(mobileDb(), wanted);
  if (!res.ok) throw new ToolError(`${res.error.replace(/\.$/, '')} : ${wanted}`);
  return res.value;
}

const releaseText = (releasedAt: string | null) => {
  const status = EDITION_STATUS_LABELS[editionStatus(releasedAt)];
  return releasedAt ? `${status}, ${when(releasedAt)}` : status;
};

const editions = defineTool({
  name: 'editions',
  title: 'Voir les éditions du lundi',
  description:
    'Les éditions de l’app, un bento à compléter chaque semaine, avec leur date de sortie et combien de membres les ont composées.',
  level: 'read',
  input: z.strictObject({ limite: limit(40) }),
  async run({ limite }) {
    const res = await listEditions(mobileDb());
    if (!res.ok) throw new ToolError(res.error);
    const date = (e: { releasedAt: string | null }) => e.releasedAt ?? '9999';
    return list(
      [...res.value].sort((a, b) => date(b).localeCompare(date(a)) || b.id - a.id),
      (e) =>
        [
          `n° ${e.id}`,
          quoted(e.title),
          releaseText(e.releasedAt),
          count(e.cases, 'case'),
          `composée par ${count(e.composed, 'membre')}`,
          e.slug,
        ].join(' | '),
      { empty: 'Aucune édition.', max: limite },
    );
  },
});

/** Ce qu'un téléphone montrera mal, et les types sans catalogue ouvert. */
function caseNotes(cases: readonly EditionCase[], types: readonly ItemTypeRow[]): string[] {
  const tight = caseVerdicts(cases)
    .filter((v) => v.tight)
    .map(
      (v) =>
        `Case ${v.order} : la question tient, mais juste. Elle peut être coupée sur un petit téléphone.`,
    );
  const closed = cases.flatMap((c) => {
    const type = types.find((t) => t.id === c.typeId);
    return type && !type.active
      ? [
          `Case ${c.order} : le type ${type.label} n’est pas ouvert, sa recherche risque d’être vide.`,
        ]
      : [];
  });
  return [...tight, ...closed];
}

const caseText = (c: EditionCase, types: readonly ItemTypeRow[]) =>
  `${c.order}. ${quoted(c.prompt)} | tampon ${c.stamp} | ${c.gender === 'f' ? 'une' : 'un'} | type ${types.find((t) => t.id === c.typeId)?.key ?? c.typeId}`;

const edition = defineTool({
  name: 'edition',
  title: 'Voir une édition du lundi',
  description:
    'Une édition : ses questions, sa sortie, qui l’a composée, la vignette qu’elle donne et les vignettes libres qu’on peut lui choisir.',
  level: 'read',
  input: z.strictObject({ id: editionId }),
  async run({ id: wanted }) {
    const db = mobileDb();
    const { edition: e, cases, composed } = await editionOf(wanted);
    const [types, state] = await Promise.all([
      loadItemTypes(db),
      loadEditionVignetteState(db, wanted),
    ]);
    const notes = caseNotes(cases, types);
    const current = state?.current;
    return [
      fields([
        ['Titre', quoted(e.title)],
        ['Sortie', releaseText(e.releasedAt)],
        ['Adresse', `/u/<pseudo>/${e.slug}`],
        [
          'Composée par',
          `${count(composed, 'membre')}${composed ? ' : questions, adresse et date sont figées' : ''}`,
        ],
        [
          'Vignette',
          current
            ? `${quoted(current.name)}, boîte ${quoted(current.box.name)} ${SERIES_STATUS_LABELS[effectiveStatus(current.box)].toLocaleLowerCase('fr')} | ${current.id}`
            : 'aucune',
        ],
        ['Capsules données', state?.capsules],
        ['Numéro', e.id],
        ['Page', `${adminUrl()}/editions/${e.id}`],
      ]),
      '',
      cases.map((c) => caseText(c, types)).join('\n') || 'Aucune question.',
      ...(notes.length ? ['', list(notes, (n) => n)] : []),
      ...(state && !current
        ? [
            '',
            'Vignettes d’édition libres',
            list(
              state.choices.flatMap((c) => c.vignettes.map((v) => ({ ...v, box: c.box.name }))),
              (v) => `${quoted(v.name)} (${quoted(v.box)}) | ${v.id}`,
              { empty: 'Aucune : vignette_edition peut en créer une.' },
            ),
          ]
        : []),
    ].join('\n');
  },
});

const enregistrerEdition = defineTool({
  name: 'enregistrer_edition',
  title: 'Créer ou modifier une édition du lundi',
  description:
    'Sans id, crée une édition en brouillon : titre et adresse demandés. Avec id, change les champs donnés ; questions remplace toute la liste, tant que personne ne l’a composée. La date se pose avec programmer_edition.',
  level: 'write',
  input: z.strictObject({
    id: editionId.optional(),
    titre: z.string().trim().min(1).max(EDITION_TITLE_MAX).optional(),
    adresse: z
      .string()
      .regex(EDITION_SLUG_PATTERN)
      .optional()
      .describe(
        'Fin de l’adresse du bento de chaque membre : 3 à 40 minuscules, chiffres et tirets. Figée dès qu’un membre l’a composée.',
      ),
    questions: z
      .array(
        z.strictObject({
          question: z
            .string()
            .trim()
            .min(1)
            .max(120)
            .describe('Deux lignes au plus, trois ou quatre mots'),
          tampon: z
            .string()
            .trim()
            .min(1)
            .max(STAMP_MAX)
            .describe('Un mot en capitales sur la case remplie'),
          genre: z.enum(['un', 'une']).describe('Article du mot du tampon'),
          type: z
            .string()
            .max(20)
            .describe('Clé du type de fiche attendu, rendue par types_de_fiche'),
        }),
      )
      .min(EDITION_MIN_CASES)
      .max(6)
      .optional()
      .describe('Dans l’ordre de la boîte'),
  }),
  covers: [
    'editions/actions.ts#createEditionAction',
    'editions/actions.ts#updateEditionAction',
    'editions/actions.ts#saveCasesAction',
  ],
  async run({ id: wanted, titre, adresse, questions }) {
    needOne({ titre, adresse, questions });
    const current = wanted === undefined ? null : await editionOf(wanted);
    if (!current && (!titre || !adresse)) {
      throw new ToolError('Pour créer une édition, donne son titre et son adresse.');
    }
    const before = current?.edition;
    const cadre = {
      title: titre ?? before?.title ?? '',
      slug: adresse ?? before?.slug ?? '',
      releasedAt: before?.releasedAt ?? null,
    };
    const types = await loadItemTypes(mobileDb());
    const cases = questions?.map((q, i): EditionCase => {
      const type = types.find((t) => t.key === q.type);
      if (!type)
        throw new ToolError(
          `Type inconnu : ${q.type}. Types : ${types.map((t) => t.key).join(', ')}.`,
        );
      return {
        order: i + 1,
        prompt: q.question,
        stamp: q.tampon.toLocaleUpperCase('fr'),
        gender: q.genre === 'une' ? 'f' : 'm',
        typeId: type.id,
      };
    });

    check(
      checkCadre(
        cadre,
        current && {
          slug: current.edition.slug,
          releasedAt: current.edition.releasedAt,
          cases: current.cases.length,
          composed: current.composed,
        },
      ),
    );
    const told = (list: readonly EditionCase[]) => list.map((c) => caseText(c, types)).join(' ; ');
    const newCases = cases && told(cases) !== told(current?.cases ?? []) ? cases : null;
    if (newCases) {
      check(checkCasesEditable(current?.composed ?? 0));
      check(validateCases(newCases));
    }

    const done = changes([
      ['titre', before ? quoted(before.title) : null, quoted(cadre.title)],
      ['adresse', before?.slug ?? null, cadre.slug],
    ]);
    let savedId = wanted;
    if (!current)
      savedId = must(await createEditionAction({ title: cadre.title, slug: cadre.slug })).id;
    else if (done.length) must(await updateEditionAction({ id: current.edition.id, ...cadre }));
    if (newCases) must(await saveCasesAction({ id: savedId!, cases: newCases }));
    const notes = newCases ? caseNotes(newCases, types) : [];
    const asked = newCases ? ['Questions', newCases.map((c) => caseText(c, types)).join('\n')] : [];

    if (current && done.length === 0 && !newCases) {
      return { text: 'Rien n’a changé : l’édition avait déjà ces valeurs.', unchanged: true };
    }
    return {
      text: [
        current
          ? [
              `Édition ${quoted(cadre.title)} modifiée`,
              ...(done.length ? [list(done, (c) => c)] : []),
            ].join('\n')
          : `Édition créée, en brouillon : ${quoted(cadre.title)}. Numéro : ${savedId}`,
        ...asked,
        ...notes,
        ...(before && editionStatus(before.releasedAt) === 'sortie'
          ? ['Elle est sortie : les membres voient déjà le changement.']
          : []),
      ].join('\n'),
      target: cadre.title,
      details: { edition: savedId, questions: newCases?.map((c) => c.prompt) },
    };
  },
});

const vignetteEdition = defineTool({
  name: 'vignette_edition',
  title: 'Choisir la vignette d’une édition',
  description:
    'La vignette que reçoivent, en capsule, ceux qui publient le bento d’une édition. Crée une vignette dans la boîte de son mois, choisit une vignette libre, ou retire celle en place. Les capsules partent dès que la boîte est sortie, y compris à ceux qui ont déjà publié.',
  level: 'write',
  input: z.strictObject({
    id: editionId,
    geste: z.enum(['creer', 'choisir', 'retirer']),
    vignette: z.guid().optional().describe('Pour choisir : identifiant rendu par edition'),
  }),
  covers: [
    'editions/actions.ts#setEditionVignetteAction',
    'editions/actions.ts#createEditionVignetteAction',
  ],
  async run({ id: wanted, geste, vignette }) {
    if ((geste === 'choisir') !== Boolean(vignette)) {
      throw new ToolError('La vignette va avec le geste choisir, et lui seul.');
    }
    const state = await loadEditionVignetteState(mobileDb(), wanted);
    if (!state) throw new ToolError(`Édition introuvable : ${wanted}`);
    const { edition: e, current } = state;
    const of = `l’édition ${quoted(e.title)}`;

    if (geste === 'retirer') {
      if (!current)
        return { text: `Rien n’a changé : ${of} n’a pas de vignette.`, unchanged: true };
      must(await setEditionVignetteAction(wanted, null));
      return {
        text: `Vignette ${quoted(current.name)} retirée de ${of}. Elle reste dans sa boîte, et les capsules déjà données aussi.`,
        target: e.title,
      };
    }
    if (geste === 'creer') {
      const made = must(await createEditionVignetteAction(wanted)).value;
      const now = (await loadEditionVignetteState(mobileDb(), wanted))!.current!;
      return {
        text: `Vignette ${quoted(now.name)} créée pour ${of}, case ${now.number} de la boîte ${quoted(now.box.name)}. Identifiant : ${made.vignetteId}. Boîte : ${made.seriesId}\nComplète son dessin avec enregistrer_vignette, puis publie la boîte.`,
        target: e.title,
      };
    }
    if (current?.id === vignette) {
      return { text: `Rien n’a changé : c’est déjà la vignette de ${of}.`, unchanged: true };
    }
    const chosen = state.choices.flatMap((c) => c.vignettes).find((v) => v.id === vignette);
    if (!chosen)
      throw new ToolError(
        `Pas une vignette d’édition libre : ${vignette}. L’outil edition les liste.`,
      );
    const given = must(await setEditionVignetteAction(wanted, chosen.id)).value;
    return {
      text: `${current ? `Vignette ${quoted(current.name)} remplacée par ${quoted(chosen.name)}` : `Vignette ${quoted(chosen.name)} choisie`} pour ${of}.${given ? ` ${count(given, 'capsule donnée', 'capsules données')} à ceux qui avaient déjà publié.` : ''}`,
      target: e.title,
    };
  },
});

const MONDAY_18 = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

const programmerEdition = defineTool({
  name: 'programmer_edition',
  title: 'Programmer la sortie d’une édition',
  description:
    'Pose ou change la date de sortie d’une édition : à cette heure, elle sort dans l’app et une notification part à tous. null la remet en brouillon. Habituellement le lundi à 18 h.',
  level: 'yes',
  input: z.strictObject({
    id: editionId,
    sortie: parisTime('Date et heure de sortie').nullable(),
  }),
  covers: ['editions/actions.ts#updateEditionAction'],
  async preview({ id: wanted, sortie }) {
    const { edition: e, cases, composed } = await editionOf(wanted);
    const at = sortie === null ? null : fromParis(sortie);
    check(
      checkCadre(
        { title: e.title, slug: e.slug, releasedAt: at },
        { slug: e.slug, releasedAt: e.releasedAt, cases: cases.length, composed },
      ),
    );
    if ((at && Date.parse(at)) === (e.releasedAt && Date.parse(e.releasedAt))) {
      throw new ToolError(`C’est déjà sa date : ${releaseText(e.releasedAt)}.`);
    }
    const { data, error } = await mobileDb()
      .from('editions')
      .select('announced_at')
      .eq('id', wanted)
      .maybeSingle();
    if (error) throw new Error(`Lecture de l’annonce : ${error.message}`);
    const announced = data?.announced_at ?? null;

    const lines: [string, string][] = [
      ['Aujourd’hui', releaseText(e.releasedAt)],
      ['Questions', cases.map((c) => quoted(c.prompt)).join(', ')],
    ];
    if (!at) {
      return {
        title: `Remettre l’édition ${quoted(e.title)} en brouillon`,
        lines,
        warning:
          editionStatus(e.releasedAt) === 'sortie'
            ? 'Elle disparaît aussitôt de l’app.'
            : 'Elle ne sortira plus tant qu’une date n’est pas reposée.',
      };
    }
    const late = Date.now() - Date.parse(at);
    const { title, body } = editionReleasedText(e.title);
    lines.splice(1, 0, ['Nouvelle sortie', when(at)]);
    lines.push([
      'Notification',
      announced
        ? `aucune, elle est déjà partie ${when(announced)}`
        : late >= EDITION_ANNOUNCE_WINDOW_MS
          ? 'aucune, la sortie date de plus d’un jour'
          : `${title} / ${body}`,
    ]);
    if (!/^lundi\D*18\D?00$/.test(MONDAY_18.format(new Date(at)))) {
      lines.push(['À noter', 'les éditions sortent d’habitude le lundi à 18 h']);
    }
    const notified = !announced && late < EDITION_ANNOUNCE_WINDOW_MS;
    return {
      title: `${e.releasedAt ? 'Changer la sortie de' : 'Programmer'} l’édition ${quoted(e.title)}`,
      lines,
      warning:
        late >= 0
          ? `Cette date est passée : elle sort tout de suite${notified ? ', et la notification part à tous dans les minutes qui suivent' : ''}.`
          : `${notified ? 'À cette heure, la notification part à tous les membres qui l’acceptent. ' : ''}Dès qu’un membre l’a composée, sa date et ses questions ne changent plus.`,
    };
  },
  async run({ id: wanted, sortie }) {
    const { edition: e } = await editionOf(wanted);
    const at = sortie === null ? null : fromParis(sortie);
    must(await updateEditionAction({ id: wanted, title: e.title, slug: e.slug, releasedAt: at }));
    return {
      text: `Édition ${quoted(e.title)} : ${releaseText(e.releasedAt)} → ${releaseText(at)}.`,
      target: e.title,
      details: { edition: wanted, avant: e.releasedAt, apres: at },
    };
  },
});

export const EDITIONS_TOOLS: readonly ToolDef[] = [
  editions,
  edition,
  enregistrerEdition,
  vignetteEdition,
  programmerEdition,
];

const deletedEdition = (raw: string) => {
  const parsed = editionId.safeParse(Number(raw));
  if (!parsed.success) throw new ToolError(`Pas un numéro d’édition : ${quoted(raw, 40)}`);
  return editionOf(parsed.data);
};

export const EDITIONS_DELETIONS: Record<string, Deletion> = {
  edition: {
    label: 'une édition du lundi que personne n’a composée (id : son numéro)',
    covers: ['editions/actions.ts#deleteEditionAction'],
    async preview(raw) {
      const { edition: e, cases, composed } = await deletedEdition(raw);
      if (composed > 0) {
        throw new ToolError(
          `Composée par ${count(composed, 'membre')} : elle ne se supprime plus.`,
        );
      }
      const state = await loadEditionVignetteState(mobileDb(), e.id);
      if (state?.current) {
        throw new ToolError(
          `Retire d’abord sa vignette ${quoted(state.current.name)}, avec vignette_edition.`,
        );
      }
      if (state?.capsules) {
        throw new ToolError(
          `Elle a déjà donné ${count(state.capsules, 'capsule')} : elle ne se supprime plus.`,
        );
      }
      return {
        title: `Supprimer l’édition ${quoted(e.title)}`,
        lines: [
          ['Sortie', releaseText(e.releasedAt)],
          ['Questions', cases.map((c) => quoted(c.prompt)).join(', ') || 'aucune'],
        ],
      };
    },
    async run(raw) {
      const { edition: e } = await deletedEdition(raw);
      must(await deleteEditionAction(e.id));
      return { text: `Édition supprimée : ${quoted(e.title)}`, target: e.title };
    },
  },
};
