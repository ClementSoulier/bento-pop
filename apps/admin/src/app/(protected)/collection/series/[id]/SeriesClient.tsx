'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { BoxFrame, VignetteFrame } from '@/components/vignette/VignetteFrame';
import {
  CONTENT_LABELS,
  RARITY_LABELS,
  SERIES_SIZE_MAX,
  effectiveStatus,
  moveInOrder,
  plural,
  publishBlockers,
  seriesActions,
  toCoreVignette,
  vignetteMissing,
  type SeriesAction,
  type SeriesRow,
  type VignetteRow,
} from '@/lib/collection';
import type { BoxItem } from '@/lib/vignette/core';
import { deleteSeriesAction, reorderVignettesAction, setSeriesStatusAction } from '../../actions';
import { SeriesStatusBadge } from '../../SeriesStatusBadge';
import { SeriesForm } from '../SeriesForm';

export function SeriesClient({
  series,
  vignettes,
}: {
  series: SeriesRow;
  vignettes: VignetteRow[];
}) {
  const [error, setError] = useState<string | null>(null);
  const hasLegendary = vignettes.some((v) => v.rarity === 'legendary');

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-6">
        {error ? (
          <div
            role="alert"
            className="admin-card border-bento-red bg-bento-red/10 px-4 py-3 text-[13px] text-bento-red"
          >
            {error}
          </div>
        ) : null}
        <StatusCard series={series} vignettes={vignettes} setError={setError} />
        <VignetteList series={series} vignettes={vignettes} setError={setError} />
        <section className="flex flex-col gap-3">
          <h2 className="text-[14px] font-semibold">La série</h2>
          <SeriesForm
            id={series.id}
            hasLegendary={hasLegendary}
            initial={{
              name: series.name,
              intro: series.intro ?? '',
              kind: series.kind,
              tint: series.tint,
              coverUrl: series.coverUrl ?? '',
            }}
          />
        </section>
      </div>
      <BoxPreview series={series} vignettes={vignettes} />
    </div>
  );
}

const ACTION_LABELS: Record<SeriesAction, string> = {
  publish: 'Publier maintenant',
  schedule: 'Programmer',
  draft: 'Remettre en brouillon',
  retire: 'Retirer',
  republish: 'Republier',
};

