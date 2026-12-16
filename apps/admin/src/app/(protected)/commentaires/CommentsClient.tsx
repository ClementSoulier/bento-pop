'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { SearchIcon } from '@/components/icons';
import { publicBentoUrl } from '@/lib/bento-url';
import { clsx } from '@/lib/clsx';
import {
  commentsHref,
  MAX_COMMENTS,
  MAX_SEARCH,
  PAGE_SIZE,
  type CommentFilter,
  type CommentQuery,
} from '@/lib/moderation/comment-list';
import type { CommentRow } from '@/lib/moderation/comments';
import { REASON_LABELS } from '@/lib/moderation/digest';
import { hideComment, restoreComment } from '../reports/actions';

type Props = {
  rows: CommentRow[];
  hasMore: boolean;
  query: CommentQuery;
  reportedCount: number;
};

/** Les motifs en un clic : ceux de l'app, « Autre » laissant place au texte libre. */
const REASONS = [
  ...Object.entries(REASON_LABELS)
    .filter(([code]) => code !== 'other')
    .map(([, label]) => label),
  'Contraire aux règles',
];

const EMPTY: Record<CommentFilter, string> = {
  tous: "Aucun commentaire pour l'instant.",
  signales: 'Aucun commentaire signalé en attente. 🎉',
  masques: 'Aucun commentaire masqué.',
};

const DATE_TIME = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  // Le serveur est en UTC : sans fuseau, les deux rendus divergeraient.
  timeZone: 'Europe/Paris',
});

export function CommentsClient({ rows, hasMore, query, reportedCount }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState(query.search);
  const [error, setError] = useState<string | null>(null);
  /** Un seul choix de motif ouvert à la fois. */
  const [openId, setOpenId] = useState<string | null>(null);

  const filters: { id: CommentFilter; label: string }[] = [
    { id: 'tous', label: 'Tous' },
    { id: 'signales', label: `Signalés (${reportedCount})` },
    { id: 'masques', label: 'Masqués' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-2" aria-label="Filtrer les commentaires">
          {filters.map((f) => {
            const active = f.id === query.filter;
            return (
              <Link
                key={f.id}
                href={commentsHref({ filter: f.id, search: query.search })}
                aria-current={active ? 'page' : undefined}
                className={clsx(
                  'rounded-full border-2 border-bento-ink px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em]',
                  active ? 'bg-bento-ink text-bento-cream' : 'bg-admin-bg hover:bg-bento-cream',
                )}
              >
                {f.label}
              </Link>
            );
          })}
        </nav>
        <form
          role="search"
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(commentsHref({ filter: query.filter, search: search.trim() }));
          }}
        >
          <div className="relative w-[280px]">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-admin-muted" />
            <input
              type="search"
              value={search}
              maxLength={MAX_SEARCH}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Un mot, ou le pseudo de l'auteur"
              aria-label="Chercher un mot ou le pseudo de l'auteur"
              className="w-full rounded-admin-input border border-admin-border bg-admin-surface py-2 pl-9 pr-3 text-[13px] outline-none focus:border-admin-ink"
            />
          </div>
          <button type="submit" className="admin-btn admin-btn-sm">
            Chercher
          </button>
          {query.search ? (
            <Link
              href={commentsHref({ filter: query.filter })}
              className="admin-btn admin-btn-ghost admin-btn-sm"
            >
              Effacer
            </Link>
          ) : null}
        </form>
      </div>

      {error ? (
        <div
          role="alert"
          className="admin-card border-bento-red bg-bento-red/10 px-4 py-3 text-[13px] text-bento-red"
        >
          {error}
        </div>
      ) : null}

      <section className="admin-card overflow-hidden">
        {rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-admin-muted">
            {query.search ? `Aucun résultat pour « ${query.search} ».` : EMPTY[query.filter]}
          </p>
        ) : (
          <ul className="divide-y divide-admin-border">
            {rows.map((c) => (
              <CommentLine
                key={c.id}
                comment={c}
                choosing={openId === c.id}
                setChoosing={(open) => setOpenId(open ? c.id : null)}
                setError={setError}
              />
            ))}
          </ul>
        )}
      </section>

      {hasMore ? (
        query.limit < MAX_COMMENTS ? (
          <Link
            href={commentsHref({ ...query, limit: query.limit + PAGE_SIZE })}
            scroll={false}
            className="admin-btn self-center"
          >
            Afficher les {PAGE_SIZE} suivants
          </Link>
        ) : (
          <p className="text-center text-[12px] text-admin-muted">
            Les {MAX_COMMENTS} plus récents sont affichés. Pour remonter plus loin, utilise la
            recherche.
          </p>
        )
      ) : null}
    </div>
  );
}

