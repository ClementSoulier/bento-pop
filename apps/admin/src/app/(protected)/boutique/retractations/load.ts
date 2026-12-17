import 'server-only';
import { WITHDRAWAL_SELECT, type WithdrawalRow, type WithdrawalView } from '@/lib/shop/withdrawals';
import type { createServerClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Les rétractations d'une vue, les plus récentes d'abord, pour l'écran et pour les outils de Claude. */
export async function loadWithdrawals(supabase: Client, view: WithdrawalView) {
  let query = supabase
    .from('shop_withdrawals')
    .select(`${WITHDRAWAL_SELECT}, shop_orders(number, status)`)
    .order('submitted_at', { ascending: false })
    .limit(200);
  if (view === 'a-traiter') query = query.is('handled_at', null);
  const [rowsRes, openRes] = await Promise.all([
    query,
    supabase
      .from('shop_withdrawals')
      .select('id', { count: 'exact', head: true })
      .is('handled_at', null),
  ]);
  return { rows: (rowsRes.data ?? []) as unknown as WithdrawalRow[], open: openRes.count ?? 0 };
}
