'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { SERIES_KIND_LABELS, type SeriesListRow, shareText } from '@/lib/collection';
import { moveSeriesAction, setCollectionSwitchAction } from './actions';
import { SeriesStatusBadge } from './SeriesStatusBadge';

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

export function SeriesListClient({
  rows,
  keptMembers,
  enabled,
}: {
  rows: SeriesListRow[];
  keptMembers: number;
  enabled: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <SwitchCard enabled={enabled} setError={setError} setNotice={setNotice} />

      {notice ? (
        <div role="status" className="admin-card px-4 py-3 text-[13px]">
          {notice}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="admin-card border-bento-red bg-bento-red/10 px-4 py-3 text-[13px] text-bento-red"
        >
          {error}
        </div>
      ) : null}

      <section className="admin-card overflow-hidden">
        <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
          Les séries, dans l’ordre de l’album
        </header>
        <p className="border-b border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
          Une série naît en brouillon : on y ajoute ses vignettes, de 1 à 9, puis on la publie ou on
          la programme. Sortie, elle ne gagne ni ne perd de case ; retirée, elle reste dans les
          albums de ceux qui l’ont. « Complétée par » compte les comptes gardés, les seuls qui
          collectionnent ({plural(keptMembers, 'compte', 'comptes')} aujourd’hui).
        </p>
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-[13px] text-admin-muted">Aucune série pour l’instant.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                  <th className="px-4 py-2 font-medium">Série</th>
                  <th className="px-2 py-2 font-medium">Type</th>
                  <th className="px-2 py-2 font-medium">Statut</th>
                  <th className="px-2 py-2 text-right font-medium">Vignettes</th>
                  <th className="px-2 py-2 text-right font-medium">Exemplaires</th>
                  <th className="px-2 py-2 text-right font-medium">Complétée par</th>
                  <th className="px-4 py-2 text-right font-medium">Ordre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-border">
                {rows.map((row, index) => (
                  <Row
                    key={row.id}
                    row={row}
                    keptMembers={keptMembers}
                    first={index === 0}
                    last={index === rows.length - 1}
                    setError={setError}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Row({
  row,
  keptMembers,
  first,
  last,
  setError,
}: {
  row: SeriesListRow;
  keptMembers: number;
  first: boolean;
  last: boolean;
  setError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const move = (direction: 'up' | 'down') => {
    setError(null);
    startTransition(async () => {
      const res = await moveSeriesAction(row.id, direction);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };

  return (
    <tr className={row.status === 'draft' ? 'bg-admin-surface-2' : ''}>
      <td className="px-4 py-2.5">
        <Link
          href={`/collection/series/${row.id}`}
          className="text-[13px] font-semibold text-admin-ink hover:underline"
        >
          {row.name}
        </Link>
      </td>
      <td className="px-2 py-2.5 text-admin-ink-2">{SERIES_KIND_LABELS[row.kind]}</td>
      <td className="px-2 py-2.5">
        <SeriesStatusBadge series={row} />
      </td>
      <td className="px-2 py-2.5 text-right tabular-nums">
        {row.size}
        {row.incomplete > 0 ? (
          <div className="text-[11px] text-admin-muted">
            {plural(row.incomplete, 'incomplète', 'incomplètes')}
          </div>
        ) : null}
      </td>
      <td className="px-2 py-2.5 text-right tabular-nums">{row.copies.toLocaleString('fr-FR')}</td>
      <td className="px-2 py-2.5 text-right tabular-nums">
        {shareText(row.completedBy, keptMembers)}
      </td>
      <td className="px-4 py-2.5 text-right">
        <div className="inline-flex gap-1">
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-btn-sm"
            onClick={() => move('up')}
            disabled={pending || first}
            aria-label={`Monter « ${row.name} »`}
          >
            ↑
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-btn-sm"
            onClick={() => move('down')}
            disabled={pending || last}
            aria-label={`Descendre « ${row.name} »`}
          >
            ↓
          </button>
        </div>
      </td>
    </tr>
  );
}

/**
 * L'interrupteur de la collection (D2, D16). Les deux sens se confirment :
 * allumée, la 2.5 montre l'onglet ; éteinte, il disparaît de tous les
 * téléphones d'un coup.
 */
function SwitchCard({
  enabled,
  setError,
  setNotice,
}: {
  enabled: boolean;
  setError: (e: string | null) => void;
  setNotice: (n: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const apply = (next: boolean) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await setCollectionSwitchAction(next);
      if (!res.ok) setError(res.error);
      else if (next && res.value > 0) {
        setNotice(`Collectionneur rattrapé pour ${plural(res.value, 'compte', 'comptes')}.`);
      }
      setConfirming(false);
      router.refresh();
    });
  };

  return (
    <section className="admin-card flex flex-wrap items-center gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[14px] font-semibold">
          La collection dans l’app
          {enabled ? (
            <span className="admin-badge admin-badge-success">allumée</span>
          ) : (
            <span className="admin-badge admin-badge-warn">éteinte</span>
          )}
        </div>
        <p className="mt-1 text-[12px] text-admin-muted">
          Éteinte, l’app garde la barre de la 2.0.0, Notifs compris, et ne montre rien de la
          collection ; les séries se préparent ici en attendant. Allumée, l’onglet Collection
          remplace Notifs dans la 2.5, et seulement dans elle.
        </p>
      </div>
      <button
        type="button"
        className={enabled ? 'admin-btn admin-btn-sm' : 'admin-btn admin-btn-primary admin-btn-sm'}
        disabled={pending}
        onClick={() => setConfirming(true)}
      >
        {enabled ? 'Éteindre' : 'Allumer'}
      </button>

      <Modal
        open={confirming}
        onOpenChange={setConfirming}
        crumbs="Collection · interrupteur"
        title={enabled ? 'Éteindre la collection ?' : 'Allumer la collection ?'}
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setConfirming(false)}
            >
              Annuler
            </button>
            <button
              type="button"
              className={
                enabled
                  ? 'admin-btn admin-btn-danger admin-btn-sm'
                  : 'admin-btn admin-btn-primary admin-btn-sm'
              }
              disabled={pending}
              onClick={() => apply(!enabled)}
            >
              {enabled ? 'Éteindre' : 'Allumer'}
            </button>
          </>
        }
      >
        {enabled ? (
          <p className="text-[14px]">
            L’onglet Collection disparaît de tous les téléphones, Notifs reprend sa place, et
            Collectionneur quitte la liste des succès. Rien n’est perdu : rallumée, chacun retrouve
            son album.
          </p>
        ) : (
          <p className="text-[14px]">
            Dans la 2.5, l’onglet Collection remplace Notifs et les séries publiées s’y montrent ;
            la 2.0.0 n’y voit rien. Ceux qui ont déjà complété une boîte reçoivent Collectionneur
            tout de suite, sans push.
          </p>
        )}
      </Modal>
    </section>
  );
}
