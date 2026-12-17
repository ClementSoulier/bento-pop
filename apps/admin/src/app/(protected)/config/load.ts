import 'server-only';
import { createServerClient } from '@/lib/supabase/server';
import type { SettingsRow } from './ConfigClient';

const FALLBACK: SettingsRow = { seasonNumber: 2 };

/** Les réglages du site, pour l'écran et pour les outils de Claude. */
export async function loadSettings() {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from('landing_settings')
    .select('season_number')
    .eq('id', 'singleton')
    .maybeSingle();

  const row = data as unknown as { season_number: number } | null;
  const settings: SettingsRow = row ? { seasonNumber: row.season_number } : FALLBACK;
  return { settings, error };
}
