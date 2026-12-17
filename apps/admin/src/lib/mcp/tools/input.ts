import 'server-only';
import * as z from 'zod4';
import type { MobileClient } from '@/lib/catalogue-types';
import { createMobileClient } from '@/lib/supabase/mobile';
import { quoted } from '../format';
import { mcpActor } from '../actor';
import { ToolError } from '../tool';

/** Les champs que plusieurs outils partagent, décrits de la même façon à Claude. */

/** `guid` et non `uuid` : les données d'essai ont des identifiants hors norme. */
export const id = (what: string) => z.guid().describe(`Identifiant ${what}`);

export const limit = (byDefault: number, max = 200) =>
  z.number().int().min(1).max(max).default(byDefault).describe('Combien en rendre au plus');

export const parisTime = (what: string) =>
  z.string().describe(`${what}, heure de Paris, sous la forme 2026-12-21T18:00`);

export const image = z
  .string()
  .max(1000)
  .describe('Référence rendue par deposer_image, une fois l’image déposée');

/** La base de l'app, pour une personne connectée, ou un refus lisible. */
export function mobileDb(): MobileClient {
  if (!mcpActor()) throw new Error('[mcp] base de l’app demandée sans personne connectée.');
  const mobile = createMobileClient();
  if (!mobile) throw new ToolError('La base de l’app n’est pas configurée sur ce serveur.');
  return mobile;
}

/** Une recherche sans accents ni casse, comme celle des écrans. */
export const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').trim();

/** Refuse un appel de modification qui ne change rien : Claude a oublié un champ. */
export function needOne(given: Record<string, unknown>): void {
  if (Object.values(given).every((v) => v === undefined)) {
    throw new ToolError('Rien à changer : donne au moins un champ.');
  }
}

export const member = z
  .string()
  .min(1)
  .max(64)
  .describe('Pseudo du membre, avec ou sans @, ou son identifiant');

/** Le compte d'un membre ou d'un profil invité, par son pseudo ou son identifiant. */
export async function memberOf(mobile: MobileClient, ref: string) {
  const name = ref.trim().replace(/^@/, '');
  const query = mobile.from('users').select('id, pseudo, kind');
  const { data, error } = await (
    z.guid().safeParse(name).success
      ? query.eq('id', name)
      : query.ilike('pseudo', name.replace(/[\\%_]/g, '\\$&'))
  ).maybeSingle();
  if (error) throw new Error(`Lecture du membre : ${error.message}`);
  if (!data)
    throw new ToolError(`Aucun compte au pseudo ${quoted(name)}. Cherche-le avec membres.`);
  return data;
}
