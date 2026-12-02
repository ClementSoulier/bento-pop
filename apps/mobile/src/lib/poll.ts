import { withAbortTimeout } from './abort-timeout';
import { frenchSpacing, glueFinalNumber, groupDigits, pollPercentages } from './article-doc';
import { EPISODES_TIMEOUT_MS } from './episodes';

/**
 * Le sondage de la semaine dans « La table » : le Thermomètre de
 * bento-pop.com, lu et voté depuis l'app. Chantier 38
 * (`docs/UX-38-SONDAGE-DE-LA-SEMAINE.md`).
 *
 * Le sondage vit dans le Supabase de la landing, pas dans celui de l'app :
 * l'app demande à la landing, `GET` et `POST` sur `/api/thermometre/app`, avec
 * le jeton de sa session quand elle en a un. La landing le fait vérifier par
 * le GoTrue de l'app (D10) ; seul un compte gardé vote (D1).
 *
 * Le bandeau ne paraît que s'il a un sondage à montrer : en cours, avant sa
 * date de fin (D12), pas rangé d'une croix par ce compte (D5). Une landing
 * muette, en panne ou d'avant cette route, et il se tait.
 *
 * Tout ici est pur, `fetch`, le jeton et l'heure injectés, pour être testé
 * dans node.
 */

export const POLL_PATH = '/api/thermometre/app';

/** Au-delà, l'appel est abandonné, comme les épisodes de la même landing. */
export const POLL_TIMEOUT_MS = EPISODES_TIMEOUT_MS;

/** Le sondage relu au plus toutes les 5 minutes, et au retour sur La table. */
export const POLL_STALE_MS = 5 * 60 * 1000;

export type PollOption = { id: string; label: string };
export type PollResult = { id: string; votes: number };

export type Poll = {
  id: string;
  /** « Vote · Semaine 49 », l'insécable posée devant le numéro. */
  weekTag: string;
  question: string;
  options: PollOption[];
  /** ISO 8601, ou `null` sans date de fin. */
  endsAt: string | null;
  /** En cours et avant sa date de fin, au moment de la lecture. */
  open: boolean;
  total: number;
  /** La réponse du compte, pour un compte gardé qui a voté. */
  myVote: string | null;
  /** Les voix de chaque réponse, seulement après le vote (D7). */
  results: PollResult[] | null;
};

/** Un refus de la landing, avec son statut HTTP (0 : pas de jeton de session). */
export class PollError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null = null,
  ) {
    super(`Sondage : ${status}${code ? ` ${code}` : ''}`);
    this.name = 'PollError';
  }
}

/** Par compte : un vote et des résultats propres à chacun (`null` sans session). */
export function pollQueryKey(viewerId: string | null) {
  return ['poll', viewerId] as const;
}

