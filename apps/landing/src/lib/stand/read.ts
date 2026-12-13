import 'server-only';
import { createMobileAnonClient } from '@/lib/supabase/mobile';
import { isStandKey, standView, type StandView } from './screen';

export type StandRead =
  | { readonly kind: 'found'; readonly view: StandView }
  /** Clé inconnue, ou révoquée. */
  | { readonly kind: 'unknown' }
  /** La base ne répond pas, ou n'a pas encore la migration du chantier 46. */
  | { readonly kind: 'unavailable' };

/**
 * L'état de l'écran, lu à la clé anonyme par `stand_screen` (§3.5) : la base
 * calcule le jeton, son secret ne sort jamais d'elle.
 */
export async function readStand(key: string): Promise<StandRead> {
  if (!isStandKey(key)) return { kind: 'unknown' };
  const client = createMobileAnonClient();
  if (!client) return { kind: 'unavailable' };
  const { data, error } = await client.rpc('stand_screen', { p_key: key });
  if (error) {
    console.error(`[stand] stand_screen : ${error.code} ${error.message}`);
    return { kind: 'unavailable' };
  }
  const row = data?.[0];
  return row ? { kind: 'found', view: standView(row) } : { kind: 'unknown' };
}
