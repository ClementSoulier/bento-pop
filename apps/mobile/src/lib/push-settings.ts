import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/supabase/types';
import type { DeviceSettings } from './push';

/**
 * La lecture des réglages d'un appareil, `push_tokens`, sans module natif
 * pour être testée : `push-runtime.ts` l'appelle avec le jeton de ce
 * téléphone.
 *
 * Depuis le chantier 42 (D2), « Succès » s'y ajoute. Une base pas encore
 * migrée n'a pas la colonne : PostgREST répond `42703` (relevé sur la pile
 * locale le 7 décembre 2026), et l'app relit les six du 40, la ligne
 * « Succès » cachée (D12). Depuis le 47 (T9), « Échanges » de même : sans sa
 * colonne, les sept du 42.
 */

export type PushSettingsClient = SupabaseClient<Database>;

/** La colonne n'existe pas. */
const UNDEFINED_COLUMN = '42703';

export async function selectDeviceSettings(client: PushSettingsClient, token: string): Promise<DeviceSettings | null> {
  const withTrades = await client
    .from('push_tokens')
    .select(
      'transactional, editorial, social_followers, social_likes, social_comments, social_following, achievements, trades',
    )
    .eq('token', token)
    .maybeSingle();
  if (!withTrades.error) return withTrades.data ?? null;
  if (withTrades.error.code !== UNDEFINED_COLUMN) throw withTrades.error;

  const withAchievements = await client
    .from('push_tokens')
    .select(
      'transactional, editorial, social_followers, social_likes, social_comments, social_following, achievements',
    )
    .eq('token', token)
    .maybeSingle();
  if (!withAchievements.error) return withAchievements.data ? { ...withAchievements.data, trades: null } : null;
  if (withAchievements.error.code !== UNDEFINED_COLUMN) throw withAchievements.error;

  const { data, error } = await client
    .from('push_tokens')
    .select('transactional, editorial, social_followers, social_likes, social_comments, social_following')
    .eq('token', token)
    .maybeSingle();
  if (error) throw error;
  return data ? { ...data, achievements: null, trades: null } : null;
}
