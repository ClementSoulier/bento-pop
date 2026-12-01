import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { WithdrawalHandledButton } from '@/components/shop/WithdrawalHandledButton';
import { createServerClient } from '@/lib/supabase/server';
import { ORDER_STATUS_LABELS } from '@/lib/shop/orders';
import {
  WITHDRAWAL_SELECT,
  WITHDRAWAL_VIEWS,
  ackState,
  formatWithdrawalDate,
  replyMailto,
  withdrawalScopeLabel,
  withdrawalView,
  type WithdrawalRow,
} from '@/lib/shop/withdrawals';
import { clsx } from '@/lib/clsx';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ vue?: string }>;

/**
 * Les rétractations reçues par « Renoncer au contrat ici » (docs/BOUTIQUE.md,
 * D21), les plus récentes d'abord. Celles dont la commande n'a pas été
 * retrouvée sont à rapprocher à la main, et à confirmer à l'acheteur.
 */
export default async function ShopWithdrawalsPage({ searchParams }: { searchParams: SearchParams }) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const view = withdrawalView((await searchParams).vue);
  const supabase = await createServerClient();
  let query = supabase
    .from('shop_withdrawals')
    .select(`${WITHDRAWAL_SELECT}, shop_orders(number, status)`)
    .order('submitted_at', { ascending: false })
    .limit(200);
  if (view === 'a-traiter') query = query.is('handled_at', null);
  const [rowsRes, openRes] = await Promise.all([
    query,
    supabase.from('shop_withdrawals').select('id', { count: 'exact', head: true }).is('handled_at', null),
  ]);
  const rows = (rowsRes.data ?? []) as unknown as WithdrawalRow[];
  const open = openRes.count ?? 0;

  return (
    <PageShell
      crumbs={`Boutique · ${open} rétractation${open > 1 ? 's' : ''} à traiter`}
      title="Rétractations"
      actions={
        <Link href="/boutique/commandes" className="admin-btn">
          Commandes
        </Link>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {WITHDRAWAL_VIEWS.map((v) => (
          <Link
            key={v.value}
            href={`/boutique/retractations?vue=${v.value}`}
            className={clsx('admin-btn admin-btn-sm', view === v.value && 'admin-btn-primary')}
            aria-current={view === v.value ? 'page' : undefined}
          >
            {v.label}
            {v.value === 'a-traiter' ? <span className="ml-1 font-mono text-[10px] opacity-70">{open}</span> : null}
          </Link>
        ))}
      </div>
      <p className="mb-4 max-w-[80ch] text-[12px] text-admin-muted">
        Une rétractation se traite à la main : rembourser dans Stripe sous 14 jours (articles et port payé), au plus tard
        quand l’article est revenu ou que l’acheteur prouve son envoi, puis corriger le stock si l’article revient.
      </p>

      <div className="admin-card overflow-hidden">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-admin-border bg-admin-surface-2">
            <tr className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
              <th className="px-4 py-2.5">Envoyée le</th>
              <th className="px-4 py-2.5">Commande</th>
              <th className="px-4 py-2.5">Acheteur</th>
              <th className="px-4 py-2.5">Rétractation</th>
              <th className="px-4 py-2.5">Accusé</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-admin-muted">
                  {view === 'a-traiter' ? 'Aucune rétractation à traiter.' : 'Aucune rétractation reçue.'}
                </td>
              </tr>
            ) : (
              rows.map((w) => {
                const ack = ackState(w);
                return (
                  <tr key={w.id} className="border-b border-admin-border align-top last:border-b-0">
                    <td className="px-4 py-3 font-mono text-[11px]">{formatWithdrawalDate(w.submitted_at)}</td>
                    <td className="px-4 py-3">
                      {w.order_id ? (
                        <>
                          <Link href={`/boutique/commandes/${w.order_id}`} className="font-mono font-semibold hover:underline">
                            {w.shop_orders?.number ?? w.order_number}
                          </Link>
                          {w.shop_orders ? (
                            <div className="text-[11px] text-admin-muted">{ORDER_STATUS_LABELS[w.shop_orders.status]}</div>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span className="font-mono">{w.order_number}</span>
                          <div className="text-[11px] font-semibold text-bento-red">Commande introuvable : à rapprocher</div>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{w.name}</div>
                      <a href={replyMailto(w)} className="text-[11px] text-admin-muted underline">
                        {w.email}
                      </a>
                    </td>
                    <td className="max-w-[260px] px-4 py-3 break-words">{withdrawalScopeLabel(w)}</td>
                    <td
                      className={clsx(
                        'px-4 py-3 text-[12px]',
                        ack.tone === 'error' ? 'font-semibold text-bento-red' : ack.tone === 'muted' && 'text-admin-muted',
                      )}
                    >
                      {ack.text}
                    </td>
                    <td className="px-4 py-3">
                      <WithdrawalHandledButton id={w.id} handled={Boolean(w.handled_at)} />
                      {w.handled_at ? (
                        <div className="mt-1 text-[11px] text-admin-muted">Traitée le {formatWithdrawalDate(w.handled_at)}</div>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
