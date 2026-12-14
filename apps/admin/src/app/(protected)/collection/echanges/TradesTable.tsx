'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { longMoment, shortMoment } from '@/lib/codes';
import { VOID_TRADE_REASONS, composeMotif } from '@/lib/collection-reasons';
import {
  TRADE_MODE_LABELS,
  TRADE_STATUS_BADGES,
  TRADE_STATUS_LABELS,
  canVoid,
  sideName,
  voidSummary,
  type TradeLogRow,
  type TradeSide,
  type TradeVignetteName,
} from '@/lib/trades';
import { MotifFields } from '../../utilisateurs/[id]/AccountCollection';
import { voidTradeAction } from './actions';

/**
 * Des échanges, au journal de l'onglet et sur la fiche d'un compte (§6) : qui,
 * quoi, quand, où il en est. Un échange fait s'annule d'ici.
 */
export function TradesTable({ rows, account }: { rows: TradeLogRow[]; account?: string }) {
  const [voiding, setVoiding] = useState<TradeLogRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      {notice ? (
        <p role="status" className="border-b border-admin-border px-4 py-2.5 text-[13px]">
          {notice}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
              <th className="px-4 py-2 font-medium">Donne</th>
              <th className="px-2 py-2 font-medium">Contre</th>
              <th className="px-2 py-2 font-medium">Comment</th>
              <th className="px-2 py-2 font-medium">Proposé</th>
              <th className="px-2 py-2 font-medium">État</th>
              <th className="px-4 py-2 font-medium">
                <span className="sr-only">Gestes</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-admin-border">
            {rows.map((t) => (
              <tr key={t.id} className="align-top">
                <td className="px-4 py-2.5">
                  <Half side={t.from} vignette={t.give} account={account} />
                </td>
                <td className="px-2 py-2.5">
                  <Half side={t.to} vignette={t.get} account={account} />
                </td>
                <td className="whitespace-nowrap px-2 py-2.5 text-admin-ink-2">
                  {TRADE_MODE_LABELS[t.mode]}
                </td>
                <td
                  className="whitespace-nowrap px-2 py-2.5 tabular-nums"
                  title={longMoment(t.createdAt)}
                >
                  {shortMoment(t.createdAt)}
                </td>
                <td className="px-2 py-2.5">
                  <span className={TRADE_STATUS_BADGES[t.status]}>
                    {TRADE_STATUS_LABELS[t.status]}
                  </span>
                  {(t.voidedAt ?? t.closedAt) ? (
                    <span className="mt-1 block whitespace-nowrap tabular-nums text-admin-muted">
                      {shortMoment(t.voidedAt ?? t.closedAt ?? '')}
                    </span>
                  ) : null}
                  {t.voidReason ? (
                    <span className="mt-1 block max-w-[220px] text-admin-ink-2">
                      {t.voidReason}
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canVoid(t) ? (
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost admin-btn-sm"
                      onClick={() => {
                        setNotice(null);
                        setVoiding(t);
                      }}
                      aria-label={`Annuler l’échange entre ${sideName(t.from)} et ${sideName(t.to)}`}
                    >
                      Annuler
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {voiding ? (
        <VoidModal trade={voiding} onClose={() => setVoiding(null)} onDone={setNotice} />
      ) : null}
    </>
  );
}

/** Un compte et la vignette qu'il donne ; son pseudo ouvre sa fiche, sauf déjà dessus. */
function Half({
  side,
  vignette,
  account,
}: {
  side: TradeSide;
  vignette: TradeVignetteName | null;
  account?: string;
}) {
  return (
    <span className="flex flex-col gap-0.5">
      {side.id && side.id !== account ? (
        <Link
          href={`/utilisateurs/${side.id}`}
          className="font-semibold underline-offset-2 hover:underline"
        >
          {sideName(side)}
        </Link>
      ) : (
        <span className="font-semibold">{sideName(side)}</span>
      )}
      <span className="text-admin-ink-2">
        {vignette ? `${vignette.number}. ${vignette.name}` : 'vignette introuvable'}
      </span>
      {vignette ? <span className="text-admin-muted">{vignette.seriesName}</span> : null}
    </span>
  );
}

function VoidModal({
  trade,
  onClose,
  onDone,
}: {
  trade: TradeLogRow;
  onClose: () => void;
  onDone: (notice: string) => void;
}) {
  const router = useRouter();
  const [reasonId, setReasonId] = useState('');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setError(null);
    const motif = composeMotif(VOID_TRADE_REASONS, reasonId, detail);
    if (!motif.ok) {
      setError(motif.error);
      return;
    }
    startTransition(async () => {
      const res = await voidTradeAction(trade.id, reasonId, detail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onDone(`Échange annulé. ${voidSummary(trade)}`);
      onClose();
      router.refresh();
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs="Échanges · annuler"
      title="Annuler cet échange ?"
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
            Revenir
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-danger admin-btn-sm"
            disabled={pending}
            onClick={submit}
          >
            Annuler l’échange
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-[14px]">
          {voidSummary(trade)} Les deux comptes le lisent dans Notifs, sans push. Si l’une des deux
          est déjà repartie dans un autre échange, rien ne bouge et un message le dit.
        </p>
        <MotifFields
          reasons={VOID_TRADE_REASONS}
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
