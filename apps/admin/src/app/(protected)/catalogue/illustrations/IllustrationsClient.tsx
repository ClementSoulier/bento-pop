'use client';

import Link from 'next/link';
import { useState } from 'react';
import { acceptStoredSuggestion, dismissItemSuggestions } from '../actions';
import { FeedbackProvider, TypeTag, useRunner } from '../hub/shared';

export type SuggestionCandidate = {
  id: string;
  thumbnailUrl: string;
  attribution: string | null;
  licenseCode: string | null;
  wikipediaPageUrl: string | null;
};

export type SuggestionGroup = {
  itemId: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  typeLabel: string;
  bentoCount: number;
  candidates: SuggestionCandidate[];
};

/**
 * Revue en lot : une ligne par item, ses candidats côte à côte en vignettes,
 * un clic pour trancher. L'item traité disparaît de la liste sans recharger la
 * page, pour enchaîner sans perdre sa position.
 */
export function IllustrationsClient({ groups }: { groups: SuggestionGroup[] }) {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const remaining = groups.filter((g) => !done.has(g.itemId));

  return (
    <FeedbackProvider>
      <div className="flex flex-col gap-3">
        {remaining.length === 0 ? (
          <div className="admin-card p-6 text-[14px] text-admin-muted">
            File vide, tout est tranché.{' '}
            <Link href="/catalogue?vue=images" className="underline">
              Voir les items encore sans image
            </Link>
          </div>
        ) : (
          remaining.map((group) => (
            <ItemRow
              key={group.itemId}
              group={group}
              onDone={() => setDone((s) => new Set(s).add(group.itemId))}
            />
          ))
        )}
      </div>
    </FeedbackProvider>
  );
}

function wikiTitle(url: string | null): string | null {
  if (!url) return null;
  try {
    return decodeURIComponent(url.split('/wiki/')[1] ?? '').replace(/_/g, ' ') || null;
  } catch {
    return null;
  }
}

function ItemRow({ group, onDone }: { group: SuggestionGroup; onDone: () => void }) {
  const { pending, run } = useRunner();
  const meta = [
    group.subtitle,
    group.year && String(group.year) !== group.subtitle ? String(group.year) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="admin-card flex gap-4 p-4">
      <div className="flex w-[220px] shrink-0 flex-col gap-1.5">
        <TypeTag label={group.typeLabel} />
        <Link
          href={`/catalogue/${group.itemId}`}
          className="text-[15px] font-bold leading-snug underline-offset-2 hover:underline"
        >
          {group.title}
        </Link>
        {meta ? <p className="line-clamp-2 text-[12px] text-admin-muted">{meta}</p> : null}
        <p className={`text-[12px] ${group.bentoCount > 0 ? 'font-semibold' : 'text-admin-muted'}`}>
          {group.bentoCount > 0
            ? `dans ${group.bentoCount} bento${group.bentoCount > 1 ? 's' : ''}`
            : 'dans aucun bento'}
        </p>
        <button
          type="button"
          onClick={() =>
            run(
              () => dismissItemSuggestions({ itemId: group.itemId }),
              'Suggestions écartées.',
              onDone,
            )
          }
          disabled={pending}
          className="admin-btn admin-btn-sm admin-btn-ghost mt-auto self-start"
        >
          Aucune ne convient
        </button>
      </div>
      <ul className="flex min-w-0 flex-1 gap-3 overflow-x-auto pb-1">
        {group.candidates.map((c) => (
          <li
            key={c.id}
            className="flex w-[148px] shrink-0 flex-col overflow-hidden rounded-md border border-admin-border bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- vignette Commons arbitraire */}
            <img
              src={c.thumbnailUrl}
              alt={group.title}
              className="aspect-[3/4] w-full bg-admin-bg object-cover"
              loading="lazy"
            />
            <div className="flex flex-1 flex-col gap-1 p-2 text-[11px]">
              {c.wikipediaPageUrl ? (
                <a
                  href={c.wikipediaPageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="line-clamp-1 underline"
                >
                  {wikiTitle(c.wikipediaPageUrl) ?? 'Wikipédia'} ↗
                </a>
              ) : null}
              <span className="line-clamp-2 text-admin-muted">
                {c.attribution ?? 'Attribution absente'}
              </span>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => acceptStoredSuggestion({ suggestionId: c.id }),
                    `Image posée sur « ${group.title} ».`,
                    onDone,
                  )
                }
                disabled={pending}
                className="admin-btn admin-btn-sm admin-btn-accent mt-auto"
              >
                Utiliser
              </button>
            </div>
          </li>
        ))}
      </ul>
    </article>
  );
}
