import 'server-only';
import * as z from 'zod4';
import {
  createCardLotAction,
  cutCardAction,
  cutCardLotAction,
  rotateStandAction,
  saveFairAction,
  setStandStateAction,
} from '@/app/(protected)/collection/evenements/actions';
import { loadAgenda } from '@/app/(protected)/collection/evenements/load';
import { CODE_REASON_MAX, loadCodesEnabled, parisDay } from '@/lib/codes';
import { loadCollectionEnabled } from '@/lib/collection';
import { CARD_STATE_LABELS, firstCardSerial, loadCards } from '@/lib/fair-cards';
import {
  FAIR_DAYS_MAX,
  FAIR_DEFAULT_STOCK,
  FAIR_NAME_MAX,
  FAIR_PLACE_MAX,
  FAIR_TOTAL_MAX,
  STAND_STATE_LABELS,
  agendaChoices,
  dayLabel,
  fairDatesLabel,
  fairDays,
  fairFormOf,
  fairPhase,
  fairWarnings,
  fillDays,
  loadFair,
  loadFairs,
  shiftFair,
  standGestures,
  stockSplit,
  type Fair,
  type FairDayForm,
  type FairForm,
  type FairLegendary,
  type StandState,
} from '@/lib/fairs';
import { adminUrl } from '../config';
import { count, day, fields, list, patch, quoted, when } from '../format';
import { ToolError, defineTool, must, type Preview, type ToolDef } from '../tool';
import { resolveImage } from '../uploads';
import { changes } from './collection';
import { id, image, mobileDb, needOne } from './input';

/**
 * Les salons : la boîte d'un événement, une légendaire par jour, l'écran du stand et les
 * cartes. Le lien de l'écran et les codes des cartes donnent des vignettes à qui les a :
 * aucun outil ne les rend, ils se lisent au back-office.
 */

const PHASES = { before: 'à venir', during: 'en cours', after: 'terminé' } as const;

const pageOf = (fair: Fair) => `${adminUrl()}/collection/evenements/${fair.seriesId}`;
const nameOf = (fair: Fair) => quoted(fair.sheet?.name ?? fair.seriesName);

async function fairOf(seriesId: string): Promise<Fair> {
  const fair = await loadFair(mobileDb(), seriesId);
  if (!fair) throw new ToolError(`Aucune boîte d’événement avec cet identifiant : ${seriesId}`);
  return fair;
}

/** Un salon dont la fiche est remplie. */
async function openFair(seriesId: string) {
  const fair = await fairOf(seriesId);
  if (!fair.sheet)
    throw new ToolError('La fiche de ce salon est vide : remplis-la avec enregistrer_salon.');
  return { fair, sheet: fair.sheet };
}

async function warningsOf(fair: Fair): Promise<string[]> {
  const db = mobileDb();
  const [collectionOn, codesOn] = await Promise.all([
    loadCollectionEnabled(db),
    loadCodesEnabled(db),
  ]);
  return fairWarnings({
    collectionOn,
    codesOn,
    released: fair.released,
    statusLabel: fair.statusLabel,
    legendaries: fair.legendaries,
    openDays: fair.sheet ? fairDays(fair.sheet.startsOn, fair.sheet.endsOn) : [],
  });
}

