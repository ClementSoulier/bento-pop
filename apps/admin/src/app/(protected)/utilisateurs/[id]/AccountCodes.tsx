import Link from 'next/link';
import { type AccountCode, episodeName, longMoment } from '@/lib/codes';
import { RARITY_LABELS, plural } from '@/lib/collection';

/**
 * Les codes d'un compte, chantier 45 (§7.4) : chaque code utilisé ou mis de
 * côté, sa date et sa vignette. Une vignette mise de côté arrive quand le
 * compte est gardé, même après la fin du code (D3).
 */
export function AccountCodes({ codes }: { codes: AccountCode[] }) {
  const waiting = codes.filter((c) => c.deliveredAt === null).length;
  return (
    <section className="admin-card overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-admin-border bg-admin-bg/60 px-4 py-3">
        <h2 className="text-[13px] font-semibold">Ses codes</h2>
        <span className="text-[12px] text-admin-muted">
          {plural(codes.length, 'code', 'codes')} · {plural(waiting, 'mis de côté', 'mis de côté')}
        </span>
      </header>
      {codes.length === 0 ? (
        <p className="px-4 py-6 text-[13px] text-admin-muted">Aucun code pour l’instant.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                <th className="px-4 py-2 font-medium">Code</th>
                <th className="px-2 py-2 font-medium">Vignette</th>
                <th className="px-2 py-2 font-medium">Utilisé</th>
                <th className="px-4 py-2 font-medium">Remise</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {codes.map((c) => (
                <tr key={c.claimId}>
                  <td className="px-4 py-2.5">
                    {c.kind === 'episode' ? (
                      <span className="flex flex-col gap-0.5">
                        <Link
                          href={`/collection/codes/${c.codeId}`}
                          className="font-mono font-semibold tracking-[0.08em] hover:underline"
                        >
                          {c.word}
                        </Link>
                        <span className="text-admin-muted">
                          {episodeName(c.episodeSeason, c.episodeNumber) ??
                            c.episodeTitle ??
                            'Épisode'}
                        </span>
                      </span>
                    ) : (
                      'Carte à usage unique'
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-admin-ink-2">
                    {c.vignette
                      ? `${c.vignette.number}. ${c.vignette.name} (${RARITY_LABELS[c.vignette.rarity].toLowerCase()}, ${c.vignette.seriesName})`
                      : 'introuvable'}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 tabular-nums">
                    {longMoment(c.claimedAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    {c.deliveredAt === null ? (
                      <span className="admin-badge admin-badge-info">
                        mise de côté, en attente d’un compte gardé
                      </span>
                    ) : (
                      <span className="tabular-nums">
                        {longMoment(c.deliveredAt)}
                        {c.revoked ? ', exemplaire retiré' : ''}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
