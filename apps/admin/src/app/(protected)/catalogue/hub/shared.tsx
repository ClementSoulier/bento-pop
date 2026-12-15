'use client';

/**
 * Briques communes du centre de tri du catalogue : vignettes, étiquettes,
 * retours d'action et panneau d'images Commons.
 */
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useState, useTransition } from 'react';
import type { AboutState } from '@/lib/item-about';
import type { InsightItem, ItemSource } from '@/lib/catalogue-insights';
import type { ItemStatus } from '@/lib/catalogue-types';
import { acceptImageSuggestion, suggestImageForItem, type WikiImageCandidate } from '../actions';

/** Un item tel que le centre de tri l'affiche. */
export type HubItem = InsightItem & {
  typeKey: string | null;
  typeLabel: string;
  submittedAt: string | null;
  /** `null` sans auteur ; `pseudo` à `null` pour un compte sans profil. */
  author: { pseudo: string | null } | null;
  /** Suggestions d'image du script encore à trancher. */
  suggestionCount: number;
  /** Où en est sa présentation (chantier 53). */
  aboutState: AboutState;
};

/** Un type proposé aux filtres et à la création, actif ou non. */
export type TypeOption = { id: number; key: string; label: string; active: boolean };

/** Un item validé qui ressemble à un autre, et pourquoi il peut s'en distinguer. */
export type LookalikeRef = { id: string; score: number; warning: string | null; likely: boolean };

export function typeOptionLabel(t: TypeOption): string {
  return t.active ? t.label : `${t.label} (inactif)`;
}

// ─── Retours d'action ──────────────────────────────────────────────────

type Notice = { id: number; text: string; tone: 'ok' | 'error' };
type Feedback = { report: (text: string, tone?: Notice['tone']) => void };

const FeedbackContext = createContext<Feedback>({ report: () => {} });

export function useFeedback(): Feedback {
  return useContext(FeedbackContext);
}