const salons = defineTool({
  name: 'salons',
  title: 'Voir les salons de la collection',
  description:
    'Les salons où l’app donne des vignettes, un par boîte d’événement, et les événements à venir de l’agenda du site dont partir pour remplir une fiche.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const now = new Date();
    const [fairs, agenda] = await Promise.all([loadFairs(mobileDb(), now), loadAgenda()]);
    return [
      list(
        fairs,
        (f) =>
          [
            nameOf(f),
            f.sheet
              ? `${fairDatesLabel(f.sheet.startsOn, f.sheet.endsOn)}, ${PHASES[fairPhase(f.sheet, now)]}`
              : 'fiche à remplir',
            f.sheet && quoted(f.sheet.place),
            f.sheet && `écran ${STAND_STATE_LABELS[f.sheet.standState]}`,
            `boîte ${quoted(f.seriesName)} ${f.statusLabel.toLocaleLowerCase('fr')}`,
            count(f.legendaries.length, 'légendaire'),
            f.seriesId,
          ]
            .filter(Boolean)
            .join(' | '),
        { empty: 'Aucun salon : il faut une boîte de type event.' },
      ),
      '',
      'À venir à l’agenda du site',
      list(
        agendaChoices(agenda).filter((a) => a.endsOn >= parisDay(now)),
        (a) =>
          `${quoted(a.title)} | ${fairDatesLabel(a.startsOn, a.endsOn)} | ${quoted(a.place)} | ${a.id}`,
      ),
    ].join('\n');
  },
});

function legendaryText(l: FairLegendary): string {
  return [
    quoted(l.name),
    l.day ? `${dayLabel(l.day)}, ${stockSplit(l.total, l.cards)}` : 'sans jour',
    l.day && `${l.qrGiven} données au QR`,
    l.cards > 0 &&
      (l.lotId
        ? `cartes tirées ${when(l.lotCreatedAt)} : ${l.cardsUsed} utilisées, ${l.cardsWaiting} de côté, ${l.cardsCut} coupées${l.lotCutAt ? `, lot coupé ${when(l.lotCutAt)}` : ''}`
        : 'cartes pas encore tirées'),
    l.frozen && 'jour et tirage figés',
    l.id,
  ]
    .filter(Boolean)
    .join(' | ');
}

const salon = defineTool({
  name: 'salon',
  title: 'Voir un salon',
  description:
    'Un salon de la collection : fiche, écran du stand, légendaire de chaque jour, ce qui est parti et ce qui l’empêcherait de marcher. Ne rend jamais le lien de l’écran ni les codes des cartes.',
  level: 'read',
  input: z.strictObject({
    id: id('de la boîte d’événement'),
    cartes: z
      .boolean()
      .default(false)
      .describe('Liste aussi les cartes utilisées, de côté ou coupées'),
  }),
  async run({ id: seriesId, cartes }) {
    const fair = await fairOf(seriesId);
    const s = fair.sheet;
    const warnings = await warningsOf(fair);
    const cards: string[] = [];
    if (cartes) {
      for (const l of fair.legendaries) {
        if (!l.lotId) continue;
        const seen = (await loadCards(mobileDb(), l.lotId)).filter((c) => c.state !== 'free');
        cards.push(
          '',
          `Cartes de ${quoted(l.name)}`,
          list(
            seen,
            (c) =>
              [
                `n° ${c.serial}`,
                CARD_STATE_LABELS[c.state],
                when(c.at),
                c.userId && (c.pseudo ? `@${c.pseudo}` : 'compte sans pseudo'),
                c.cutReason && quoted(c.cutReason),
              ]
                .filter(Boolean)
                .join(' | '),
            { empty: 'Toutes encore à donner.', max: 200 },
          ),
        );
      }
    }
    return [
      fields([
        ['Salon', s ? quoted(s.name) : 'fiche à remplir'],
        [
          'Dates',
          s && `${fairDatesLabel(s.startsOn, s.endsOn)}, ${PHASES[fairPhase(s, new Date())]}`,
        ],
        ['Lieu', s && quoted(s.place)],
        ['Stand', s?.stand && quoted(s.stand)],
        ['Logo', s && (s.logoUrl ?? 'aucun')],
        ['Écran du stand', s && STAND_STATE_LABELS[s.standState]],
        ['Boîte', `${quoted(fair.seriesName)}, ${fair.statusLabel.toLocaleLowerCase('fr')}`],
        ['Identifiant', fair.seriesId],
        ['Page, avec le lien de l’écran et l’impression des cartes', pageOf(fair)],
      ]),
      '',
      'Légendaires',
      list(fair.legendaries, legendaryText, { empty: 'Aucune : ajoute-en à la boîte.' }),
      ...cards,
      ...(warnings.length ? ['', 'Avant le salon', list(warnings, (w) => w)] : []),
    ].join('\n');
  },
});

