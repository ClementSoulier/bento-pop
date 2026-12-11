import { cache } from 'react';
import type { AlbumBox } from '@bento-pop/supabase-mobile/bento';
import { completeBox, isSeriesId } from './box';
import { lookupPublicBento, readCollection } from './queries';

/** Ce que trouve `/boite/<pseudo>/<série>`, chantier 48 (§8). */
export type BoxLookup =
  | {
      readonly kind: 'found';
      readonly pseudo: string;
      readonly box: AlbumBox;
      /** Sa page montre « Sa collection » : un compte sans bento publié n'en a pas. */
      readonly hasCollectionPage: boolean;
    }
  /** Un ancien pseudo : la page redirige vers la même boîte, sous celui d'aujourd'hui. */
  | { readonly kind: 'moved'; readonly pseudo: string }
  | { readonly kind: 'not-found' };

/**
 * La boîte complète d'un compte, par le même chemin que sa page : le compte,
 * puis sa collection, lus à la clé anonyme. Un compte gardé sans bento publié
 * a sa boîte aussi : l'app lui propose de la partager.
 */
export async function lookupCompleteBox(
  requestedPseudo: string,
  seriesId: string,
): Promise<BoxLookup> {
  if (!isSeriesId(seriesId)) return { kind: 'not-found' };
  const lookup = await lookupPublicBento(requestedPseudo);
  if (lookup.kind === 'moved') return { kind: 'moved', pseudo: lookup.pseudo };
  if (lookup.kind === 'not-found') return { kind: 'not-found' };
  const account = lookup.kind === 'published' ? lookup.bento : lookup;
  const box = completeBox(await readCollection(account.ownerId), seriesId);
  if (!box) return { kind: 'not-found' };
  return {
    kind: 'found',
    pseudo: account.pseudo,
    box,
    hasCollectionPage: lookup.kind === 'published',
  };
}

/** La page, ses métadonnées et l'alt de son aperçu lisent la même boîte : une seule lecture par rendu. */
export const getCompleteBox = cache(lookupCompleteBox);