/** Petits messages en bas d'écran : un succès s'efface, une erreur reste. */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const report = useCallback((text: string, tone: Notice['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setNotices((cur) => [...cur.slice(-3), { id, text, tone }]);
    if (tone === 'ok') setTimeout(() => setNotices((cur) => cur.filter((n) => n.id !== id)), 3500);
  }, []);
  return (
    <FeedbackContext.Provider value={{ report }}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 right-5 z-40 flex w-[360px] flex-col gap-2">
        {notices.map((n) => (
          <div
            key={n.id}
            role={n.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-lg border-2 border-bento-ink px-4 py-3 text-[13px] shadow-[0_3px_0_#0a0a0a] ${
              n.tone === 'error' ? 'bg-admin-red-soft text-bento-red' : 'bg-white text-admin-ink'
            }`}
          >
            <span className="flex-1">{n.text}</span>
            <button
              type="button"
              onClick={() => setNotices((cur) => cur.filter((x) => x.id !== n.id))}
              className="text-admin-muted hover:text-admin-ink"
              aria-label="Fermer le message"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

/** Lance une action serveur et rapporte son issue. */
export function useRunner() {
  const { report } = useFeedback();
  const [pending, startTransition] = useTransition();
  const run = useCallback(
    (
      action: () => Promise<{ ok: true } | { ok: false; error: string }>,
      success?: string,
      after?: () => void,
    ) => {
      startTransition(async () => {
        const res = await action();
        if (!res.ok) {
          report(res.error, 'error');
          return;
        }
        if (success) report(success);
        after?.();
      });
    },
    [report],
  );
  return { pending, run };
}

// ─── Étiquettes ────────────────────────────────────────────────────────

const STATUS_META: Record<ItemStatus, { label: string; cls: string }> = {
  validated: { label: 'Validé', cls: 'admin-badge-success' },
  pending: { label: 'En attente', cls: 'admin-badge-live' },
  draft: { label: 'Brouillon', cls: 'admin-badge-warn' },
  rejected: { label: 'Refusé', cls: 'admin-badge-muted' },
  merged: { label: 'Fusionné', cls: 'admin-badge-info' },
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  const meta = STATUS_META[status];
  return <span className={`admin-badge ${meta.cls}`}>{meta.label}</span>;
}

export function statusLabel(status: ItemStatus): string {
  return STATUS_META[status].label;
}

export const SOURCE_LABELS: Record<ItemSource, string> = {
  utilisateur: 'Joueur',
  equipe: 'Équipe',
  liste: 'Liste de départ',
  import: 'Import',
};

export function SourceTag({ source }: { source: ItemSource }) {
  const cls =
    source === 'utilisateur'
      ? 'border-bento-red/40 text-bento-red'
      : source === 'liste'
        ? 'border-admin-purple/40 text-admin-purple'
        : 'border-admin-border-strong text-admin-muted';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-px text-[11px] font-medium ${cls}`}
    >
      {SOURCE_LABELS[source]}
    </span>
  );
}

export function TypeTag({ label }: { label: string }) {
  return (
    <span className="inline-flex w-fit items-center rounded-md bg-admin-bg px-1.5 py-px text-[11px] font-semibold text-admin-ink-2">
      {label}
    </span>
  );
}

export function BentoCount({ count }: { count: number }) {
  if (count === 0) return <span className="text-[12px] text-admin-muted-2">dans aucun bento</span>;
  return (
    <span className="text-[12px] font-semibold text-admin-ink">
      dans {count} bento{count > 1 ? 's' : ''}
    </span>
  );
}

// ─── Vignettes ─────────────────────────────────────────────────────────

const THUMB_SIZES = {
  xs: 'h-9 w-7 rounded',
  sm: 'h-12 w-9 rounded-md',
  md: 'h-[72px] w-[54px] rounded-md',
  lg: 'h-[128px] w-[96px] rounded-lg',
} as const;

/** La vignette d'un item, ou un cadre en pointillés qui dit qu'elle manque. */
export function ItemThumb({
  item,
  size = 'sm',
}: {
  item: Pick<HubItem, 'imageUrl' | 'title'>;
  size?: keyof typeof THUMB_SIZES;
}) {
  if (item.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- vignettes d'hôtes variés (bucket, TMDb, Deezer, vitrines), sans optimisation utile au back-office
      <img
        src={item.imageUrl}
        alt=""
        loading="lazy"
        className={`${THUMB_SIZES[size]} shrink-0 border border-admin-border bg-admin-bg object-cover`}
      />
    );
  }
  return (
    <span
      className={`${THUMB_SIZES[size]} flex shrink-0 items-center justify-center border border-dashed border-admin-border-strong bg-admin-surface-2 text-admin-muted-2`}
      title="Pas d’image"
    >
      <svg
        width="40%"
        height="40%"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="M21 15l-5-5L5 21" />
      </svg>
    </span>
  );
}

// ─── Temps ─────────────────────────────────────────────────────────────

const RTF = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });

/** « il y a 3 h », « hier », « il y a 4 jours », puis la date. */
export function relativeTime(iso: string | null, nowIso: string): string {
  if (!iso) return 'date inconnue';
  const diff = (new Date(iso).getTime() - new Date(nowIso).getTime()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "à l'instant";
  if (abs < 3600) return RTF.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return RTF.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 14) return RTF.format(Math.round(diff / 86400), 'day');
  return `le ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    timeZone: 'Europe/Paris',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// ─── Petits contrôles ──────────────────────────────────────────────────

export function FilterChip({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition ${
        active
          ? 'border-bento-ink bg-bento-ink text-bento-cream'
          : 'border-admin-border bg-white text-admin-ink-2 hover:border-bento-ink'
      }`}
    >
      {children}
      {count !== undefined ? (
        <span className={active ? 'text-bento-cream/70' : 'text-admin-muted'}>{count}</span>
      ) : null}
    </button>
  );
}

/** Affiche `step` éléments de plus à chaque clic. */
export function useReveal<T>(list: readonly T[], step: number) {
  const [shown, setShown] = useState(step);
  return {
    visible: list.slice(0, shown),
    rest: Math.max(0, list.length - shown),
    more: () => setShown((s) => s + step),
  };
}

export function ShowMore({
  rest,
  step,
  onClick,
}: {
  rest: number;
  step: number;
  onClick: () => void;
}) {
  if (rest === 0) return null;
  return (
    <button type="button" onClick={onClick} className="admin-btn admin-btn-sm self-center">
      Afficher {Math.min(rest, step)} de plus ({rest} restant{rest > 1 ? 's' : ''})
    </button>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="admin-card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="text-[28px]" aria-hidden>
        🍙
      </span>
      <p className="text-[15px] font-semibold">{title}</p>
      {children ? (
        <div className="max-w-[480px] text-[13px] text-admin-muted">{children}</div>
      ) : null}
    </div>
  );
}