const stockText = (d: FairDayForm | undefined) =>
  d?.day ? `${dayLabel(d.day)}, ${d.total} exemplaires dont ${d.cards || 0} cartes` : 'sans jour';

const enregistrerSalon = defineTool({
  name: 'enregistrer_salon',
  title: 'Remplir ou modifier un salon',
  description: `Remplit la fiche du salon d’une boîte d’événement, ou change les champs donnés. Agenda la préremplit. Les légendaires sans jour reçoivent les jours libres, ${FAIR_DEFAULT_STOCK.total} exemplaires dont ${FAIR_DEFAULT_STOCK.cards} cartes, quand les dates sont données sans jours. Changer du sans au décale tout le salon.`,
  level: 'write',
  input: z.strictObject({
    id: id('de la boîte d’événement'),
    agenda: id('d’un événement de l’agenda, rendu par salons').optional(),
    nom: z
      .string()
      .trim()
      .min(1)
      .max(FAIR_NAME_MAX)
      .optional()
      .describe('Sur la vignette et au dos des cartes'),
    lieu: z.string().trim().min(1).max(FAIR_PLACE_MAX).optional(),
    stand: z.string().trim().max(FAIR_PLACE_MAX).optional(),
    du: z.iso.date().optional().describe('Premier jour, AAAA-MM-JJ'),
    au: z.iso.date().optional().describe(`Dernier jour, ${FAIR_DAYS_MAX} jours au plus`),
    logo: image.optional(),
    jours: z
      .array(
        z.strictObject({
          vignette: id('de la légendaire'),
          jour: z.iso.date().nullable().optional().describe('null pour lui retirer son jour'),
          tirage: z.number().int().min(1).max(FAIR_TOTAL_MAX).optional(),
          cartes: z
            .number()
            .int()
            .min(0)
            .max(FAIR_TOTAL_MAX)
            .optional()
            .describe('Combien du tirage partent en cartes imprimées, les derniers numéros'),
        }),
      )
      .max(FAIR_DAYS_MAX)
      .optional()
      .describe('Une seule légendaire par jour. Celles qui ne sont pas citées gardent leur jour.'),
  }),
  covers: ['collection/evenements/actions.ts#saveFairAction'],
  async run({ id: seriesId, agenda, nom, lieu, stand, du, au, logo, jours }) {
    needOne({ agenda, nom, lieu, stand, du, au, logo, jours });
    const fair = await fairOf(seriesId);
    const before = fairFormOf(fair);
    const frozen = fair.legendaries.some((l) => l.frozen);
    let form: FairForm = before;

    if (agenda) {
      const choice = agendaChoices(await loadAgenda()).find((a) => a.id === agenda);
      if (!choice)
        throw new ToolError(
          'Événement introuvable à l’agenda du site : l’outil salons rend ceux à venir.',
        );
      form = {
        ...form,
        agendaId: choice.id,
        name: [...choice.title].length <= FAIR_NAME_MAX ? choice.title : form.name,
        place: choice.place,
        stand: choice.stand || form.stand,
        // Des numéros sont partis : les jours ne suivent plus l'agenda, comme à l'écran.
        ...(frozen ? {} : { startsOn: choice.startsOn, endsOn: choice.endsOn }),
      };
      if (!form.name && !nom) {
        throw new ToolError(
          `${quoted(choice.title)} dépasse ${FAIR_NAME_MAX} signes : donne un nom plus court.`,
        );
      }
    }
    if (du && !au && !agenda && fair.sheet && !frozen) form = shiftFair(form, du);
    form = patch(form, {
      name: nom,
      place: lieu,
      stand,
      startsOn: du,
      endsOn: au,
      logoUrl: logo && (await resolveImage(logo, ['logo_salon'])).url,
    });
    if (jours) {
      const unknown = jours.find((j) => !form.days.some((d) => d.vignetteId === j.vignette));
      if (unknown) throw new ToolError(`Pas une légendaire de cette boîte : ${unknown.vignette}`);
      form = {
        ...form,
        days: form.days.map((d) => {
          const given = jours.find((j) => j.vignette === d.vignetteId);
          if (!given) return d;
          return {
            ...d,
            day: given.jour === undefined ? d.day : (given.jour ?? ''),
            total: String(given.tirage ?? (d.total || FAIR_DEFAULT_STOCK.total)),
            cards: String(given.cartes ?? (d.cards || FAIR_DEFAULT_STOCK.cards)),
          };
        }),
      };
      const dayless = form.days.find(
        (d) => !d.day && jours.some((j) => j.vignette === d.vignetteId && j.jour === undefined),
      );
      if (dayless)
        throw new ToolError('Cette légendaire n’a pas encore de jour : donne-le avec son tirage.');
    } else if (agenda || du || au) {
      const open = fairDays(form.startsOn, form.endsOn);
      // Un jour sorti du salon se redonne à partir des jours libres, sauf s'il est figé.
      const kept = form.days.map((d) =>
        d.day &&
        !open.includes(d.day) &&
        !fair.legendaries.find((l) => l.id === d.vignetteId)?.frozen
          ? { ...d, day: '' }
          : d,
      );
      form = { ...form, days: fillDays(kept, form.startsOn, form.endsOn) };
    }

    const done = changes([
      ['nom', before.name, form.name],
      ['lieu', before.place, form.place],
      ['stand', before.stand, form.stand],
      [
        'premier jour',
        before.startsOn && day(before.startsOn),
        form.startsOn && day(form.startsOn),
      ],
      ['dernier jour', before.endsOn && day(before.endsOn), form.endsOn && day(form.endsOn)],
      ['logo', before.logoUrl, form.logoUrl],
      ...fair.legendaries.map(
        (l) =>
          [
            quoted(l.name),
            stockText(before.days.find((d) => d.vignetteId === l.id)),
            stockText(form.days.find((d) => d.vignetteId === l.id)),
          ] as const,
      ),
    ]);
    if (done.length === 0 && form.agendaId === before.agendaId) {
      return { text: 'Rien n’a changé : la fiche avait déjà ces valeurs.', unchanged: true };
    }
    must(await saveFairAction(seriesId, form));
    const after = await fairOf(seriesId);
    const warnings = await warningsOf(after);
    return {
      text: [
        `Salon ${nameOf(after)} ${fair.sheet ? 'modifié' : 'enregistré'}`,
        list(done, (c) => c, { empty: '- rattaché à l’agenda' }),
        ...(warnings.length ? ['Avant le salon', list(warnings, (w) => w)] : []),
      ].join('\n'),
      target: after.sheet?.name,
    };
  },
});