/** La croix, par compte et par sondage (D5) : un autre sondage fait revenir le bandeau. */
export function pollDismissKey(userId: string, pollId: string): string {
  return `poll-dismissed:${userId}:${pollId}`;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const nonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

const count = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;

/**
 * Le sondage rendu par la landing, ou `null` : aucun sondage en cours, ou un
 * corps que l'app ne sait pas lire. Les textes reçoivent les insécables de la
 * typographie française (D28 du 36) ; une réponse mal formée écarte le
 * sondage entier, la feuille ne pouvant pas voter pour une réponse amputée.
 */
export function parsePoll(body: unknown): Poll | null {
  if (!isObject(body) || !isObject(body.poll)) return null;
  const raw = body.poll;
  if (!nonEmpty(raw.id) || !nonEmpty(raw.question) || !Array.isArray(raw.options)) return null;
  const options: PollOption[] = [];
  for (const option of raw.options) {
    if (!isObject(option) || !nonEmpty(option.id) || !nonEmpty(option.label)) return null;
    options.push({ id: option.id, label: glueFinalNumber(frenchSpacing(option.label.trim())) });
  }
  if (options.length < 2) return null;
  const total = count(raw.total);
  if (total === null || typeof raw.open !== 'boolean') return null;
  const endsAt = nonEmpty(raw.endsAt) && !Number.isNaN(Date.parse(raw.endsAt)) ? raw.endsAt : null;
  const myVote =
    nonEmpty(raw.myVote) && options.some((option) => option.id === raw.myVote) ? raw.myVote : null;
  let results: PollResult[] | null = null;
  if (myVote && Array.isArray(raw.results)) {
    const byId = new Map<string, number>();
    for (const result of raw.results) {
      const votes = isObject(result) ? count(result.votes) : null;
      if (isObject(result) && nonEmpty(result.id) && votes !== null) byId.set(result.id, votes);
    }
    results = options.map((option) => ({ id: option.id, votes: byId.get(option.id) ?? 0 }));
  }
  return {
    id: raw.id,
    weekTag: nonEmpty(raw.weekTag) ? raw.weekTag.trim().replace(/ (\d)/g, ' $1') : '',
    question: frenchSpacing(raw.question.trim()),
    options,
    endsAt,
    open: raw.open,
    total,
    myVote,
    results,
  };
}

/** Ouvert au vote maintenant : en cours, et sa date de fin pas encore passée (D12). */
export function isPollLive(poll: Poll | null | undefined, now: number): poll is Poll {
  if (!poll || !poll.open) return false;
  return poll.endsAt === null || Date.parse(poll.endsAt) > now;
}

export function shouldShowPollBanner(input: {
  poll: Poll | null | undefined;
  /** `undefined` tant que la croix n'est pas relue : rien ne paraît avant. */
  dismissed: boolean | undefined;
  offline: boolean;
  now: number;
}): boolean {
  return input.dismissed === false && !input.offline && isPollLive(input.poll, input.now);
}

async function errorCode(res: Response): Promise<string | null> {
  const body: unknown = await res.json().catch(() => null);
  return isObject(body) && typeof body.error === 'string' ? body.error : null;
}

/** Le sondage en cours, ou `null`. Lève `PollError` sur tout refus de la landing. */
export async function fetchPoll(
  fetchFn: typeof fetch,
  landingUrl: string,
  token: string | null,
  signal?: AbortSignal,
): Promise<Poll | null> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchFn(`${landingUrl}${POLL_PATH}`, { headers, signal });
  if (!res.ok) throw new PollError(res.status, await errorCode(res));
  return parsePoll(await res.json().catch(() => null));
}

/**
 * Vote, ou change de réponse, pour le compte du jeton. Rend le sondage relu,
 * résultats compris. Lève `PollError` : 403 `not_kept`, 409 `closed`, 400
 * `invalid`, 429, 503.
 */
