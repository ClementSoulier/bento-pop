import 'server-only';
import type { AgendaRow } from '@/lib/fairs';
import { createServerClient } from '@/lib/supabase/server';

/**
 * L'agenda du site, pour remplir la fiche d'un salon, à l'écran et depuis Claude.
 * Illisible, la fiche se tape à la main.
 */
export async function loadAgenda(): Promise<AgendaRow[]> {
  const site = await createServerClient();
  const { data, error } = await site
    .from('landing_events')
    .select('id, date, title, place, stand')
    .order('date', { ascending: false })
    .limit(200);
  return error ? [] : ((data ?? []) as AgendaRow[]);
}
