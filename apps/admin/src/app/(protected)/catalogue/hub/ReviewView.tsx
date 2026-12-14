'use client';

/**
 * Vue « À valider » : les propositions des joueurs, de la plus ancienne à la
 * plus récente, puis les brouillons de l'équipe. Chaque ligne montre les items
 * validés qui lui ressemblent : un doublon probable se fusionne d'un clic au
 * lieu d'être validé une seconde fois.
 */
import { useState } from 'react';
import { mergeItems, rejectItem, validateDraftsAction, validateItem } from '../actions';
import {
  BentoCount,
  EmptyState,
  ImageSearchPanel,
  ItemLink,
  ItemThumb,
  SourceTag,
  TypeTag,
  metaLine,
  relativeTime,
  ShowMore,
  useReveal,
  useRunner,
  type HubItem,
  type LookalikeRef,
} from './shared';

type Props = {
  pending: HubItem[];
  drafts: HubItem[];
  lookalikes: Record<string, LookalikeRef[]>;
  byId: ReadonlyMap<string, HubItem>;
  nowIso: string;
};

export function ReviewView({ pending, drafts, lookalikes, byId, nowIso }: Props) {
  if (pending.length === 0 && drafts.length === 0) {
    return (
      <EmptyState title="Rien à valider.">
        Les propositions des joueurs arrivent ici, la plus ancienne en tête, avec les items du
        catalogue qui leur ressemblent.
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <SectionTitle
          title="Propositions des joueurs"
          count={pending.length}
          hint={
            pending[0]
              ? `La plus ancienne est arrivée ${relativeTime(pending[0].submittedAt ?? pending[0].createdAt, nowIso)}. L’auteur reçoit une notification à chaque décision.`
              : 'Aucune proposition en attente.'
          }
        />
        {pending.map((item) => (
          <ProposalCard
            key={item.id}
            item={item}
            lookalikes={resolve(lookalikes[item.id], byId)}
            nowIso={nowIso}
          />
        ))}
      </section>
      {drafts.length > 0 ? (
        <DraftList drafts={drafts} lookalikes={lookalikes} byId={byId} nowIso={nowIso} />
      ) : null}
    </div>
  );
}

function resolve(refs: LookalikeRef[] | undefined, byId: ReadonlyMap<string, HubItem>) {
  return (refs ?? []).flatMap((r) => {
    const item = byId.get(r.id);
    return item ? [{ ...r, item }] : [];
  });
}

type Resolved = ReturnType<typeof resolve>[number];

export function SectionTitle({
  title,
  count,
  hint,
}: {
  title: string;
  count: number;
  hint?: string;
}) {
  return (
    <header className="flex flex-col gap-0.5">
      <h2 className="text-[16px] font-bold">
        {title} <span className="font-semibold text-admin-muted">{count}</span>
      </h2>
      {hint ? <p className="text-[13px] text-admin-muted">{hint}</p> : null}
    </header>
  );
}

// ─── Une proposition ───────────────────────────────────────────────────

const REJECT_PRESETS = [
  'Cet item existe déjà dans le catalogue.',
  'Nous n’avons pas trouvé cette œuvre : vérifie le titre.',
  'Ce n’est pas une œuvre ni une personnalité de la pop culture.',
];

function ProposalCard({
  item,
  lookalikes,
  nowIso,
}: {
  item: HubItem;
  lookalikes: Resolved[];
  nowIso: string;
}) {
  const { pending, run } = useRunner();
  const [panel, setPanel] = useState<'none' | 'reject' | 'image'>('none');
  const [reason, setReason] = useState('');
  const [confirmMerge, setConfirmMerge] = useState<string | null>(null);
  const likely = lookalikes.find((l) => l.likely);

  const merge = (target: HubItem) =>
    run(
      () => mergeItems({ canonicalId: target.id, loserIds: [item.id] }),
      `« ${item.title} » fusionné dans « ${target.title} ».`,
    );

  return (
    <article
      className={`admin-card flex flex-col gap-3 p-4 ${likely ? 'border-admin-purple/50' : ''}`}
    >
      <div className="flex flex-wrap items-start gap-4 sm:flex-nowrap">
        <ItemThumb item={item} size="md" />
        <div className="flex min-w-[200px] flex-1 flex-col gap-1 sm:min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-admin-muted">
            <TypeTag label={item.typeLabel} />
            <span>
              proposé {relativeTime(item.submittedAt ?? item.createdAt, nowIso)}
              {item.author ? (
                <>
                  {' par '}
                  {item.author.pseudo ? (
                    <span className="font-semibold text-admin-ink">@{item.author.pseudo}</span>
                  ) : (
                    'un compte sans pseudo'
                  )}
                </>
              ) : null}
            </span>
            <span aria-hidden>·</span>
            <BentoCount count={item.bentoCount} />
          </div>
          <ItemLink item={item} className="text-[17px]" />
          {metaLine(item) ? <p className="text-[13px] text-admin-muted">{metaLine(item)}</p> : null}
        </div>
        <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => setPanel((p) => (p === 'image' ? 'none' : 'image'))}
            disabled={pending}
            className="admin-btn admin-btn-sm admin-btn-ghost"
          >
            {item.imageUrl ? 'Changer l’image' : 'Image'}
          </button>
          <button
            type="button"
            onClick={() => setPanel((p) => (p === 'reject' ? 'none' : 'reject'))}
            disabled={pending}
            className="admin-btn admin-btn-sm admin-btn-danger"
          >
            Refuser
          </button>
          {likely ? (
            <button
              type="button"
              onClick={() =>
                run(() => validateItem({ itemId: item.id }), `« ${item.title} » validé.`)
              }
              disabled={pending}
              className="admin-btn admin-btn-sm"
              title="Valider quand même, comme une œuvre à part"
            >
              Valider quand même
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                run(() => validateItem({ itemId: item.id }), `« ${item.title} » validé.`)
              }
              disabled={pending}
              className="admin-btn admin-btn-sm admin-btn-accent"
            >
              Valider
            </button>
          )}
        </div>
      </div>

      {lookalikes.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-lg bg-admin-surface-2 p-3">
          <p className="text-[12px] font-semibold text-admin-ink-2">
            {likely
              ? 'Doublon probable : cet item existe sans doute déjà'
              : 'Déjà au catalogue, avec un titre voisin'}
          </p>
          <ul className="flex flex-col gap-2">
            {lookalikes.map((l) => (
              <li key={l.id} className="flex items-center gap-3">
                <ItemThumb item={l.item} size="xs" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px]">
                    <ItemLink item={l.item} />
                    {metaLine(l.item) ? (
                      <span className="text-admin-muted"> · {metaLine(l.item)}</span>
                    ) : null}
                  </span>
                  <span className="text-[11px] text-admin-muted">
                    titre ressemblant à {Math.round(l.score * 100)} % ·{' '}
                    <BentoCount count={l.item.bentoCount} />
                    {l.warning ? (
                      <span className="text-admin-ink-2">
                        {' '}
                        · sans doute une autre œuvre : {l.warning}
                      </span>
                    ) : null}
                  </span>
                </div>
                {confirmMerge === l.id ? (
                  <span className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmMerge(null)}
                      className="admin-btn admin-btn-sm admin-btn-ghost"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => merge(l.item)}
                      disabled={pending}
                      className="admin-btn admin-btn-sm admin-btn-primary"
                    >
                      Confirmer la fusion
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmMerge(l.id)}
                    disabled={pending}
                    className={`admin-btn admin-btn-sm ${l.likely ? 'admin-btn-accent' : ''}`}
                  >
                    Fusionner dedans
                  </button>
                )}
              </li>
            ))}
          </ul>
          {confirmMerge ? (
            <p className="text-[11px] text-admin-muted">
              Les bentos qui portent la proposition passeront sur l’item gardé, et son titre
              deviendra un alias.
            </p>
          ) : null}
        </div>
      ) : null}

      {panel === 'reject' ? (
        <div className="flex flex-col gap-2 rounded-lg border border-bento-red/30 bg-admin-red-soft/40 p-3">
          <label
            htmlFor={`reason-${item.id}`}
            className="text-[12px] font-semibold text-admin-ink-2"
          >
            Motif, envoyé à l’auteur dans sa notification (facultatif)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {REJECT_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReason(p)}
                className="rounded-full border border-admin-border bg-white px-2.5 py-1 text-[11px] hover:border-bento-ink"
              >
                {p}
              </button>
            ))}
          </div>
          <textarea
            id={`reason-${item.id}`}
            className="admin-textarea min-h-[60px] text-[13px]"
            value={reason}
            maxLength={280}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Un mot pour l’auteur…"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPanel('none')}
              className="admin-btn admin-btn-sm admin-btn-ghost"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(
                  () => rejectItem({ itemId: item.id, reason: reason.trim() || undefined }),
                  `« ${item.title} » refusé.`,
                )
              }
              className="admin-btn admin-btn-sm admin-btn-danger"
            >
              Refuser la proposition
            </button>
          </div>
        </div>
      ) : null}

      {panel === 'image' ? (
        <ImageSearchPanel itemId={item.id} onDone={() => setPanel('none')} />
      ) : null}
    </article>
  );
}

