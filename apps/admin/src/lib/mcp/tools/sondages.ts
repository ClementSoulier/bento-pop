import 'server-only';
import * as z from 'zod4';
import { archivePoll, deletePoll, publishPoll, savePoll } from '@/app/(protected)/polls/actions';
import type { PollOption, PollRow } from '@/app/(protected)/polls/PollsClient';
import { loadPolls } from '@/app/(protected)/polls/load';
import { pollPercentages } from '@/lib/blog/poll';
import { slugify } from '@/lib/slugify';
import { count, list, patch, quoted, when } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import type { Deletion } from './deletions';
import { id, limit, needOne, parisTime, plain } from './input';
import { changes, loaded, moment, sitePage } from './site-common';

/** Le Thermomètre Pop Culture : le sondage de la semaine sur bento-pop.com et dans l'app. */

type Polls = Awaited<ReturnType<typeof loadPolls>>;

const isOver = (p: PollRow) => Date.parse(p.ends_at) <= Date.now();
const stateOf = (p: PollRow) =>
  p.is_current
    ? isOver(p)
      ? 'affiché, votes clos'
      : 'en cours'
    : isOver(p) || p.total_votes > 0
      ? 'archivé'
      : 'brouillon';

function find({ polls }: Polls, pollId: string): PollRow {
  const poll = polls.find((p) => p.id === pollId);
  if (!poll) throw new ToolError(`Sondage introuvable : ${pollId}`);
  return poll;
}

const votesFor = ({ results }: Polls, pollId: string, optionId: string) =>
  results.find((r) => r.week_id === pollId && r.option_id === optionId)?.votes ?? 0;

const sondages = defineTool({
  name: 'sondages_site',
  title: 'Voir les sondages du Thermomètre',
  description:
    'Les sondages de bento-pop.com et de l’app, le plus récent d’abord : état, clôture, votes par réponse.',
  level: 'read',
  input: z.strictObject({ limite: limit(10, 100) }),
  async run({ limite }) {
    const data = loaded(await loadPolls());
    return `${count(data.polls.length, 'sondage')}\n${list(
      data.polls,
      (p) => {
        const votes = p.options.map((o) => votesFor(data, p.id, o.id));
        const shares = pollPercentages(votes);
        return [
          `${quoted(p.question)} | ${p.week_tag} | ${stateOf(p)} | clôture ${when(p.ends_at)} | ${count(p.total_votes, 'vote')} | ${p.id}`,
          ...p.options.map(
            (o, i) =>
              `  ${o.id} : ${quoted(o.label)}, ${count(votes[i]!, 'vote')} (${shares[i]} %)`,
          ),
        ].join('\n');
      },
      { max: limite },
    )}`;
  },
});

/** Un identifiant lisible et libre : les votes y restent attachés, il ne change plus ensuite. */
function optionId(label: string, taken: Set<string>): string {
  const base = slugify(label).slice(0, 36) || 'reponse';
  let free = base;
  for (let i = 2; taken.has(free); i++) free = `${base}-${i}`;
  taken.add(free);
  return free;
}

const enregistrerSondage = defineTool({
  name: 'enregistrer_sondage',
  title: 'Préparer ou modifier un sondage',
  description:
    'Prépare un sondage en brouillon, ou change les champs donnés si id est fourni. Pour le mettre en ligne : ouvrir_sondage. Modifier celui en cours se voit aussitôt.',
  level: 'write',
  input: z.strictObject({
    id: id('du sondage à modifier').optional(),
    question: z.string().trim().min(1).max(280).optional(),
    reponses: z
      .array(
        z.strictObject({
          texte: z.string().trim().min(1).max(120),
          id: z
            .string()
            .trim()
            .min(1)
            .max(40)
            .optional()
            .describe('Pour renommer une réponse sans perdre ses votes'),
        }),
      )
      .min(2)
      .max(8)
      .optional()
      .describe(
        'La liste complète, dans l’ordre. Une réponse au même texte garde ses votes ; une réponse absente est retirée',
      ),
    etiquette: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .optional()
      .describe('La pastille au-dessus de la question, « Vote · Semaine 51 »'),
    cloture: parisTime('Fin des votes').optional(),
  }),
  covers: ['polls/actions.ts#savePoll'],
  async run({ id: pollId, question, reponses, etiquette, cloture }) {
    const data = loaded(await loadPolls());
    const poll = pollId ? find(data, pollId) : null;
    if (poll) needOne({ question, reponses, etiquette, cloture });

    const before = poll?.options ?? [];
    const same = (r: { texte: string; id?: string }) =>
      before.find((o) => (r.id ? o.id === r.id : plain(o.label) === plain(r.texte)));
    for (const r of reponses ?? []) {
      if (r.id && !same(r))
        throw new ToolError(
          `Ce sondage n’a pas de réponse ${quoted(r.id)}. Pour une nouvelle réponse, ne donne pas d’id.`,
        );
    }
    const taken = new Set(before.map((o) => o.id));
    const options = reponses?.map(
      (r): PollOption => ({ id: same(r)?.id ?? optionId(r.texte, taken), label: r.texte }),
    );
    if (options && new Set(options.map((o) => plain(o.label))).size !== options.length) {
      throw new ToolError('Deux réponses ont le même texte.');
    }
    const ends_at = cloture && moment(cloture, poll?.ends_at);

    if (!poll) {
      if (!question || !options || !etiquette || !ends_at) {
        throw new ToolError('Un nouveau sondage demande question, reponses, etiquette et cloture.');
      }
      const res = must(await savePoll({ question, options, week_tag: etiquette, ends_at }));
      return {
        text: `Sondage préparé, pas encore en ligne : ${quoted(question)}, clôture ${when(ends_at)}. Identifiant : ${res.id}`,
        target: question,
        details: { sondage: res.id, cree: true },
      };
    }
    const next = patch(poll, {
      question,
      options,
      week_tag: etiquette,
      ends_at: ends_at || undefined,
    });
    const done = changes(poll, next, {
      question: 'question',
      options: ['réponses', (all) => all.map((o) => quoted(o.label)).join(', ')],
      week_tag: 'étiquette',
      ends_at: ['clôture', when],
    });
    if (done.length === 0)
      return { text: 'Rien n’a changé : le sondage avait déjà ces valeurs.', unchanged: true };
    must(
      await savePoll({
        id: poll.id,
        question: next.question,
        options: next.options,
        week_tag: next.week_tag,
        ends_at: next.ends_at,
      }),
    );
    const lost = before
      .filter((o) => !next.options.some((n) => n.id === o.id))
      .map((o) => ({ ...o, votes: votesFor(data, poll.id, o.id) }))
      .filter((o) => o.votes > 0);
    return {
      text: [
        `Sondage ${quoted(next.question)} (${stateOf(next)})`,
        list(done, (c) => c),
        ...lost.map(
          (o) =>
            `${count(o.votes, 'vote')} pour ${quoted(o.label)} ne ${o.votes > 1 ? 'comptent' : 'compte'} plus.`,
        ),
      ].join('\n'),
      target: next.question,
      details: { sondage: poll.id, changements: done },
    };
  },
});

