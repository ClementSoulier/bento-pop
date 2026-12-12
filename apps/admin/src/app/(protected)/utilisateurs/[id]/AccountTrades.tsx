'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { longMoment } from '@/lib/codes';
import { plural } from '@/lib/collection';
import { TRADE_BAN_REASONS, TRADE_UNBAN_REASONS, composeMotif } from '@/lib/collection-reasons';
import { tradeFilterHref, type AccountTrades as AccountTradesData } from '@/lib/trades';
import { restoreTradesAction, suspendTradesAction } from '../../collection/echanges/actions';
import { TradesTable } from '../../collection/echanges/TradesTable';
import { MotifFields } from './AccountCollection';

/**
 * Les échanges d'un compte, chantier 47 (§6) : les derniers, et le geste de
 * l'équipe, couper ou rendre l'échange. Coupé, le compte garde son album.
 */
export function AccountTrades({
  userId,
  pseudo,
  kept,
  trades,
}: {
  userId: string;
  pseudo: string | null;
  kept: boolean;
  trades: AccountTradesData;
}) {
  const [changing, setChanging] = useState(false);
  const { rows, total, ban } = trades;
  // Un compte pas gardé n'échange pas : rien à lui couper.
  const canChange = ban !== null || kept;

  return (
    <section className="admin-card overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-admin-border bg-admin-bg/60 px-4 py-3">
        <h2 className="text-[13px] font-semibold">Ses échanges</h2>
        <span className="text-[12px] text-admin-muted">{plural(total, 'échange', 'échanges')}</span>
        {ban ? <span className="admin-badge admin-badge-warn">échange coupé</span> : null}
        {canChange ? (
          <button
            type="button"
            className="admin-btn admin-btn-sm ml-auto"
            onClick={() => setChanging(true)}
          >
            {ban ? 'Rendre l’échange' : 'Couper l’échange'}
          </button>
        ) : null}
      </header>
      {ban ? (
        <p className="border-b border-admin-border px-4 py-2.5 text-[13px]">
          Coupé le {longMoment(ban.at)} par {ban.by}. Motif : {ban.reason}
        </p>
      ) : null}
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-[13px] text-admin-muted">Aucun échange pour l’instant.</p>
      ) : (
        <TradesTable rows={rows} account={userId} />
      )}
      {total > rows.length && pseudo ? (
        <p className="border-t border-admin-border px-4 py-3 text-[12px]">
          <Link href={tradeFilterHref({ status: null, pseudo, page: 1 })} className="underline">
            Les {total} dans le journal
          </Link>
        </p>
      ) : null}
      {changing ? (
        <BanModal userId={userId} banned={ban !== null} onClose={() => setChanging(false)} />
      ) : null}
    </section>
  );
}

function BanModal({
  userId,
  banned,
  onClose,
}: {
  userId: string;
  banned: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const reasons = banned ? TRADE_UNBAN_REASONS : TRADE_BAN_REASONS;
  const [reasonId, setReasonId] = useState('');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setError(null);
    const motif = composeMotif(reasons, reasonId, detail);
    if (!motif.ok) {
      setError(motif.error);
      return;
    }
    startTransition(async () => {
      const res = banned
        ? await restoreTradesAction(userId, reasonId, detail)
        : await suspendTradesAction(userId, reasonId, detail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onClose();
      router.refresh();
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs="Échanges · compte"
      title={banned ? 'Rendre l’échange ?' : 'Couper l’échange ?'}
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
            Revenir
          </button>
          <button
            type="button"
            className={
              banned
                ? 'admin-btn admin-btn-primary admin-btn-sm'
                : 'admin-btn admin-btn-danger admin-btn-sm'
            }
            disabled={pending}
            onClick={submit}
          >
            {banned ? 'Rendre' : 'Couper'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-[14px]">
          {banned
            ? 'Le compte pourra de nouveau proposer et recevoir des échanges. Ce qui s’est fermé ne se rouvre pas.'
            : 'Ses propositions en cours se ferment, et il ne peut plus échanger. Il garde son album, ses capsules et ses codes. L’app lui dit que l’équipe a suspendu ses échanges, sans le motif.'}
        </p>
        <MotifFields
          reasons={reasons}
          reasonId={reasonId}
          detail={detail}
          setReasonId={setReasonId}
          setDetail={setDetail}
          placeholder="Signalé par mail le 12 décembre"
        />
        {error ? (
          <p role="alert" className="text-[13px] text-bento-red">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
