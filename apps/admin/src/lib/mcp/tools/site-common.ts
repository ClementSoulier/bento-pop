import 'server-only';
import * as z from 'zod4';
import type { TeamMemberOption } from '@/components/episodes/HostsField';
import { count, fromParis, quoted, toParis } from '../format';
import type { ImageUseId } from '../image-uses';
import { ToolError } from '../tool';
import { resolveImage } from '../uploads';
import { plain } from './input';

/** Ce que les outils du site bento-pop.com partagent. */

/**
 * Une lecture manquée ne passe jamais pour une liste vide : enregistrer par-dessus
 * effacerait ce qu'on n'a pas lu.
 */
export function loaded<R extends { error: { message: string } | null }>(result: R): R {
  if (result.error) throw new Error(`[mcp] lecture du site : ${result.error.message}`);
  return result;
}

type Labels<T> = {
  [K in keyof T]?: string | readonly [label: string, show: (value: T[K]) => string];
};

const flat = (value: unknown) => JSON.stringify(value, (_, v: unknown) => v ?? '');

function shown(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'vide';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'oui' : 'non';
  const text = String(value);
  return text.length > 160 ? `texte de ${count(text.length, 'signe')}` : quoted(text);
}

/** Ce qui change d'une fiche à l'autre, « champ : avant → après ». */
export function changes<T extends object>(before: T, after: T, labels: Labels<T>): string[] {
  return (Object.keys(labels) as (keyof T)[]).flatMap((key) => {
    if (flat(before[key]) === flat(after[key])) return [];
    const label = labels[key]!;
    const [name, show] = typeof label === 'string' ? [label, shown] : label;
    return [`${name} : ${show(before[key])} → ${show(after[key])}`];
  });
}

/** Une adresse web, ou vide pour la retirer. */
export const webUrl = z
  .string()
  .trim()
  .max(500)
  .regex(/^(https?:\/\/\S+)?$/, 'Adresse web attendue, https://…');

/** L'adresse d'une image : un dépôt, une image déjà chez nous ou celle en place. Vide la retire. */
export async function imageUrl(
  value: string | undefined,
  use: ImageUseId,
  inPlace: readonly (string | null | undefined)[],
): Promise<string | undefined> {
  if (!value || inPlace.includes(value)) return value;
  return (await resolveImage(value, [use])).url;
}

/**
 * Une date donnée en heure de Paris. Vide l'efface ; la même minute garde la date en
 * place : des épisodes sont sortis à la seconde près, et leur date est dans le flux.
 */
export function moment(value: string | undefined, current: string | null | undefined) {
  if (!value) return value;
  const iso = fromParis(value);
  return current && toParis(current) === toParis(iso) ? current : iso;
}

/** Les membres de l'équipe désignés par leur pseudo ou leur identifiant. */
export function teamIds(team: readonly TeamMemberOption[], wanted: readonly string[]): string[] {
  const ids = wanted.map((who) => {
    const found = team.filter((m) => m.id === who || plain(m.name) === plain(who));
    if (found.length !== 1) {
      throw new ToolError(
        `${found.length ? 'Plusieurs membres portent ce nom' : 'Personne de ce nom dans l’équipe du site'} : ${quoted(who)}. Équipe : ${team.map((m) => `${m.name} (${m.id})`).join(', ')}.`,
      );
    }
    return found[0]!.id;
  });
  return [...new Set(ids)];
}

export const teamNames = (team: readonly TeamMemberOption[], ids: readonly string[]) =>
  ids.map((id) => team.find((m) => m.id === id)?.name ?? '?').join(', ') || 'personne';

/** L'adresse publique d'une page du site. */
export const sitePage = (path: string) =>
  `${(process.env.LANDING_URL ?? '').replace(/\/$/, '')}${path}`;
