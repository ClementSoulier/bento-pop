import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { VignetteFrame } from '@/components/vignette/VignetteFrame';
import { requireAdmin } from '@/lib/auth';
import {
  CODE_STATE_BADGES,
  CODE_STATE_LABELS,
  CodesNotMigrated,
  episodeName,
  loadCodeAttempts,
  loadCodesEnabled,
  loadEpisodeCodes,
  shortMoment,
} from '@/lib/codes';
import { CollectionNotMigrated, loadCollectionEnabled, plural } from '@/lib/collection';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../CollectionTabs';
import { NotConfigured } from '../Notices';
import { CodesSwitch } from './CodesSwitch';

export const dynamic = 'force-dynamic';

const n = (value: number) => value.toLocaleString('fr-FR');

/**
 * Les codes à vignette de l'app mobile, chantier 45 (§7.1 de
 * `docs/UX-45-CODES.md`) : l'interrupteur, les essais ratés, et les codes
 * d'épisode avec leur fenêtre, leur état et leurs usages.
 */
export default async function CodesPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · collection" title="Codes">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  const now = new Date();
  let data;
  try {
    const [collectionOn, codesOn, codes, attempts] = await Promise.all([
      loadCollectionEnabled(mobile),
      loadCodesEnabled(mobile),
      loadEpisodeCodes(mobile, now),
      loadCodeAttempts(mobile),
    ]);
    data = { collectionOn, codesOn, codes, attempts };
  } catch (error) {
    if (!(error instanceof CodesNotMigrated) && !(error instanceof CollectionNotMigrated)) {
      throw error;
    }
    return (
      <PageShell crumbs="Mobile · collection" title="Codes">
        <CollectionTabs />
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          La base de l’app ne connaît pas encore les codes : la migration{' '}
          <code className="font-mono">20261211100000_codes.sql</code> n’est pas jouée. Le reste du
          back-office n’en dépend pas.
        </div>
      </PageShell>
    );
  }

  const { collectionOn, codesOn, codes, attempts } = data;
  const open = codes.filter((c) => c.state === 'open').length;
  // Le fil dit ce que vit l'app : des codes allumés ne marchent qu'avec la
  // collection allumée.
  const crumbState = !codesOn
    ? 'éteints'
    : collectionOn
      ? 'allumés'
      : 'sans effet, collection éteinte';
  const unreleased = codes.filter(
    (c) => (c.state === 'open' || c.state === 'upcoming') && c.vignette && !c.vignette.released,
  );

  return (
    <PageShell
      crumbs={`Mobile · codes ${crumbState} · ${plural(open, 'code ouvert', 'codes ouverts')}`}
      title="Codes"
      actions={
        <Link href="/collection/codes/nouveau" className="admin-btn admin-btn-primary admin-btn-sm">
          Nouveau code d’épisode
        </Link>
      }
    >
      <CollectionTabs />
      <div className="flex flex-col gap-6">
        <CodesSwitch enabled={codesOn} collectionOn={collectionOn} />

        {unreleased.length > 0 ? (
          <div
            role="alert"
            className="admin-card border-bento-orange bg-admin-yellow-soft px-4 py-3 text-[13px]"
          >
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {unreleased.map((c) => (
                <li key={c.id}>
                  {c.word} : la série « {c.vignette?.seriesName} » n’est pas sortie (
                  {c.vignette?.statusLabel.toLowerCase()}). Le code ne donnera rien tant qu’elle ne
                  l’est pas : il répond comme un mot inconnu.
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Les codes d’épisode
          </header>
          <p className="border-b border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
            Un mot dit à l’antenne, le même pour tout le monde : il donne sa vignette une fois par
            compte, pendant sa fenêtre. Un compte pas encore gardé la met de côté ; elle arrive
            quand il garde son compte, même après la fin. Les cartes à usage unique d’un salon se
            tirent depuis{' '}
            <Link href="/collection/evenements" className="underline">
              Événements
            </Link>
            .
          </p>
          {codes.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-admin-muted">
              Aucun code pour l’instant.{' '}
              <Link href="/collection/codes/nouveau" className="underline">
                Créer le premier
              </Link>
              .
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                    <th className="px-4 py-2 font-medium">Mot</th>
                    <th className="px-2 py-2 font-medium">Épisode</th>
                    <th className="px-2 py-2 font-medium">Vignette</th>
                    <th className="px-2 py-2 font-medium">Fenêtre</th>
                    <th className="px-2 py-2 font-medium">État</th>
                    <th className="px-2 py-2 text-right font-medium">Comptes</th>
                    <th className="px-4 py-2 text-right font-medium">Mis de côté</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {codes.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/collection/codes/${c.id}`}
                          className="font-mono text-[13px] font-semibold tracking-[0.08em] hover:underline"
                        >
                          {c.word}
                        </Link>
                      </td>
                      <td className="px-2 py-2.5">
                        {c.episodeNumber !== null ? (
                          <span className="font-semibold">
                            {episodeName(c.episodeSeason, c.episodeNumber)}
                          </span>
                        ) : null}
                        <span className="block max-w-[220px] truncate text-admin-ink-2">
                          {c.episodeTitle}
                        </span>
                      </td>
                      <td className="px-2 py-2.5">
                        {c.vignette ? (
                          <span className="flex items-center gap-2">
                            <VignetteFrame
                              vignette={c.vignette.core}
                              width={40}
                              size="s"
                              still
                              label=""
                            />
                            <span className="flex flex-col">
                              <span>
                                {c.vignette.number}. {c.vignette.name}
                              </span>
                              <span className="text-admin-muted">{c.vignette.seriesName}</span>
                            </span>
                          </span>
                        ) : (
                          <span className="text-admin-muted">introuvable</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 tabular-nums">
                        {shortMoment(c.opensAt)}
                        <br />
                        <span className="text-admin-muted">au {shortMoment(c.endsAt)}</span>
                      </td>
                      <td className="px-2 py-2.5">
                        <span className={CODE_STATE_BADGES[c.state]}>
                          {CODE_STATE_LABELS[c.state]}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{n(c.used)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{n(c.waiting)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Les essais ratés
          </header>
          <div className="flex flex-wrap gap-8 px-4 py-3 text-[13px]">
            <span>
              <strong className="tabular-nums">{n(attempts.failedLastDay)}</strong> ces 24 dernières
              heures
            </span>
            <span>
              <strong className="tabular-nums">{n(attempts.blockedNow)}</strong>{' '}
              {attempts.blockedNow > 1 ? 'comptes bloqués' : 'compte bloqué'} à cette heure
            </span>
          </div>
          <p className="border-t border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
            Un mot inconnu, pas encore ouvert ou coupé compte comme un raté ; un code fini, déjà
            utilisé ou une carte servie, non. Dix ratés en une heure bloquent la saisie jusqu’à
            l’heure que l’app écrit. Le compte est le même que pour les codes des profils invités.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
