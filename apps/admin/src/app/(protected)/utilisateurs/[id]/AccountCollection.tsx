'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { VignetteFrame } from '@/components/vignette/VignetteFrame';
import {
  RARITY_LABELS,
  SOURCE_LABELS,
  plural,
  toCoreVignette,
  type AlbumBox,
  type AlbumCopy,
  type GiftableSeries,
} from '@/lib/collection';
import {
  GIFT_REASONS,
  MOTIF_DETAIL_MAX,
  REVOKE_REASONS,
  composeMotif,
} from '@/lib/collection-reasons';
import { giveVignetteAction, revokeCopyAction } from './actions';

const PARIS_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});

const date = (iso: string) => PARIS_DATE.format(new Date(iso));

/**
 * L'album d'un compte, boîte par boîte (§7.2), avec les deux gestes de
 * l'équipe : donner une vignette, retirer un exemplaire. Chacun demande un
 * motif, écrit au journal.
 */
export function AccountCollection({
  userId,
  kept,
  editorial,
  boxes,
  giftable,
}: {
  userId: string;
  kept: boolean;
  editorial: boolean;
  boxes: AlbumBox[];
  giftable: GiftableSeries[];
}) {
  const [giving, setGiving] = useState(false);
  const [revoking, setRevoking] = useState<AlbumCopy | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const alive = boxes.reduce((n, b) => n + b.copies.filter((c) => !c.revokedAt).length, 0);
  const complete = boxes.filter((b) => b.complete).length;
  const giftableCount = giftable.reduce((n, s) => n + s.vignettes.length, 0);
  const refusal = editorial
    ? 'Un profil invité ne collectionne pas : seuls les comptes gardés ont un album.'
    : !kept
      ? 'Ce compte n’a pas d’adresse : il n’est pas gardé, et seuls les comptes gardés collectionnent.'
      : giftableCount === 0
        ? 'Aucune série sortie à donner pour l’instant.'
        : null;

  return (
    <section className="admin-card overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-admin-border bg-admin-bg/60 px-4 py-3">
        <h2 className="text-[13px] font-semibold">Album</h2>
        <span className="text-[12px] text-admin-muted">
          {plural(alive, 'exemplaire', 'exemplaires')} ·{' '}
          {plural(complete, 'boîte complète', 'boîtes complètes')}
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
          Donner une vignette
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

      {boxes.length === 0 ? (
        <p className="px-4 py-5 text-[13px] text-admin-muted">Aucune vignette.</p>
      ) : (
        <div className="divide-y divide-admin-border">
          {boxes.map((box) => (
            <div key={box.series.id} className="px-4 py-3">
              <div className="mb-2 flex flex-wrap items-baseline gap-2 text-[13px]">
                <span className="font-semibold">{box.series.name}</span>
                <span className="text-admin-muted">
                  {box.owned} sur {box.size}
                </span>
                {box.complete ? (
                  <span className="admin-badge admin-badge-success">complète</span>
                ) : null}
                {box.series.status === 'retired' ? (
                  <span className="admin-badge admin-badge-warn">série retirée</span>
                ) : null}
              </div>
              <table className="w-full border-collapse text-[12px]">
                <tbody className="divide-y divide-admin-border/60">
                  {box.copies.map((copy) => (
                    <CopyRow
                      key={copy.id}
                      copy={copy}
                      size={box.size}
                      onRevoke={() => {
                        setNotice(null);
                        setRevoking(copy);
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {giving ? (
        <GiveModal
          userId={userId}
          giftable={giftable}
          onClose={() => setGiving(false)}
          onDone={(text) => {
            setGiving(false);
            setNotice(text);
          }}
        />
      ) : null}
      {revoking ? (
        <RevokeModal
          copy={revoking}
          onClose={() => setRevoking(null)}
          onDone={(text) => {
            setRevoking(null);
            setNotice(text);
          }}
        />
      ) : null}
    </section>
  );
}

function CopyRow({
  copy,
  size,
  onRevoke,
}: {
  copy: AlbumCopy;
  size: number;
  onRevoke: () => void;
}) {
  const v = copy.vignette;
  return (
    <tr className={copy.revokedAt ? 'text-admin-muted' : ''}>
      <td className="w-[52px] py-1.5 pr-2">
        <VignetteFrame
          vignette={toCoreVignette(v, { name: copy.series.name, size })}
          width={44}
          size="s"
          still
          className={copy.revokedAt ? 'opacity-40' : undefined}
        />
      </td>
      <td className="py-1.5 pr-2">
        <span className="font-semibold">
          {v.number}. {v.name}
        </span>
        <span className="block text-[11px] text-admin-muted">
          {RARITY_LABELS[v.rarity]}
          {copy.serial ? `, exemplaire n°\u00a0${copy.serial}` : ''}
        </span>
      </td>
      <td className="py-1.5 pr-2">{SOURCE_LABELS[copy.source]}</td>
      <td className="py-1.5 pr-2 tabular-nums">{date(copy.obtainedAt)}</td>
      <td className="py-1.5 pr-2">
        {copy.revokedAt ? (
          <span className="admin-badge admin-badge-warn">retiré le {date(copy.revokedAt)}</span>
        ) : copy.seenAt ? (
          <span className="text-admin-muted">vue</span>
        ) : (
          <span className="admin-badge admin-badge-live">nouvelle</span>
        )}
      </td>
      <td className="py-1.5 text-right">
        {copy.revokedAt ? null : (
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-btn-sm"
            onClick={onRevoke}
            aria-label={`Retirer cet exemplaire de « ${v.name} »`}
          >
            Retirer
          </button>
        )}
      </td>
    </tr>
  );
}

/** Un motif en liste fermée, et sa précision (« Autre » l'exige). */
export function MotifFields({
  reasons,
  reasonId,
  detail,
  setReasonId,
  setDetail,
  max = MOTIF_DETAIL_MAX,
  placeholder = 'Le quiz du live du 12 décembre',
}: {
  reasons: readonly { id: string; label: string }[];
  reasonId: string;
  detail: string;
  setReasonId: (id: string) => void;
  setDetail: (d: string) => void;
  /** La longueur permise de la précision ; 200 par défaut. */
  max?: number;
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-[12px] font-medium">
        Motif
        <select
          className="admin-select"
          value={reasonId}
          onChange={(e) => setReasonId(e.target.value)}
        >
          <option value="">Choisis un motif</option>
          {reasons.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-[12px] font-medium">
        <span className="flex items-baseline justify-between">
          Précision {reasonId === 'autre' ? '' : '(facultative)'}
          <span className="font-mono text-[11px] text-admin-muted">
            {Array.from(detail.trim()).length}/{max}
          </span>
        </span>
        <input
          className="admin-input"
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder={placeholder}
        />
        <span className="font-normal text-admin-muted">Écrite au journal, avec le motif.</span>
      </label>
    </div>
  );
}

function GiveModal({
  userId,
  giftable,
  onClose,
  onDone,
}: {
  userId: string;
  giftable: GiftableSeries[];
  onClose: () => void;
  onDone: (notice: string) => void;
}) {
  const router = useRouter();
  const [seriesId, setSeriesId] = useState(giftable.find((s) => s.vignettes.length > 0)?.id ?? '');
  const series = giftable.find((s) => s.id === seriesId);
  const [vignetteId, setVignetteId] = useState(series?.vignettes[0]?.id ?? '');
  const [reasonId, setReasonId] = useState('');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const chosen = series?.vignettes.find((v) => v.id === vignetteId);

  const submit = () => {
    setError(null);
    const motif = composeMotif(GIFT_REASONS, reasonId, detail);
    if (!motif.ok) {
      setError(motif.error);
      return;
    }
    if (!chosen) {
      setError('Choisis une vignette.');
      return;
    }
    startTransition(async () => {
      const res = await giveVignetteAction(userId, chosen.id, reasonId, detail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onDone(`« ${chosen.name} » donnée : elle est dans son album.`);
      router.refresh();
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs="Album · don"
      title="Donner une vignette"
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary admin-btn-sm"
            disabled={pending || !chosen}
            onClick={submit}
          >
            {pending ? 'Don…' : 'Donner'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-[12px] font-medium">
          Série
          <select
            className="admin-select"
            value={seriesId}
            onChange={(e) => {
              setSeriesId(e.target.value);
              setVignetteId(giftable.find((s) => s.id === e.target.value)?.vignettes[0]?.id ?? '');
            }}
          >
            {giftable.map((s) => (
              <option key={s.id} value={s.id} disabled={s.vignettes.length === 0}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[12px] font-medium">
          Vignette
          <select
            className="admin-select"
            value={vignetteId}
            onChange={(e) => setVignetteId(e.target.value)}
          >
            {(series?.vignettes ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.number}. {v.name} ({RARITY_LABELS[v.rarity].toLowerCase()})
              </option>
            ))}
          </select>
          <span className="font-normal text-admin-muted">
            Les légendaires ne se donnent pas : elles arrivent numérotées avec les événements. Un
            double s’ajoute aux autres exemplaires.
          </span>
        </label>
        <MotifFields
          reasons={GIFT_REASONS}
          reasonId={reasonId}
          detail={detail}
          setReasonId={setReasonId}
          setDetail={setDetail}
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

function RevokeModal({
  copy,
  onClose,
  onDone,
}: {
  copy: AlbumCopy;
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
    const motif = composeMotif(REVOKE_REASONS, reasonId, detail);
    if (!motif.ok) {
      setError(motif.error);
      return;
    }
    startTransition(async () => {
      const res = await revokeCopyAction(copy.id, reasonId, detail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onDone(`Exemplaire de « ${copy.vignette.name} » retiré.`);
      router.refresh();
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      crumbs="Album · retrait"
      title={`Retirer « ${copy.vignette.name} » ?`}
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-danger admin-btn-sm"
            disabled={pending}
            onClick={submit}
          >
            {pending ? 'Retrait…' : 'Retirer'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-[14px]">
          Cet exemplaire, obtenu le {date(copy.obtainedAt)} (
          {SOURCE_LABELS[copy.source].toLowerCase()}), ne compte plus nulle part : ni dans l’album,
          ni dans les compteurs. Sa ligne reste, pour l’histoire. Un succès déjà gagné reste gagné.
        </p>
        <MotifFields
          reasons={REVOKE_REASONS}
          reasonId={reasonId}
          detail={detail}
          setReasonId={setReasonId}
          setDetail={setDetail}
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
