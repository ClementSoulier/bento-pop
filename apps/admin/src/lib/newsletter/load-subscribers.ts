import type { createServerClient } from '@/lib/supabase/server';
import type { SubscriberRow } from './subscribers';

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** PostgREST rend au plus 1 000 lignes par requête : on lit la liste par pages. */
const PAGE = 1000;
const MAX_ROWS = 50_000;

/**
 * Toute la liste des inscrits confirmés, sous la RLS des admins, du plus
 * récent au plus ancien. Les demandes en attente de confirmation n'y sont
 * pas (docs/NEWSLETTER.md, D9) : elles ne reçoivent rien, et la
 * synchronisation avec Resend avant un envoi part de cette liste.
 */
export async function loadSubscribers(
  supabase: Client,
): Promise<{ rows: SubscriberRow[]; error: string | null }> {
  const rows: SubscriberRow[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await supabase
      .from('landing_newsletter_subscribers')
      .select('id, email, source, confirmed_at')
      .not('confirmed_at', 'is', null)
      .order('confirmed_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) return { rows, error: error.message };
    // Le client du BO ne déduit pas le type des lignes (`never`) : on le pose.
    const page = (data ?? []) as unknown as SubscriberRow[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return { rows, error: null };
}

/** Le nombre de demandes en attente de confirmation (effacées au bout de 7 jours). */
export async function countPendingSubscribers(supabase: Client): Promise<number | null> {
  const { count, error } = await supabase
    .from('landing_newsletter_subscribers')
    .select('id', { count: 'exact', head: true })
    .is('confirmed_at', null);
  return error ? null : (count ?? 0);
}
