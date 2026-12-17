import { randomInt } from 'node:crypto';
import type { Preview } from './tool';

/**
 * Le oui dans la conversation, sans base pour être testé seul. Le premier appel rend un
 * aperçu et un code ; le second, avec ce code et LES MÊMES valeurs, agit.
 */

/** Sans I, O, 0 ni 1 : le code se relit à voix haute. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CONFIRM_MINUTES = 10;
export const CLICK_MINUTES = 60;

export const confirmationCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Le JSON d'une valeur, clés triées : deux appels aux mêmes valeurs rendent le même texte. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => canonical(v ?? null)).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export function previewText(preview: Preview): string {
  return [
    preview.title,
    ...preview.lines.map(([label, value]) => `- ${label} : ${value}`),
    ...(preview.warning ? [preview.warning] : []),
  ].join('\n');
}

export function askText(preview: Preview, code: string): string {
  return [
    'RIEN N’EST FAIT. Ce geste attend le oui de la personne connectée.',
    '',
    previewText(preview),
    '',
    'Montre-lui ces lignes telles quelles et attends sa réponse. Si, et seulement si, elle dit oui dans la conversation, rappelle ce même outil avec exactement les mêmes valeurs et',
    `confirmation: "${code}"`,
    `Le code sert une fois, pendant ${CONFIRM_MINUTES} minutes.`,
  ].join('\n');
}

export function clickText(preview: Preview, url: string): string {
  return [
    'RIEN N’EST FAIT. Ce geste se valide d’un clic au back-office.',
    '',
    previewText(preview),
    '',
    `Donne ce lien à la personne connectée, elle seule peut l’ouvrir : ${url}`,
    `Elle relit et valide là-bas. Le lien expire dans ${CLICK_MINUTES} minutes ; l’outil demandes_claude dit où ça en est.`,
  ].join('\n');
}