export async function castPollVote(
  fetchFn: typeof fetch,
  landingUrl: string,
  token: string,
  vote: { pollId: string; optionId: string },
  signal?: AbortSignal,
): Promise<Poll> {
  const res = await fetchFn(`${landingUrl}${POLL_PATH}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ weekId: vote.pollId, optionId: vote.optionId }),
    signal,
  });
  if (!res.ok) throw new PollError(res.status, await errorCode(res));
  const poll = parsePoll(await res.json().catch(() => null));
  if (!poll) throw new PollError(res.status, 'unreadable');
  return poll;
}

/**
 * Les options de React Query pour le sondage, comme celles des articles : un
 * jeton lu à chaque appel (`null` sans session), une panne qui ne réessaie
 * pas, le bandeau se taisant.
 */
export function pollQueryOptions(
  fetchFn: typeof fetch,
  landingUrl: string,
  viewerId: string | null,
  token: () => Promise<string | null>,
  timeoutMs: number = POLL_TIMEOUT_MS,
) {
  return {
    queryKey: pollQueryKey(viewerId),
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<Poll | null> =>
      withAbortTimeout(
        async (attempt) => fetchPoll(fetchFn, landingUrl, await token(), attempt),
        timeoutMs,
        signal,
      ),
    staleTime: POLL_STALE_MS,
    retry: false,
  };
}

export type PollRow = PollOption & {
  votes: number;
  percent: number;
  mine: boolean;
  leading: boolean;
};

/**
 * Les résultats d'un sondage voté, réponse par réponse, les pourcentages au
 * plus fort reste pour totaliser 100 (D14, comme l'article de résultats) ;
 * `null` avant le vote (D7).
 */
export function pollRows(poll: Poll): PollRow[] | null {
  if (!poll.results) return null;
  const votes = poll.options.map(
    (option) => poll.results?.find((result) => result.id === option.id)?.votes ?? 0,
  );
  const percents = pollPercentages(votes);
  const top = Math.max(...votes);
  return poll.options.map((option, i) => ({
    ...option,
    votes: votes[i] ?? 0,
    percent: percents[i] ?? 0,
    mine: option.id === poll.myVote,
    leading: top > 0 && votes[i] === top,
  }));
}

/** « 1 vote », « 1 234 votes », le nombre collé à son mot (D28 du 36). */
export function votesLabel(total: number): string {
  return `${groupDigits(total)} vote${total > 1 ? 's' : ''}`;
}

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function hourLabel(date: Date): string {
  const minutes = date.getMinutes();
  return `${date.getHours()} h${minutes ? ` ${String(minutes).padStart(2, '0')}` : ''}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * La fin du sondage, à l'heure du téléphone : « jusqu'à jeudi 18 h »,
 * « jusqu'à demain 18 h », « jusqu'à 18 h aujourd'hui », « jusqu'au 12
 * décembre » au-delà d'une semaine ; « Ce sondage est terminé » une fois
 * passée ; vide sans date.
 */
export function pollDeadlineLabel(endsAt: string | null, now: number): string {
  if (!endsAt) return '';
  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) return '';
  if (end.getTime() <= now) return 'Ce sondage est terminé';
  const days = Math.round((startOfDay(end) - startOfDay(new Date(now))) / 86_400_000);
  if (days === 0) return `jusqu’à ${hourLabel(end)} aujourd’hui`;
  if (days === 1) return `jusqu’à demain ${hourLabel(end)}`;
  if (days < 7) return `jusqu’à ${DAYS[end.getDay()]} ${hourLabel(end)}`;
  return `jusqu’au ${end.getDate()} ${MONTHS[end.getMonth()]}`;
}

export const POLL_BANNER = {
  eyebrow: 'Le sondage de la semaine',
  voted: 'Tu as voté · Modifier',
  close: 'Masquer le sondage jusqu’au prochain',
} as const;

/** Le bandeau lu d'un bloc (§5.1) : « Le sondage de la semaine : <question>. Ouvre le sondage ». */
export function pollBannerAccessibilityLabel(poll: Pick<Poll, 'question' | 'myVote'>): string {
  const question = poll.question.replace(/ /g, ' ');
  return `${POLL_BANNER.eyebrow} : ${question}${poll.myVote ? '. Tu as voté' : ''}`;
}

export const POLL_SHEET = {
  title: 'Le sondage de la semaine',
  change: 'Changer ma réponse',
  keepTitle: 'Garde ton compte pour voter',
  keepHelp: 'Un vote par compte, modifiable jusqu’à la fin du sondage.',
  keepAction: 'Garder mon compte',
  closed: 'Ce sondage est terminé',
  saved: 'Vote enregistré',
  changed: 'Vote modifié',
  failed: 'Ton vote n’est pas passé. Réessaie dans un instant.',
  closedNow: 'Ce sondage vient de se terminer.',
  unavailable: 'Le sondage ne se charge pas. Vérifie ta connexion et réessaie.',
  retry: 'Réessayer',
} as const;

/** Le message d'un vote refusé, selon la landing. */
export function voteFailureMessage(error: unknown): string {
  if (error instanceof PollError && error.code === 'closed') return POLL_SHEET.closedNow;
  return POLL_SHEET.failed;
}

/** Une réponse lue à la voix : « GTA VI : 41 %, 46 votes, ta réponse ». */
export function pollRowAccessibilityLabel(row: PollRow): string {
  const votes = `${groupDigits(row.votes)} vote${row.votes > 1 ? 's' : ''}`;
  return `${row.label} : ${row.percent} %, ${votes}${row.mine ? ', ta réponse' : ''}${row.leading ? ', en tête' : ''}`;
}
