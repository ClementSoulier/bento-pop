import 'server-only';
import { countPendingSubscribers, loadSubscribers } from '@/lib/newsletter/load-subscribers';
import type { createServerClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createServerClient>>;

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/** Les inscrits et leurs compteurs, pour l'écran et pour les outils de Claude. */
export async function loadNewsletter(supabase: Client) {
  const [{ rows, error }, pending] = await Promise.all([
    loadSubscribers(supabase),
    countPendingSubscribers(supabase),
  ]);
  const since = Date.now() - MONTH_MS;
  const lastMonth = rows.filter((r) => new Date(r.confirmed_at).getTime() >= since).length;
  return { rows, error, pending, lastMonth };
}