/** La clôture est faite même quand l'article de résultats échoue : le dire, sans parler d'échec. */
function closing(result: Awaited<ReturnType<typeof publishPoll>>): string[] {
  if (!result.ok && result.done) return [result.error];
  return (must(result).articles ?? []).map(
    (slug) => `Article de résultats publié : ${sitePage(`/blog/${slug}`)}`,
  );
}

const ouvrirSondage = defineTool({
  name: 'ouvrir_sondage',
  title: 'Mettre un sondage en ligne',
  description:
    'Met un sondage en ligne sur le site et dans l’app. Celui en cours se ferme, et ses résultats paraissent aussitôt sur le blog.',
  level: 'write',
  input: z.strictObject({ id: id('du sondage') }),
  covers: ['polls/actions.ts#publishPoll'],
  async run({ id: pollId }) {
    const data = loaded(await loadPolls());
    const poll = find(data, pollId);
    if (poll.is_current) return { text: 'Ce sondage est déjà en ligne.', unchanged: true };
    if (isOver(poll)) {
      throw new ToolError(
        `Sa clôture est passée (${when(poll.ends_at)}) : personne ne pourrait voter. Change-la d’abord avec enregistrer_sondage.`,
      );
    }
    const replaced = data.polls.find((p) => p.is_current);
    const results = closing(await publishPoll(pollId));
    return {
      text: [
        `En ligne : ${quoted(poll.question)}, votes ouverts jusqu’au ${when(poll.ends_at)}.`,
        ...(replaced
          ? [`Fermé : ${quoted(replaced.question)}, ${count(replaced.total_votes, 'vote')}.`]
          : []),
        ...results,
      ].join('\n'),
      target: poll.question,
      details: { sondage: pollId, ferme: replaced?.question, suite: results },
    };
  },
});

const cloreSondage = defineTool({
  name: 'clore_sondage',
  title: 'Fermer le sondage en ligne',
  description:
    'Retire le sondage en cours du site et de l’app, et publie ses résultats sur le blog s’il a reçu des votes. Le site n’a alors plus de sondage : ouvrir_sondage en met un autre à la place.',
  level: 'write',
  input: z.strictObject({ id: id('du sondage en cours') }),
  covers: ['polls/actions.ts#archivePoll'],
  async run({ id: pollId }) {
    const poll = find(loaded(await loadPolls()), pollId);
    if (!poll.is_current) throw new ToolError(`Ce sondage n’est pas en ligne (${stateOf(poll)}).`);
    const results = closing(await archivePoll(pollId));
    return {
      text: [
        `Fermé : ${quoted(poll.question)}, ${count(poll.total_votes, 'vote')}.`,
        ...results,
      ].join('\n'),
      target: poll.question,
      details: { sondage: pollId, suite: results },
    };
  },
});

export const SONDAGES_TOOLS: readonly ToolDef[] = [
  sondages,
  enregistrerSondage,
  ouvrirSondage,
  cloreSondage,
];

export const SONDAGES_DELETIONS: Record<string, Deletion> = {
  sondage: {
    label: 'un sondage du Thermomètre et ses votes',
    covers: ['polls/actions.ts#deletePoll'],
    async preview(pollId) {
      const poll = find(loaded(await loadPolls()), pollId);
      return {
        title: `Supprimer le sondage ${quoted(poll.question)}`,
        lines: [
          ['État', stateOf(poll)],
          ['Votes effacés', `${poll.total_votes}`],
          ...(poll.is_current
            ? [['En ligne', 'le site et l’app n’auront plus de sondage'] as const]
            : []),
        ],
        warning: 'Les votes sont perdus. Un article de résultats déjà publié garde ses chiffres.',
      };
    },
    async run(pollId) {
      const poll = find(loaded(await loadPolls()), pollId);
      must(await deletePoll(pollId));
      return {
        text: `Sondage supprimé : ${quoted(poll.question)}, avec ${count(poll.total_votes, 'vote')}.`,
        target: poll.question,
      };
    },
  },
};