const STAND_GESTURES = {
  ouvrir: 'live',
  pause: 'paused',
  arreter: 'stopped',
} as const satisfies Record<string, StandState>;
type StandGesture = keyof typeof STAND_GESTURES;

const ecranStand = defineTool({
  name: 'ecran_stand',
  title: 'Ouvrir ou arrêter l’écran du stand',
  description:
    'Ouvre, met en pause ou arrête l’écran à QR d’un salon ; il suit dans les trois secondes. En pause ou arrêté, plus aucun QR ne marche, les cartes si.',
  level: 'write',
  input: z.strictObject({
    id: id('de la boîte d’événement'),
    geste: z.enum(Object.keys(STAND_GESTURES) as [StandGesture, ...StandGesture[]]),
  }),
  covers: ['collection/evenements/actions.ts#setStandStateAction'],
  async run({ id: seriesId, geste }) {
    const { fair, sheet } = await openFair(seriesId);
    const to = STAND_GESTURES[geste];
    if (sheet.standState === to) {
      return {
        text: `Rien n’a changé : l’écran est déjà ${STAND_STATE_LABELS[to]}.`,
        unchanged: true,
      };
    }
    if (!standGestures(sheet.standState).some((g) => g.to === to)) {
      throw new ToolError(
        `Geste impossible. État de l’écran : ${STAND_STATE_LABELS[sheet.standState]}.`,
      );
    }
    must(await setStandStateAction(seriesId, to));
    const warnings = to === 'live' ? await warningsOf(fair) : [];
    return {
      text: [
        `Écran du salon ${nameOf(fair)} : ${STAND_STATE_LABELS[sheet.standState]} → ${STAND_STATE_LABELS[to]}.`,
        ...(to === 'live'
          ? [`Son lien, à ouvrir sur la télé ou la tablette du stand, se copie sur ${pageOf(fair)}`]
          : []),
        ...(warnings.length ? ['À régler', list(warnings, (w) => w)] : []),
      ].join('\n'),
      target: sheet.name,
    };
  },
});