// ─── Les brouillons ────────────────────────────────────────────────────

const DRAFT_STEP = 25;

function DraftList({
  drafts,
  lookalikes,
  byId,
  nowIso,
}: {
  drafts: HubItem[];
  lookalikes: Record<string, LookalikeRef[]>;
  byId: ReadonlyMap<string, HubItem>;
  nowIso: string;
}) {
  const { pending, run } = useRunner();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [imageFor, setImageFor] = useState<string | null>(null);
  const { visible, rest, more } = useReveal(drafts, DRAFT_STEP);
  const chosen = drafts.filter((d) => selected.has(d.id)).map((d) => d.id);
  const clean = drafts
    .filter((d) => !resolve(lookalikes[d.id], byId).some((l) => l.likely))
    .map((d) => d.id);

  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const validate = (ids: string[]) =>
    run(
      async () => {
        const res = await validateDraftsAction({ itemIds: ids });
        return res.ok ? { ok: true as const } : res;
      },
      `${ids.length} brouillon${ids.length > 1 ? 's' : ''} validé${ids.length > 1 ? 's' : ''}.`,
      () => setSelected(new Set()),
    );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="Brouillons de l’équipe"
          count={drafts.length}
          hint="Saisis au back-office ou venus des listes de départ, invisibles dans l’app tant qu’ils ne sont pas validés."
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelected(new Set(chosen.length === clean.length ? [] : clean))}
            className="admin-btn admin-btn-sm"
            title="Coche les brouillons sans doublon probable"
          >
            {chosen.length === clean.length && clean.length > 0
              ? 'Tout décocher'
              : `Cocher les ${clean.length} sans doublon`}
          </button>
          <button
            type="button"
            onClick={() => validate(chosen)}
            disabled={pending || chosen.length === 0}
            className="admin-btn admin-btn-sm admin-btn-accent"
          >
            Valider la sélection ({chosen.length})
          </button>
        </div>
      </div>
      <div className="admin-card divide-y divide-admin-border overflow-hidden">
        {visible.map((d) => {
          const likely = resolve(lookalikes[d.id], byId).find((l) => l.likely);
          return (
            <div key={d.id} className="flex flex-col gap-2 px-4 py-2.5">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-bento-ink"
                  checked={selected.has(d.id)}
                  onChange={() => toggle(d.id)}
                  aria-label={`Sélectionner ${d.title}`}
                />
                <ItemThumb item={d} size="xs" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14px]">
                    <ItemLink item={d} />
                    {metaLine(d) ? (
                      <span className="text-admin-muted"> · {metaLine(d)}</span>
                    ) : null}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-[11px] text-admin-muted">
                    <TypeTag label={d.typeLabel} />
                    <SourceTag source={d.source} />
                    <span>ajouté {relativeTime(d.createdAt, nowIso)}</span>
                    {likely ? (
                      <span className="font-semibold text-admin-purple">
                        doublon probable de « {likely.item.title} »
                      </span>
                    ) : null}
                  </span>
                </div>
                {likely ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      run(
                        () => mergeItems({ canonicalId: likely.item.id, loserIds: [d.id] }),
                        `« ${d.title} » fusionné dans « ${likely.item.title} ».`,
                      )
                    }
                    className="admin-btn admin-btn-sm"
                  >
                    Fusionner
                  </button>
                ) : null}
                {!d.imageUrl ? (
                  <button
                    type="button"
                    onClick={() => setImageFor((cur) => (cur === d.id ? null : d.id))}
                    className="admin-btn admin-btn-sm admin-btn-ghost"
                  >
                    Image
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => validate([d.id])}
                  className="admin-btn admin-btn-sm"
                >
                  Valider
                </button>
              </div>
              {imageFor === d.id ? (
                <ImageSearchPanel itemId={d.id} onDone={() => setImageFor(null)} />
              ) : null}
            </div>
          );
        })}
      </div>
      <ShowMore rest={rest} step={DRAFT_STEP} onClick={more} />
    </section>
  );
}
