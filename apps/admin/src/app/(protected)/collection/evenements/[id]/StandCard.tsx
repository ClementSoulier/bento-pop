'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { parisDay, shortMoment } from '@/lib/codes';
import {
  STAND_STATE_BADGES,
  STAND_STATE_LABELS,
  dayLabel,
  standGestures,
  type FairLegendary,
  type StandState,
} from '@/lib/fairs';
import { rotateStandAction, setStandStateAction } from '../actions';

const n = (value: number) => value.toLocaleString('fr-FR');

/** Les chiffres se relisent seuls pendant le salon, sans toucher à la fiche en cours de saisie. */
const REFRESH_MS = 10_000;

/**
 * L'écran du stand (§5 et §6) : l'ouvrir, le mettre en pause, l'arrêter, son
 * lien à copier sur la télé ou la tablette, et ce qui part en direct.
 */
export function StandCard({
  seriesId,
  name,
  state,
  link,
  legendaries,
  today,
  live,
}: {
  seriesId: string;
  name: string;
  state: StandState;
  link: string;
  legendaries: FairLegendary[];
  /** L'instant du serveur : le jour de Paris en vient. */
  today: string;
  /** Le salon est en cours : les chiffres se relisent seuls. */
  live: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<'stopped' | 'revoke' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [live, router]);

  const run = (
    gesture: () => Promise<{ ok: true; value: undefined } | { ok: false; error: string }>,
  ) => {
    setError(null);
    startTransition(async () => {
      const res = await gesture();
      if (!res.ok) setError(res.error);
      setConfirm(null);
      router.refresh();
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError('Le lien ne s’est pas copié : sélectionne-le à la main.');
    }
  };

  const day = parisDay(new Date(today));
  const given = legendaries.filter((l) => l.day !== null);
  return (
    <section className="admin-card overflow-hidden">
      <div className="flex flex-col gap-4 px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex min-w-0 flex-1 items-center gap-2 text-[14px] font-semibold">
            L’écran du stand
            <span className={STAND_STATE_BADGES[state]}>{STAND_STATE_LABELS[state]}</span>
          </h2>
          {standGestures(state).map(({ to, label }, i) => (
            <button
              key={to}
              type="button"
              className={
                i === 0 && to === 'live'
                  ? 'admin-btn admin-btn-primary admin-btn-sm'
                  : 'admin-btn admin-btn-sm'
              }
              disabled={pending}
              onClick={() =>
                to === 'stopped'
                  ? setConfirm('stopped')
                  : run(() => setStandStateAction(seriesId, to))
              }
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            readOnly
            aria-label="Le lien de l’écran"
            className="admin-input min-w-0 flex-1 font-mono text-[12px]"
            value={link}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button type="button" className="admin-btn admin-btn-sm" onClick={() => void copy()}>
            {copied ? 'Copié' : 'Copier'}
          </button>
          <a href={link} target="_blank" rel="noreferrer" className="admin-btn admin-btn-sm">
            Voir l’écran
          </a>
          <button
            type="button"
            className="admin-btn admin-btn-danger admin-btn-sm"
            disabled={pending}
            onClick={() => setConfirm('revoke')}
          >
            Révoquer le lien
          </button>
        </div>
        <p className="text-[12px] text-admin-muted">
          Ouvre ce lien sur la télé ou la tablette du stand, en plein écran. Qui a le lien voit le
          QR : ne le partage qu’avec l’équipe. L’écran suit en trois secondes ce qui est choisi ici.
        </p>
        {error ? (
          <p role="alert" className="text-[13px] text-bento-red">
            {error}
          </p>
        ) : null}
      </div>

      {given.length > 0 ? (
        <div className="overflow-x-auto border-t border-admin-border">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-admin-bg/60 text-[12px] text-admin-muted">
              <tr>
                <th className="px-5 py-2 font-medium">Jour</th>
                <th className="px-3 py-2 font-medium">Légendaire</th>
                <th className="px-3 py-2 text-right font-medium">Par le QR</th>
                <th className="px-3 py-2 text-right font-medium">Par une carte</th>
                <th className="px-3 py-2 text-right font-medium">Reste au QR</th>
                <th className="px-5 py-2 font-medium">Dernière donnée</th>
              </tr>
            </thead>
            <tbody>
              {given.map((l) => {
                const left = l.total - l.cards - l.qrGiven;
                return (
                  <tr
                    key={l.id}
                    className={`border-t border-admin-border ${l.day === day ? 'bg-admin-yellow-soft' : ''}`}
                  >
                    <td className="whitespace-nowrap px-5 py-2">
                      {dayLabel(l.day ?? '')}
                      {l.day === day ? ' (aujourd’hui)' : ''}
                    </td>
                    <td className="px-3 py-2">{l.name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {n(l.qrGiven)} / {n(l.total - l.cards)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {l.cards === 0 ? 'sans carte' : `${n(l.cardsUsed)} / ${n(l.cards)}`}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {left === 0 ? <span className="text-bento-red">plus rien</span> : n(left)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-2 text-admin-muted">
                      {l.lastGivenAt ? shortMoment(l.lastGivenAt) : 'aucune'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <Modal
        open={confirm !== null}
        onOpenChange={(open) => (open ? null : setConfirm(null))}
        crumbs={`Événements · ${name}`}
        title={confirm === 'revoke' ? 'Révoquer le lien ?' : 'Arrêter l’écran ?'}
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setConfirm(null)}
            >
              Annuler
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={() =>
                run(() =>
                  confirm === 'revoke'
                    ? rotateStandAction(seriesId)
                    : setStandStateAction(seriesId, 'stopped'),
                )
              }
            >
              {confirm === 'revoke' ? 'Révoquer' : 'Arrêter'}
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          {confirm === 'revoke'
            ? 'L’écran ouvert avec ce lien s’éteint, et le QR qu’il montrait ne vaut plus rien. Il faudra ouvrir le nouveau lien sur la télé. À faire si le lien a circulé.'
            : 'L’écran remercie et dit que le salon est terminé, et plus aucun QR ne marche. Les cartes déjà données marchent toujours. Pour un simple creux, la pause suffit.'}
        </p>
      </Modal>
    </section>
  );
}