const changerLienStand = defineTool({
  name: 'changer_lien_stand',
  title: 'Changer le lien de l’écran du stand',
  description:
    'Remplace le lien de l’écran d’un salon, s’il a fui. Le nouveau se copie au back-office, il n’est jamais rendu ici.',
  level: 'yes',
  input: z.strictObject({ id: id('de la boîte d’événement') }),
  covers: ['collection/evenements/actions.ts#rotateStandAction'],
  async preview({ id: seriesId }) {
    const { fair, sheet } = await openFair(seriesId);
    return {
      title: `Changer le lien de l’écran du salon ${nameOf(fair)}`,
      lines: [
        [
          'Dates',
          `${fairDatesLabel(sheet.startsOn, sheet.endsOn)}, ${PHASES[fairPhase(sheet, new Date())]}`,
        ],
        ['Écran', STAND_STATE_LABELS[sheet.standState]],
      ],
      warning:
        'L’écran du stand s’éteint et son QR ne vaut plus rien, tant que personne n’ouvre le nouveau lien sur place. L’ancien ne revient pas.',
    };
  },
  async run({ id: seriesId }) {
    const { fair, sheet } = await openFair(seriesId);
    must(await rotateStandAction(seriesId));
    return {
      text: `Lien de l’écran changé pour ${nameOf(fair)}. Le nouveau se copie sur ${pageOf(fair)}, puis s’ouvre sur l’écran du stand.`,
      target: sheet.name,
    };
  },
});

async function legendaryOf(seriesId: string, vignetteId: string) {
  const { fair, sheet } = await openFair(seriesId);
  const legendary = fair.legendaries.find((l) => l.id === vignetteId);
  if (!legendary) throw new ToolError(`Pas une légendaire de ce salon : ${vignetteId}`);
  return { fair, sheet, legendary };
}

