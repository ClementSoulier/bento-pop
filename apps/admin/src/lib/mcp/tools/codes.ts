import 'server-only';
import * as z from 'zod4';
import {
  checkCodeWordAction,
  createEpisodeCodeAction,
  cutCodeAction,
  updateEpisodeCodeAction,
} from '@/app/(protected)/collection/codes/actions';
import { loadSiteEpisode } from '@/app/(protected)/collection/codes/episodes';
import {
  CODE_REASON_MAX,
  CODE_STATE_LABELS,
  CODE_WORD_MAX,
  CODE_WORD_MIN,
  availableWords,
  codeWindowText,
  defaultLastDay,
  episodeLabel,
  loadCodeAttempts,
  loadCodesEnabled,
  loadEpisodeCases,
  loadEpisodeCode,
  loadEpisodeCodes,
  parisDay,
  parisInputOf,
  proposedOpening,
  type CodeVignette,
  type EpisodeCodeRow,
} from '@/lib/codes';
import { loadCollectionEnabled } from '@/lib/collection';
import { count, fields, fromParis, list, quoted, toParis, when } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { changes } from './collection';
import { id, limit, mobileDb, needOne, parisTime } from './input';

/** Les codes d'épisode : un mot dit à l'antenne, qui donne une vignette pendant sa fenêtre. */

const vignetteName = (v: CodeVignette) => `${quoted(v.name)} de ${quoted(v.seriesName)}`;
const episodeOf = (c: EpisodeCodeRow) =>
  quoted(episodeLabel(c.episodeSeason, c.episodeNumber, c.episodeTitle));
const notReleased = (v: CodeVignette | null) =>
  v && !v.released
    ? `La boîte ${quoted(v.seriesName)} n’est pas sortie (${v.statusLabel.toLocaleLowerCase('fr')}) : tant qu’elle ne l’est pas, le code répond comme un mot inconnu.`
    : null;

async function codeOf(codeId: string): Promise<EpisodeCodeRow> {
  const code = await loadEpisodeCode(mobileDb(), codeId);
  if (!code) throw new ToolError(`Code introuvable : ${codeId}`);
  return code;
}

const codes = defineTool({
  name: 'codes',
  title: 'Voir les codes d’épisode',
  description:
    'Les codes à vignette dits dans les épisodes : fenêtre, état, usages. Rend aussi les vignettes encore sans code et des mots libres. Avec mot : dit s’il est libre.',
  level: 'read',
  input: z.strictObject({
    mot: z.string().max(64).optional().describe('Un mot à vérifier'),
    limite: limit(40),
  }),
  covers: ['collection/codes/actions.ts#checkCodeWordAction'],
  async run({ mot, limite }) {
    if (mot !== undefined) {
      const { word, problem, taken } = must(await checkCodeWordAction(mot)).value;
      return (
        problem ?? `${word} ${taken ? 'a déjà servi : un mot ne sert qu’une fois.' : 'est libre.'}`
      );
    }
    const db = mobileDb();
    const [collectionOn, codesOn, rows, attempts, boxes, words] = await Promise.all([
      loadCollectionEnabled(db),
      loadCodesEnabled(db),
      loadEpisodeCodes(db),
      loadCodeAttempts(db),
      loadEpisodeCases(db),
      availableWords(db),
    ]);
    const free = boxes.flatMap((b) => b.cases.filter((c) => c.liveWord === null));
    return [
      fields([
        [
          'Codes',
          codesOn
            ? collectionOn
              ? 'allumés'
              : 'sans effet, la collection est éteinte'
            : 'éteints',
        ],
        ['Essais ratés depuis un jour', attempts.failedLastDay],
        ['Comptes bloqués en ce moment', attempts.blockedNow],
      ]),
      '',
      'Du plus récent au plus ancien',
      list(
        rows,
        (c) =>
          [
            c.word,
            CODE_STATE_LABELS[c.state],
            episodeOf(c),
            c.vignette ? vignetteName(c.vignette) : 'vignette supprimée',
            codeWindowText(c.opensAt, c.endsAt),
            `${count(c.used, 'compte')}${c.waiting ? `, ${c.waiting} mis de côté` : ''}`,
            c.cutReason && `coupé ${when(c.cutAt)} : ${quoted(c.cutReason)}`,
            (c.state === 'open' || c.state === 'upcoming') && notReleased(c.vignette),
            c.id,
          ]
            .filter(Boolean)
            .join(' | '),
        { empty: 'Aucun code.', max: limite },
      ),
      '',
      'Vignettes d’épisode sans code',
      list(free, (c) => `${vignetteName(c.vignette)} | ${c.vignette.id}`, {
        empty: 'Aucune : il faut une boîte de type episode.',
      }),
      '',
      `Mots libres : ${words.slice(0, 8).join(', ')}`,
    ].join('\n');
  },
});