/** `datetime-local` à l'heure du navigateur (Paris pour l'équipe). */
function toLocalInput(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Le statut et ses gestes. Publier ou programmer demande une série
 * complète ; retirer la garde dans les albums ; la suppression ne vaut que
 * pour un brouillon.
 */
function StatusCard({
  series,
  vignettes,
  setError,
}: {
  series: SeriesRow;
  vignettes: VignetteRow[];
  setError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<SeriesAction | 'delete' | null>(null);
  const [scheduleAt, setScheduleAt] = useState(() => toLocalInput(series.publishAt));
  const copies = vignettes.reduce((n, v) => n + v.copies, 0);
  const actions = seriesActions(series, copies);
  const blockers = publishBlockers(vignettes);
  const status = effectiveStatus(series);
  const canPublish = blockers.length === 0;

  const run = (action: SeriesAction) => {
    setError(null);
    startTransition(async () => {
      const at = action === 'schedule' ? new Date(scheduleAt).toISOString() : undefined;
      const res = await setSeriesStatusAction(series.id, action, at);
      if (!res.ok) setError(res.error);
      setConfirm(null);
      router.refresh();
    });
  };

  const remove = () => {
    setError(null);
    startTransition(async () => {
      const res = await deleteSeriesAction(series.id);
      if (!res.ok) {
        setError(res.error);
        setConfirm(null);
        return;
      }
      router.push('/collection');
    });
  };

  const explain: Record<SeriesAction, string> = {
    publish:
      'Elle sort tout de suite : l’album de la 2.5 la montre, et l’équipe peut en donner. Ses cases ne bougent plus : ni ajout, ni retrait.',
    schedule: `Elle sortira le ${scheduleAt ? new Date(scheduleAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : '…'}, sans autre geste. D’ici là, elle se reprogramme ou revient en brouillon.`,
    draft:
      'Elle quitte l’album ; ses cases redeviennent modifiables. Possible tant que personne n’en a d’exemplaire.',
    retire:
      'Elle quitte le catalogue, mais reste dans les albums de ceux qui en ont : rien ne leur est repris.',
    republish: 'Elle revient au catalogue, à sa place.',
  };

  return (
    <section className="admin-card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[14px] font-semibold">Statut</h2>
        <SeriesStatusBadge series={series} />
        <span className="ml-auto text-[12px] text-admin-muted">
          {plural(copies, 'exemplaire distribué', 'exemplaires distribués')}
        </span>
      </div>

      {(actions.includes('publish') || actions.includes('schedule')) && !canPublish ? (
        <div className="rounded-admin-input border border-admin-border bg-admin-surface-2 px-3 py-2.5 text-[12px]">
          <p className="font-semibold">Pas encore publiable :</p>
          <ul className="mt-1 list-disc pl-5 text-admin-ink-2">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-2">
        {actions.map((action) =>
          action === 'schedule' ? (
            <span key={action} className="inline-flex items-end gap-2">
              <label className="flex flex-col gap-1 text-[12px] font-medium">
                Sortie le
                <input
                  type="datetime-local"
                  className="admin-input"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                disabled={pending || !canPublish || !scheduleAt}
                onClick={() => setConfirm('schedule')}
              >
                {status === 'scheduled' ? 'Reprogrammer' : 'Programmer'}
              </button>
            </span>
          ) : (
            <button
              key={action}
              type="button"
              className={
                action === 'publish' || action === 'republish'
                  ? 'admin-btn admin-btn-primary admin-btn-sm'
                  : 'admin-btn admin-btn-sm'
              }
              disabled={pending || (action === 'publish' && !canPublish)}
              onClick={() => setConfirm(action)}
            >
              {ACTION_LABELS[action]}
            </button>
          ),
        )}
        {series.status === 'draft' ? (
          <button
            type="button"
            className="admin-btn admin-btn-danger admin-btn-sm ml-auto"
            disabled={pending}
            onClick={() => setConfirm('delete')}
          >
            Supprimer le brouillon
          </button>
        ) : null}
      </div>
      <p className="text-[12px] text-admin-muted">
        « Annoncer par push » arrive avec les push de la collection, au chantier 44.
      </p>

      <Modal
        open={confirm !== null}
        onOpenChange={(open) => (open ? null : setConfirm(null))}
        crumbs={`Collection · ${series.name}`}
        title={
          confirm === 'delete'
            ? 'Supprimer ce brouillon ?'
            : confirm
              ? `${confirm === 'schedule' && status === 'scheduled' ? 'Reprogrammer' : ACTION_LABELS[confirm]} ?`
              : ''
        }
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
              className={
                confirm === 'delete' || confirm === 'retire'
                  ? 'admin-btn admin-btn-danger admin-btn-sm'
                  : 'admin-btn admin-btn-primary admin-btn-sm'
              }
              disabled={pending}
              onClick={() => (confirm === 'delete' ? remove() : confirm ? run(confirm) : null)}
            >
              {confirm === 'delete' ? 'Supprimer' : 'Confirmer'}
            </button>
          </>
        }
      >
        <p className="text-[14px]">
          {confirm === 'delete'
            ? `« ${series.name} » et ses ${plural(vignettes.length, 'vignette', 'vignettes')} disparaissent. Personne n’en a d’exemplaire.`
            : confirm
              ? explain[confirm]
              : null}
        </p>
      </Modal>
    </section>
  );
}

/**
 * Les cases dans leur ordre : au glisser-déposer, ou un cran à la fois au
 * clavier. L'ordre reste libre quel que soit le statut ; une case s'ajoute
 * ou se retire en brouillon seulement.
 */
function VignetteList({
  series,
  vignettes,
  setError,
}: {
  series: SeriesRow;
  vignettes: VignetteRow[];
  setError: (e: string | null) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [order, setOrder] = useState(() => vignettes.map((v) => v.id));
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);

  useEffect(() => setOrder(vignettes.map((v) => v.id)), [vignettes]);

  const byId = useMemo(() => new Map(vignettes.map((v) => [v.id, v])), [vignettes]);
  const draft = series.status === 'draft';
  const full = vignettes.length >= SERIES_SIZE_MAX;

  const commit = (next: string[]) => {
    if (next.join() === order.join()) return;
    setOrder(next);
    setError(null);
    startTransition(async () => {
      const res = await reorderVignettesAction(series.id, next);
      if (!res.ok) {
        setError(res.error);
        setOrder(vignettes.map((v) => v.id));
      }
      router.refresh();
    });
  };

  return (
    <section className="admin-card overflow-hidden">
      <header className="flex items-center gap-3 border-b border-admin-border bg-admin-bg/60 px-4 py-3">
        <h2 className="text-[13px] font-semibold">
          Les vignettes · {vignettes.length}/{SERIES_SIZE_MAX}
        </h2>
        {draft ? (
          full ? (
            <span className="ml-auto text-[12px] text-admin-muted">
              Neuf cases, la boîte est pleine.
            </span>
          ) : (
            <Link
              href={`/collection/series/${series.id}/vignettes/nouvelle`}
              className="admin-btn admin-btn-primary admin-btn-sm ml-auto"
            >
              Ajouter une vignette
            </Link>
          )
        ) : (
          <span className="ml-auto text-[12px] text-admin-muted">
            Sortie : ses cases ne s’ajoutent ni ne se retirent plus, l’ordre reste libre.
          </span>
        )}
      </header>
      {vignettes.length === 0 ? (
        <p className="px-4 py-6 text-[13px] text-admin-muted">
          Aucune vignette. Une boîte en compte de 1 à 9 : leur nombre fait sa disposition.
        </p>
      ) : (
        <ol className="divide-y divide-admin-border" aria-busy={pending}>
          {order.map((id, index) => {
            const v = byId.get(id);
            if (!v) return null;
            const missing = vignetteMissing(v);
            return (
              <li
                key={id}
                draggable={!pending}
                onDragStart={() => setDragging(index)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(index);
                }}
                onDragLeave={() => setOver((o) => (o === index ? null : o))}
                onDragEnd={() => {
                  setDragging(null);
                  setOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging !== null) commit(moveInOrder(order, dragging, index));
                  setDragging(null);
                  setOver(null);
                }}
                className={`flex cursor-grab items-center gap-3 px-4 py-2.5 ${
                  over === index && dragging !== index ? 'bg-admin-yellow-soft' : ''
                } ${dragging === index ? 'opacity-50' : ''}`}
              >
                <span aria-hidden className="select-none font-mono text-[14px] text-admin-muted-2">
                  ⋮⋮
                </span>
                <span className="w-6 text-right font-mono text-[12px] text-admin-muted">
                  {index + 1}
                </span>
                <VignetteFrame
                  vignette={toCoreVignette(
                    { ...v, number: index + 1 },
                    { name: series.name, size: vignettes.length },
                  )}
                  width={54}
                  size="s"
                  still
                  label=""
                />
                <span className="min-w-0 flex-1">
                  <Link
                    href={`/collection/series/${series.id}/vignettes/${v.id}`}
                    className="text-[13px] font-semibold text-admin-ink hover:underline"
                  >
                    {v.name}
                  </Link>
                  <span className="block text-[12px] text-admin-muted">
                    {CONTENT_LABELS[v.content]} · {RARITY_LABELS[v.rarity]}
                    {v.copies > 0 ? ` · ${plural(v.copies, 'exemplaire', 'exemplaires')}` : ''}
                  </span>
                  {missing.length > 0 ? (
                    <span className="admin-badge admin-badge-warn mt-1">incomplète</span>
                  ) : null}
                </span>
                <span className="inline-flex gap-1">
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    disabled={pending || index === 0}
                    aria-label={`Monter « ${v.name} »`}
                    onClick={() => commit(moveInOrder(order, index, index - 1))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    disabled={pending || index === order.length - 1}
                    aria-label={`Descendre « ${v.name} »`}
                    onClick={() => commit(moveInOrder(order, index, index + 1))}
                  >
                    ↓
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

type BoxMode = 'complete' | 'open' | 'half' | 'empty';

const BOX_MODES: { id: BoxMode; label: string }[] = [
  { id: 'complete', label: 'Complète' },
  { id: 'open', label: 'Ouverte' },
  { id: 'half', label: 'En cours' },
  { id: 'empty', label: 'Vide' },
];

/** L'aperçu de la boîte au cadre du design, cases vides comprises. */
function BoxPreview({ series, vignettes }: { series: SeriesRow; vignettes: VignetteRow[] }) {
  const [mode, setMode] = useState<BoxMode>('open');
  const items: BoxItem[] = vignettes.map((v, index) => ({
    ...toCoreVignette(v, { name: series.name, size: vignettes.length }),
    empty: mode === 'empty' || (mode === 'half' && index % 2 === 1),
  }));
  return (
    <aside className="admin-card flex flex-col gap-4 p-5 xl:sticky xl:top-20">
      <div className="flex items-center gap-2">
        <h2 className="text-[14px] font-semibold">La boîte</h2>
        <div role="group" aria-label="État de la boîte" className="ml-auto inline-flex gap-1">
          {BOX_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              className={`admin-btn admin-btn-sm ${mode === m.id ? 'admin-btn-primary' : 'admin-btn-ghost'}`}
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {vignettes.length === 0 ? (
        <p className="text-[13px] text-admin-muted">
          La boîte se dessine dès la première vignette.
        </p>
      ) : (
        <div className="flex justify-center rounded-admin-input bg-bento-yellow px-3 py-5">
          <BoxFrame
            title={series.name}
            tint={series.tint}
            items={items}
            illustration={series.coverUrl}
            width={370}
            lid={mode === 'complete' ? 'closed' : 'open'}
          />
        </div>
      )}
      <p className="text-[12px] text-admin-muted">
        Sur un iPhone, à la largeur de l’album. Vide, chaque case montre sa silhouette, son numéro
        et sa provenance.
      </p>
    </aside>
  );
}