const cartesSalon = defineTool({
  name: 'cartes_salon',
  title: 'Tirer ou couper les cartes d’un salon',
  description:
    'Tire les cartes à code d’une légendaire, à imprimer avant le salon, ou coupe celles qui n’ont pas servi : tout le lot, ou une seule avec numero. Les codes ne sont jamais rendus ici.',
  level: 'yes',
  input: z.strictObject({
    id: id('de la boîte d’événement'),
    vignette: id('de la légendaire'),
    geste: z.enum(['tirer', 'couper']),
    numero: z
      .number()
      .int()
      .min(1)
      .max(FAIR_TOTAL_MAX)
      .optional()
      .describe('Pour couper une seule carte'),
    motif: z.string().trim().min(1).max(CODE_REASON_MAX).optional().describe('Pour couper'),
  }),
  covers: [
    'collection/evenements/actions.ts#createCardLotAction',
    'collection/evenements/actions.ts#cutCardLotAction',
    'collection/evenements/actions.ts#cutCardAction',
  ],
  async preview({ id: seriesId, vignette, geste, numero, motif }): Promise<Preview> {
    const { sheet, legendary: l } = await legendaryOf(seriesId, vignette);
    const about = [
      ['Salon', quoted(sheet.name)],
      ['Légendaire', `${quoted(l.name)}, ${l.day ? dayLabel(l.day) : 'sans jour'}`],
    ] as const;
    if (geste === 'tirer') {
      if (numero !== undefined || motif)
        throw new ToolError('Le numéro et le motif ne servent qu’à couper.');
      if (l.lotId)
        throw new ToolError(
          `Ses cartes sont déjà tirées, ${when(l.lotCreatedAt)} : elles se réimpriment depuis la page du salon.`,
        );
      if (!l.day || l.cards === 0)
        throw new ToolError(
          'Aucune carte prévue pour elle : règle son jour et ses cartes avec enregistrer_salon.',
        );
      return {
        title: `Tirer ${count(l.cards, 'carte')} à code`,
        lines: [
          ...about,
          ['Cartes', `${l.cards}, du n° ${firstCardSerial(l)} au n° ${l.total}`],
          ['Tirage complet', stockSplit(l.total, l.cards)],
        ],
        warning:
          'Un seul tirage par légendaire : après, son jour et son nombre d’exemplaires ne changent plus.',
      };
    }
    if (!motif) throw new ToolError('Dis pourquoi on coupe : motif.');
    if (!l.lotId) throw new ToolError('Ses cartes ne sont pas encore tirées : rien à couper.');
    const cards = await loadCards(mobileDb(), l.lotId);
    if (numero !== undefined) {
      const card = cards.find((c) => c.serial === numero);
      if (!card)
        throw new ToolError(
          `Pas de carte n° ${numero} : elles vont du n° ${firstCardSerial(l)} au n° ${l.total}.`,
        );
      if (card.state !== 'free')
        throw new ToolError(
          `La carte n° ${numero} est ${CARD_STATE_LABELS[card.state]} : elle ne se coupe plus.`,
        );
      return {
        title: `Couper la carte n° ${numero}`,
        lines: [...about, ['Motif, gardé au back-office', quoted(motif)]],
        warning: 'Elle ne marchera plus, même retrouvée.',
      };
    }
    const free = cards.filter((c) => c.state === 'free').length;
    if (l.lotCutAt || free === 0) throw new ToolError('Plus aucune carte à couper dans ce lot.');
    return {
      title: `Couper tout le lot de cartes de ${quoted(l.name)}`,
      lines: [
        ...about,
        ['Cartes qui ne marcheront plus', String(free)],
        [
          'Cartes déjà utilisées ou de côté',
          `${l.cardsUsed + l.cardsWaiting}, les vignettes restent`,
        ],
        ['Motif, gardé au back-office', quoted(motif)],
      ],
      warning: 'Un lot coupé ne se refait pas : ces exemplaires sont perdus.',
    };
  },
  async run({ id: seriesId, vignette, geste, numero, motif }) {
    const { fair, legendary: l } = await legendaryOf(seriesId, vignette);
    if (geste === 'tirer') {
      must(await createCardLotAction(seriesId, vignette));
      return {
        text: `${count(l.cards, 'carte tirée', 'cartes tirées')} pour ${quoted(l.name)}, du n° ${firstCardSerial(l)} au n° ${l.total}. Elles s’impriment depuis ${pageOf(fair)}, bouton « Imprimer » : leurs codes ne se lisent que là. Qui a la carte a la vignette.`,
        target: l.name,
      };
    }
    if (numero !== undefined) {
      must(await cutCardAction(seriesId, vignette, numero, motif!));
      return {
        text: `La carte n° ${numero} de ${quoted(l.name)} ne marche plus.`,
        target: `${l.name}, n° ${numero}`,
      };
    }
    const cut = must(await cutCardLotAction(seriesId, vignette, motif!)).value;
    return {
      text: `Lot de ${quoted(l.name)} coupé : ${count(cut, 'carte ne marche', 'cartes ne marchent')} plus.`,
      target: l.name,
    };
  },
});

export const SALONS_TOOLS: readonly ToolDef[] = [
  salons,
  salon,
  enregistrerSalon,
  ecranStand,
  changerLienStand,
  cartesSalon,
];
