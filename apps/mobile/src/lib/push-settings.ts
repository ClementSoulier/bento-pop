import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/supabase/types';
import type { DeviceSettings } from './push';

/**
 * La lecture des réglages d'un appareil, `push_tokens`, sans module natif
 * pour être testée : `push-runtime.ts` l'appelle avec le jeton de ce
 * téléphone.
 *
 * Trois colonnes sont venues après le 40 : « Succès » (42, D2), « Échanges »
 * (47, T9), « Ma série » (59, D12). Une base pas encore migrée ne les a pas :
 * PostgREST répond `42703` (relevé sur la pile locale le 7 décembre 2026), et
 * l'app relit sans la dernière venue, sa ligne cachée (D12 du 42).
 */

export type PushSettingsClient = SupabaseClient<Database>;

/** La colonne n'existe pas. */
const UNDEFINED_COLUMN = '42703';

const COLUMNS = [
  'transactional',
  'editorial',
  'social_followers',
  'social_likes',
  'social_comments',
  'social_following',
];
/** Dans l'ordre où les migrations les ont posées. */
const LATER = ['achievements', 'trades', 'streak'];
const NOT_YET = { achievements: null, trades: null, streak: null };

export async function selectDeviceSettings(
  client: PushSettingsClient,
  token: string,
): Promise<DeviceSettings | null> {
  for (let known = LATER.length; ; known -= 1) {
    const { data, error } = await client
      .from('push_tokens')
      // `*` pour le typage seulement : seules les colonnes nommées se lisent.
      .select([...COLUMNS, ...LATER.slice(0, known)].join(', ') as '*')
      .eq('token', token)
      .maybeSingle();
    if (!error) return data ? { ...NOT_YET, ...data } : null;
    if (error.code !== UNDEFINED_COLUMN || known === 0) throw error;
  }
}