const enregistrerCode = defineTool({
  name: 'enregistrer_code',
  title: 'Créer ou modifier un code d’épisode',
  description:
    'Sans id, crée le code d’un épisode : épisode, mot et vignette demandés. Il ouvre à la sortie de l’épisode, ou tout de suite si elle est passée, et dure sept jours. Avec id, change les champs donnés ; une fois ouvert, seul son dernier jour change.',
  level: 'write',
  input: z.strictObject({
    id: id('du code à modifier').optional(),
    episode: id('de l’épisode du site').optional(),
    mot: z
      .string()
      .trim()
      .min(CODE_WORD_MIN)
      .max(CODE_WORD_MAX)
      .optional()
      .describe('Lettres et chiffres sans accent. Il ne resservira jamais.'),
    vignette: id('d’une vignette d’une boîte episode').optional(),
    ouverture: parisTime('Ouverture').optional(),
    dernier_jour: z.iso.date().optional().describe('AAAA-MM-JJ, il marche jusqu’à 23 h 59'),
  }),
  covers: [
    'collection/codes/actions.ts#createEpisodeCodeAction',
    'collection/codes/actions.ts#updateEpisodeCodeAction',
  ],
  async run({ id: codeId, episode, mot, vignette, ouverture, dernier_jour }) {
    needOne({ episode, mot, vignette, ouverture, dernier_jour });
    const opening = ouverture && toParis(fromParis(ouverture));

    if (!codeId) {
      if (!episode || !mot || !vignette) {
        throw new ToolError('Pour créer un code, donne l’épisode, le mot et la vignette.');
      }
      const found = await loadSiteEpisode(episode);
      if (!found) throw new ToolError(`Épisode introuvable sur le site : ${episode}`);
      const opensAt = opening ?? parisInputOf(proposedOpening(found.publishedAt, new Date()));
      const newId = must(
        await createEpisodeCodeAction({
          episodeId: episode,
          word: mot,
          vignetteId: vignette,
          opening: opensAt,
          lastDay: dernier_jour ?? defaultLastDay(new Date(fromParis(opensAt))),
        }),
      ).value;
      const code = await codeOf(newId);
      return {
        text: [
          `Code créé : ${code.word}, ${CODE_STATE_LABELS[code.state]}, ${codeWindowText(code.opensAt, code.endsAt)}. Il donne ${vignetteName(code.vignette!)}. Identifiant : ${newId}`,
          notReleased(code.vignette),
        ]
          .filter(Boolean)
          .join('\n'),
        target: code.word,
      };
    }

    const before = await codeOf(codeId);
    if (episode && episode !== before.episodeId) {
      throw new ToolError('Un code garde son épisode : coupe celui-ci et crée-en un autre.');
    }
    must(
      await updateEpisodeCodeAction(codeId, {
        word: mot,
        vignetteId: vignette,
        opening: opening ?? parisInputOf(new Date(before.opensAt)),
        lastDay: dernier_jour ?? parisDay(new Date(before.endsAt)),
      }),
    );
    const after = await codeOf(codeId);
    const done = changes([
      ['mot', before.word, after.word],
      [
        'vignette',
        before.vignette && vignetteName(before.vignette),
        after.vignette && vignetteName(after.vignette),
      ],
      ['ouverture', when(before.opensAt), when(after.opensAt)],
      ['fin', when(before.endsAt), when(after.endsAt)],
    ]);
    return {
      text: done.length
        ? [`Code ${after.word} modifié`, list(done, (c) => c), notReleased(after.vignette)]
            .filter(Boolean)
            .join('\n')
        : 'Rien n’a changé : le code avait déjà ces valeurs.',
      unchanged: done.length === 0,
      target: after.word,
    };
  },
});

const couperCode = defineTool({
  name: 'couper_code',
  title: 'Couper un code d’épisode',
  description: 'Arrête tout de suite un code qui a fui.',
  level: 'yes',
  input: z.strictObject({
    id: id('du code'),
    motif: z.string().trim().min(1).max(CODE_REASON_MAX),
  }),
  covers: ['collection/codes/actions.ts#cutCodeAction'],
  async preview({ id: codeId, motif }) {
    const code = await codeOf(codeId);
    if (code.state === 'cut') throw new ToolError(`Déjà coupé ${when(code.cutAt)}.`);
    return {
      title: `Couper le code ${code.word}`,
      lines: [
        ['Épisode', episodeOf(code)],
        ['État', `${CODE_STATE_LABELS[code.state]}, ${codeWindowText(code.opensAt, code.endsAt)}`],
        [
          'Déjà donné',
          code.used + code.waiting
            ? `à ${count(code.used, 'compte')}, ${code.waiting} mis de côté : ces vignettes restent`
            : 'à personne',
        ],
        ['Motif, gardé au back-office', quoted(motif)],
      ],
      warning: 'Un code coupé ne se rouvre pas, et son mot ne resservira jamais.',
    };
  },
  async run({ id: codeId, motif }) {
    const code = await codeOf(codeId);
    must(await cutCodeAction(codeId, motif));
    return {
      text: `Code ${code.word} coupé. Les vignettes déjà données restent. L’épisode et sa vignette peuvent recevoir un autre code.`,
      target: code.word,
    };
  },
});

export const CODES_TOOLS: readonly ToolDef[] = [codes, enregistrerCode, couperCode];