function CommentLine({
  comment,
  choosing,
  setChoosing,
  setError,
}: {
  comment: CommentRow;
  choosing: boolean;
  setChoosing: (open: boolean) => void;
  setError: (e: string | null) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [custom, setCustom] = useState('');
  const hidden = comment.status === 'hidden';
  const reported = comment.reportReasons.length > 0;

  const hide = (reason: string) =>
    startTransition(async () => {
      const res = await hideComment({ commentId: comment.id, reason });
      setError(res.ok ? null : res.error);
      if (res.ok) {
        setCustom('');
        setChoosing(false);
      }
    });

  const restore = () =>
    startTransition(async () => {
      const res = await restoreComment({ commentId: comment.id });
      setError(res.ok ? null : res.error);
    });

  return (
    <li className={clsx('px-4 py-3.5', reported && 'bg-admin-red-soft/40')}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
            <Link
              href={`/utilisateurs/${comment.authorId}`}
              className="text-[13px] font-semibold underline-offset-2 hover:underline"
            >
              @{comment.authorPseudo}
            </Link>
            <time dateTime={comment.createdAt} className="font-mono text-[11px] text-admin-muted">
              {DATE_TIME.format(new Date(comment.createdAt))}
            </time>
            {comment.reply ? (
              <span className="text-admin-muted">
                {comment.reply.to
                  ? `en réponse à @${comment.reply.to}`
                  : 'en réponse à un commentaire supprimé'}
              </span>
            ) : null}
            {comment.bento ? (
              <a
                href={publicBentoUrl(
                  comment.bento.ownerPseudo,
                  comment.bento.slug,
                  comment.bento.isPrimary,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="text-admin-muted underline underline-offset-2 hover:text-admin-ink"
              >
                sous le bento de @{comment.bento.ownerPseudo} ↗
              </a>
            ) : null}
            {reported ? (
              <Link href="/reports" className="admin-badge admin-badge-live hover:underline">
                Signalé · {comment.reportReasons.join(', ')}
              </Link>
            ) : null}
            {hidden ? <span className="admin-badge admin-badge-muted">Masqué</span> : null}
          </div>
          <p className={clsx('mt-1 break-words text-[14px]', hidden && 'text-admin-muted line-through')}>
            {comment.body}
          </p>
          {hidden ? (
            <p className="mt-1 text-[12px] text-admin-muted">
              Motif montré à l&apos;auteur : {comment.hiddenReason ?? 'aucun'}
              {comment.hiddenBy ? ` · par ${comment.hiddenBy}` : ''}
            </p>
          ) : null}
        </div>
        {hidden ? (
          <button
            type="button"
            onClick={restore}
            disabled={pending}
            aria-label={`Rétablir le commentaire de @${comment.authorPseudo}`}
            className="admin-btn admin-btn-sm shrink-0"
          >
            {pending ? '…' : 'Rétablir'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setChoosing(!choosing)}
            disabled={pending}
            aria-expanded={choosing}
            aria-label={
              choosing ? 'Annuler le masquage' : `Masquer le commentaire de @${comment.authorPseudo}`
            }
            className={clsx('admin-btn admin-btn-sm shrink-0', !choosing && 'admin-btn-accent')}
          >
            {choosing ? 'Annuler' : 'Masquer'}
          </button>
        )}
      </div>

      {choosing && !hidden ? (
        <form
          className="mt-3 rounded-admin-card border border-admin-border bg-admin-surface-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (custom.trim()) hide(custom.trim());
          }}
        >
          <p className="text-[12px] text-admin-muted">
            Choisis un motif : le commentaire est masqué aussitôt, et seul son auteur voit le motif.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => hide(reason)}
                disabled={pending}
                className="admin-btn admin-btn-sm"
              >
                {reason}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={120}
              placeholder="Ou un autre motif…"
              aria-label="Autre motif"
              className="min-w-0 flex-1 rounded-admin-input border border-admin-border bg-admin-surface px-3 py-1.5 text-[13px] outline-none focus:border-admin-ink"
            />
            <button
              type="submit"
              disabled={pending || !custom.trim()}
              className="admin-btn admin-btn-sm admin-btn-accent"
            >
              Masquer
            </button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
