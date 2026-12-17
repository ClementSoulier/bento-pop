import 'server-only';
import { createServerClient } from '@/lib/supabase/server';
import type { EventRow } from './EventsClient';

/** L'agenda du site, pour l'écran et pour les outils de Claude. */
export async function loadEvents() {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from('landing_events')
    .select(
      'id, date, title, place, stand, status, status_label, replay_url, display_order, shop_pickup',
    )
    .order('display_order', { ascending: true })
    .order('date', { ascending: true });
  return { events: error ? [] : ((data ?? []) as unknown as EventRow[]), error };
}