export function ItemLink({
  item,
  className,
}: {
  item: Pick<HubItem, 'id' | 'title'>;
  className?: string;
}) {
  return (
    <Link
      href={`/catalogue/${item.id}`}
      className={`font-semibold underline-offset-2 hover:underline ${className ?? ''}`}
      title={item.title}
    >
      {item.title}
    </Link>
  );
}

/** Sous-titre et année sur une ligne, sans répéter une année déjà en sous-titre. */
export function metaLine(item: Pick<HubItem, 'subtitle' | 'year'>): string {
  const parts: string[] = [];
  if (item.subtitle) parts.push(item.subtitle);
  if (item.year && item.subtitle !== String(item.year)) parts.push(String(item.year));
  return parts.join(' · ');
}

// ─── Images de Wikimedia Commons ───────────────────────────────────────

/**
 * Cherche des images libres pour un item et en pose une d'un clic. Seul
 * Wikimedia Commons est accepté (cf. `isAllowedImageSource`).
 */
export function ImageSearchPanel({
  itemId,
  onDone,
  compact = false,
}: {
  itemId: string;
  onDone?: () => void;
  /** Sur la fiche : pas de renvoi vers le téléversement, déjà à côté. */
  compact?: boolean;
}) {
  const { report } = useFeedback();
  const { pending, run } = useRunner();
  const [candidates, setCandidates] = useState<WikiImageCandidate[] | null>(null);
  const [loading, setLoading] = useState(false);

  const search = useCallback(() => {
    setLoading(true);
    suggestImageForItem({ itemId }).then((res) => {
      setLoading(false);
      if (!res.ok) {
        report(res.error, 'error');
        setCandidates([]);
        return;
      }
      setCandidates(res.candidates);
    });
  }, [itemId, report]);

  useEffect(() => {
    search();
  }, [search]);

  return (
    <div className="rounded-lg border border-admin-border bg-admin-surface-2 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-admin-ink-2">
          Images libres sur Wikimedia Commons
        </span>
        <div className="flex items-center gap-2">
          {compact ? null : (
            <Link
              href={`/catalogue/${itemId}#image`}
              className="text-[12px] text-admin-muted underline-offset-2 hover:underline"
            >
              Téléverser à la main
            </Link>
          )}
          <button
            type="button"
            onClick={search}
            disabled={loading || pending}
            className="admin-btn admin-btn-sm"
          >
            {loading ? 'Recherche…' : 'Relancer'}
          </button>
        </div>
      </div>
      {loading && candidates === null ? (
        <p className="py-4 text-center text-[12px] text-admin-muted">
          Recherche sur Wikipédia, en français puis en anglais…
        </p>
      ) : candidates && candidates.length > 0 ? (
        <ul
          className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-[repeat(auto-fill,minmax(150px,1fr))]'}`}
        >
          {candidates.map((c) => (
            <li
              key={c.sourceUrl}
              className="flex flex-col overflow-hidden rounded-md border border-admin-border bg-white"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- vignette Commons arbitraire */}
              <img
                src={c.thumbnailUrl}
                alt={c.pageTitle}
                className="aspect-[3/4] w-full object-cover"
                loading="lazy"
              />
              <div className="flex flex-1 flex-col gap-1 p-2 text-[11px]">
                <a
                  href={c.wikipediaPageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="line-clamp-1 font-semibold underline"
                >
                  {c.pageTitle} ↗
                </a>
                {c.description ? (
                  <span className="line-clamp-2 text-admin-muted">{c.description}</span>
                ) : null}
                <span className="line-clamp-2 text-admin-muted">
                  {c.attribution ?? 'Attribution absente'}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () =>
                        acceptImageSuggestion({
                          itemId,
                          sourceUrl: c.sourceUrl,
                          attribution: c.attribution,
                          licenseCode: c.licenseCode,
                        }),
                      'Image posée.',
                      onDone,
                    )
                  }
                  className="admin-btn admin-btn-accent admin-btn-sm mt-auto"
                >
                  Utiliser
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-[12px] text-admin-muted">
          Rien de libre trouvé. Corrige le titre sur la fiche puis relance, ou téléverse une image à
          la main.
        </p>
      )}
    </div>
  );
}
