'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { type AccountCapsule, CAPSULE_ORIGIN_LABELS, capsuleReason } from '@/lib/capsules';
import { RARITY_LABELS, plural } from '@/lib/collection';
import {
  CAPSULE_GIFT_REASONS,
  capsuleDetailMax,
  composeCapsuleMotif,
} from '@/lib/collection-reasons';
import { MotifFields } from './AccountCollection';
import { giveCapsuleAction } from './actions';

const PARIS_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

const date = (iso: string) => PARIS_DATE.format(new Date(iso));

/**
 * Les capsules d'un compte, chantier 44 (§7.4) : celles qui attendent, celles
 * ouvertes et ce qu'elles ont donné, et « Offrir une capsule ». Le motif reste
 * dans la base et au journal ; le compte ne le voit pas.
 */
export function AccountCapsules({
  userId,
  kept,
  editorial,
  capsules,
}: {
  userId: string;
  kept: boolean;
  editorial: boolean;
  capsules: AccountCapsule[];
}) {
  const [giving, setGiving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const waiting = capsules.filter((c) => c.openedAt === null).length;
  const refusal = editorial
    ? 'Un profil invité ne collectionne pas : seuls les comptes gardés reçoivent des capsules.'
    : !kept
      ? 'Ce compte n’a pas d’adresse : il n’est pas gardé, et seuls les comptes gardés reçoivent des capsules.'
      : null;

  return (
    <section className="admin-card overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-admin-border bg-admin-bg/60 px-4 py-3">
        <h2 className="text-[13px] font-semibold">Capsules</h2>
        <span className="text-[12px] text-admin-muted">
          {plural(capsules.length, 'capsule', 'capsules')} ·{' '}
          {plural(waiting, 'en attente', 'en attente')}
        </span>
        <button
          type="button"
          className="admin-btn admin-btn-primary admin-btn-sm ml-auto"
          disabled={!!refusal}
          title={refusal ?? undefined}
          onClick={() => {
            setNotice(null);
            setGiving(true);
          }}
        >
          Offrir une capsule
        </button>
      </header>
      {refusal ? (
        <p className="border-b border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
          {refusal}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="border-b border-admin-border px-4 py-2.5 text-[13px]">
          {notice}
        </p>
      ) : null}

      {capsules.length === 0 ? (
        <p className="px-4 py-6 text-[13px] text-admin-muted">Aucune capsule pour l’instant.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                <th className="px-4 py-2 font-medium">Provenance</th>
                <th className="px-2 py-2 font-medium">Pourquoi</th>
                <th className="px-2 py-2 font-medium">Reçue</th>
                <th className="px-4 py-2 font-medium">Ouverte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {capsules.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5">{CAPSULE_ORIGIN_LABELS[c.origin]}</td>
                  <td className="px-2 py-2.5 text-admin-ink-2">{capsuleReason(c)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 tabular-nums">
                    {date(c.grantedAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    {c.openedAt === null ? (
                      <span className="admin-badge admin-badge-info">en attente</span>
                    ) : (
                      <span className="flex flex-col gap-0.5">
                        <span className="tabular-nums">{date(c.openedAt)}</span>
                        {c.gave ? (
                          <span className="text-admin-muted">
                            {c.gave.number}. {c.gave.name} (
                            {RARITY_LABELS[c.gave.rarity].toLowerCase()}, {c.gave.seriesName})
                            {c.gave.revoked ? ', exemplaire retiré' : ''}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {giving ? (
        <GiveCapsuleModal
          userId={userId}
          onClose={() => setGiving(false)}
          onDone={(message) => {
            setGiving(false);
            setNotice(message);
          }}
        />
      ) : null}
    </section>
  );
}

function GiveCapsuleModal({
  userId,
  onClose,
  onDone,
}: {
  userId: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reasonId, setReasonId] = useState('');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const motif = composeCapsuleMotif(reasonId, detail);
    if (!motif.ok) {
      setError(motif.error);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await giveCapsuleAction(userId, reasonId, detail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onDone('Capsule offerte : elle attend dans son album, et Notifs le lui dit.');
      router.refresh();
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs="Capsules · cadeau"
      title="Offrir une capsule"
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary admin-btn-sm"
            disabled={pending}
            onClick={submit}
          >
            {pending ? 'Envoi…' : 'Offrir'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-[13px]">
          Elle se tire comme celle de la semaine, aux mêmes chances : on n’offre pas une vignette
          précise par ce chemin. Le compte la voit arriver dans son album et dans Notifs, sans le
          motif.
        </p>
        <MotifFields
          reasons={CAPSULE_GIFT_REASONS}
          reasonId={reasonId}
          detail={detail}
          setReasonId={setReasonId}
          setDetail={setDetail}
          max={capsuleDetailMax(reasonId)}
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
