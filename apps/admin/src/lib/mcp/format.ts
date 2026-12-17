import { ToolError } from './tool';

/** Mise en texte des réponses, et lecture des dates : tout est en heure de Paris. */

const DATE_TIME = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});
const DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});

export const when = (iso: string | null | undefined) =>
  iso ? DATE_TIME.format(new Date(iso)) : 'jamais';
export const day = (iso: string | null | undefined) =>
  iso ? DATE.format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso)) : 'sans date';

export const yesNo = (value: boolean) => (value ? 'oui' : 'non');
export const euros = (cents: number) =>
  `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
export const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

/**
 * Un texte écrit par un membre ou un visiteur, sur une ligne et entre guillemets. Les
 * consignes de connexion disent à Claude que c'est une donnée, jamais une demande.
 */
export function quoted(text: string | null | undefined, max = 400): string {
  const flat = (text ?? '').replace(/\s+/g, ' ').replace(/[«»]/g, '"').trim();
  if (!flat) return '(vide)';
  return `« ${flat.length > max ? `${flat.slice(0, max)}…` : flat} »`;
}

/** Des lignes « quoi : valeur », sans celles qui n'ont rien à dire. */
export function fields(rows: readonly (readonly [string, string | number | null | undefined])[]) {
  return rows
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([label, value]) => `${label} : ${value}`)
    .join('\n');
}

/** Une liste bornée, qui dit ce qu'elle ne montre pas. */
export function list<T>(
  items: readonly T[],
  render: (item: T) => string,
  { empty = 'Rien.', max = 60, total }: { empty?: string; max?: number; total?: number } = {},
): string {
  if (items.length === 0) return empty;
  const shown = items.slice(0, max);
  const all = total ?? items.length;
  const more = all > shown.length ? `\n(${shown.length} montrés sur ${all})` : '';
  return shown.map((item) => `- ${render(item)}`).join('\n') + more;
}

/** Le décalage de Paris à cet instant, en minutes. */
function parisOffset(at: Date): number {
  const name =
    new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+01:00';
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/** « 2026-12-21T18:00 » lu en heure de Paris, rendu en ISO. Refuse une date impossible. */
export function fromParis(local: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})$/.exec(local.trim());
  const naive = m ? new Date(`${m[1]}T${m[2]}:00Z`) : null;
  if (!naive || Number.isNaN(naive.getTime()) || !naive.toISOString().startsWith(m![1]!)) {
    throw new ToolError(
      `Date illisible : « ${local} ». Attendu : 2026-12-21T18:00, heure de Paris.`,
    );
  }
  const guess = new Date(naive.getTime() - parisOffset(naive) * 60_000);
  return new Date(naive.getTime() - parisOffset(guess) * 60_000).toISOString();
}

/** L'inverse : l'heure de Paris, sous la forme que les outils attendent. */
export function toParis(iso: string): string {
  const at = new Date(iso);
  return new Date(at.getTime() + parisOffset(at) * 60_000).toISOString().slice(0, 16);
}

/** Les champs donnés par-dessus la fiche en place : ce qui n'est pas donné ne change pas. */
export function patch<T extends object>(
  current: T,
  given: { [K in keyof T]?: T[K] | undefined },
): T {
  const next = { ...current };
  for (const key of Object.keys(given) as (keyof T)[]) {
    if (given[key] !== undefined) next[key] = given[key] as T[keyof T];
  }
  return next;
}

/**
 * Une liste réécrite sans rien perdre en route : une entrée déjà là garde ce qui n'est
 * pas redonné (la photo d'un invité). Rend aussi ce qui a disparu, à dire à la personne.
 */
export function mergeList<T extends object>(
  current: readonly T[],
  given: readonly { [K in keyof T]?: T[K] | undefined }[],
  key: keyof T,
): { next: T[]; removed: T[] } {
  const same = (a: unknown, b: unknown) =>
    String(a).trim().toLocaleLowerCase('fr') === String(b).trim().toLocaleLowerCase('fr');
  const next = given.map((g) => {
    const before = current.find((c) => same(c[key], g[key]));
    return before ? patch(before, g) : (g as T);
  });
  return { next, removed: current.filter((c) => !given.some((g) => same(c[key], g[key]))) };
}
