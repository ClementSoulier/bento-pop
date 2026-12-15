import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { clsx } from '@/lib/clsx';
import {
  FrequentationNotMigrated,
  PERIODS,
  buildFirstReturns,
  buildReturnRows,
  buildWeekBlocks,
  buildWeekColumns,
  chartScale,
  firstWeekSentence,
  isStale,
  loadFrequentation,
  parsePeriod,
  periodHref,
  showsOlderDays,
  sweptMoment,
  visitsHint,
  type FrequentationJson,
  type PeriodId,
  type Return,
  type ReturnRow,
} from '@/lib/frequentation';
import { createMobileClient } from '@/lib/supabase/mobile';
import { DaysChart, WeeksChart } from './VisitsChart';

export const dynamic = 'force-dynamic';

const CRUMBS = 'Mobile · équipe et invités non comptés';
const TITLE = 'Fréquentation';

/**
 * Qui revient dans l'app, au bout de combien de jours, et qui l'ouvre sans rien
 * y faire. Chantier 56, §4 de `docs/UX-56-MESURER-LE-RETOUR.md`.
 *
 * Des totaux seulement (D16) : aucun nom, aucun lien vers un compte. Les jours
 * d'affilée d'un membre se lisent sur sa fiche.
 */
export default async function FrequentationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const period = parsePeriod((await searchParams).periode);
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs={CRUMBS} title={TITLE}>
        <p className="admin-card p-6 text-[14px] text-admin-muted">
          Le projet Supabase <strong>mobile</strong> n’est pas configuré.
        </p>
      </PageShell>
    );
  }

  const now = new Date();
  let data: FrequentationJson;
  try {
    data = await loadFrequentation(mobile, period, now);
  } catch (error) {
    if (!(error instanceof FrequentationNotMigrated)) throw error;
    return (
      <PageShell crumbs={CRUMBS} title={TITLE}>
        <p className="admin-card p-6 text-[14px] text-admin-muted">
          Pas encore en service : la base de l’app ne relève pas encore les visites. Les chiffres
          arrivent dès que la migration{' '}
          <code className="font-mono">20261216100000_mesurer_le_retour.sql</code> est jouée, passé
          compris.
        </p>
      </PageShell>
    );
  }

  return (
    <PageShell crumbs={CRUMBS} title={TITLE} actions={<Periods current={period} />}>
      <div className="flex flex-col gap-[18px]">
        {isStale(data.swept_at, now) ? (
          <p
            role="alert"
            className="admin-card border-admin-border-strong bg-admin-yellow-soft px-4 py-3 text-[13px]"
          >
            {data.swept_at
              ? `Le relevé ne tourne plus depuis le ${sweptMoment(data.swept_at)} : les visites faites ensuite manquent.`
              : 'Le relevé n’est encore jamais passé : les visites manquent.'}
          </p>
        ) : null}
        <Visits data={data} period={period} />
        <Returns rows={buildReturnRows(data, period === 'tout')} />
        <FirstReturns firsts={data.firsts} />
        <footer className="flex flex-col gap-1 text-[12px] text-admin-muted">
          <p>
            « Trop tôt » : personne de ce groupe n’est inscrit depuis assez longtemps. Un groupe
            récent ne compte que ceux dont le délai est passé.
          </p>
          {showsOlderDays(data) ? (
            <p>
              Carrés gris d’avant la mise en service : un maximum. Remplacer un titre déjà choisi ne
              laissait alors aucune trace.
            </p>
          ) : null}
          {data.swept_at ? <p>Dernier relevé : le {sweptMoment(data.swept_at)}.</p> : null}
        </footer>
      </div>
    </PageShell>
  );
}

function Periods({ current }: { current: PeriodId }) {
  return (
    <nav
      aria-label="Période"
      // Au téléphone, toute une ligne : à côté du titre, il le couperait.
      className="flex overflow-hidden rounded-lg border border-admin-border-strong text-[12px] font-semibold max-sm:w-screen max-sm:max-w-full"
    >
      {PERIODS.map((p) => (
        <Link
          key={p.id}
          href={periodHref(p.id)}
          aria-current={p.id === current ? 'page' : undefined}
          className={clsx(
            'px-3 py-[7px] text-center -outline-offset-2 max-lg:py-[9px] max-sm:flex-1',
            p.id === current
              ? 'bg-admin-ink text-bento-cream'
              : 'bg-admin-surface hover:bg-admin-surface-2',
          )}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}

/** Le titre d'un bloc et ce qu'il montre, en une ligne. */
function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <header className="flex flex-wrap items-baseline gap-x-3.5 gap-y-0.5">
      <h2 className="text-[16px] font-semibold">{title}</h2>
      <p className="text-[12.5px] text-admin-muted">{hint}</p>
    </header>
  );
}

function Visits({ data, period }: { data: FrequentationJson; period: PeriodId }) {
  const daily = period === '5-semaines';
  const weeks = daily ? buildWeekBlocks(data) : [];
  const columns = daily ? weeks.flatMap((w) => w.days) : buildWeekColumns(data);
  const { squares } = chartScale(columns);
  return (
    <section className="admin-card p-4 lg:p-5">
      <Heading
        title={daily ? 'Les visites, jour par jour' : 'Les visites, semaine par semaine'}
        hint={visitsHint(daily, squares)}
      />
      <ul className="mb-5 mt-2 flex flex-wrap gap-x-[18px] gap-y-1 text-[12.5px] text-admin-ink-2">
        <Key color="bg-admin-data">
          {daily ? 'a fait quelque chose' : 'a fait quelque chose, au moins une fois'}
        </Key>
        <Key color="bg-admin-muted-2">a seulement ouvert l’app</Key>
      </ul>
      {daily ? <DaysChart weeks={weeks} /> : <WeeksChart columns={columns} />}
    </section>
  );
}

function Key({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-[7px]">
      <span aria-hidden className={clsx('h-3 w-3 rounded-[3px]', color)} />
      {children}
    </li>
  );
}

const DELAYS = [
  { key: 'nextDay', title: 'Le lendemain', range: null },
  { key: 'nextWeek', title: 'La semaine d’après', range: '(7 à 13 jours)' },
  { key: 'secondMonth', title: 'Le deuxième mois', range: '(30 à 59 jours)' },
] as const;

const TH =
  'px-3 py-2 text-left align-bottom font-mono text-[10px] font-normal uppercase tracking-[0.1em]';

function Returns({ rows }: { rows: ReturnRow[] }) {
  return (
    <section className="admin-card p-4 lg:px-2 lg:pb-1.5">
      <div className="pb-2.5 lg:px-3">
        <Heading
          title="Est-ce qu’ils reviennent ?"
          hint="les inscrits de chaque mois, et combien sont revenus"
        />
      </div>
      {rows.length === 0 ? (
        <p className="py-4 text-[13px] text-admin-muted lg:px-3">Aucun inscrit pour l’instant.</p>
      ) : (
        <>
          <table className="hidden w-full border-collapse text-[13px] lg:table">
            <thead>
              <tr className="border-b border-admin-border text-admin-muted">
                <th scope="col" className={TH}>
                  Inscrits en
                </th>
                <th scope="col" className={TH}>
                  Nombre
                </th>
                {DELAYS.map((d) => (
                  <th key={d.key} scope="col" className={TH}>
                    {d.title}
                    {d.range ? <span className="block">{d.range}</span> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="px-3 py-2.5 text-left font-normal">
                    <MonthName row={row} />
                  </th>
                  <td className="px-3 py-2.5 tabular-nums">{row.arrived}</td>
                  {DELAYS.map((d) => (
                    <td key={d.key} className="px-3 py-2.5">
                      <ReturnText value={row[d.key]} />
                      {row[d.key] ? (
                        <Meter value={row[d.key]!.back} of={row[d.key]!.of} className="mt-1.5" />
                      ) : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {/* Au téléphone, une fiche par mois : le tableau défilerait de côté. */}
          <ul className="divide-y divide-admin-border border-t border-admin-border lg:hidden">
            {rows.map((row) => (
              <li key={row.key} className="py-3">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">
                    <MonthName row={row} />
                  </span>
                  <span className="text-[12.5px] text-admin-muted">
                    {row.arrived} {row.arrived > 1 ? 'inscrits' : 'inscrit'}
                  </span>
                </p>
                <dl>
                  {DELAYS.map((d) => (
                    <div key={d.key} className="mt-1.5 flex justify-between gap-3 text-[13px]">
                      <dt>{d.title}</dt>
                      <dd>
                        <ReturnText value={row[d.key]} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function MonthName({ row }: { row: ReturnRow }) {
  return (
    <>
      {row.label}
      {row.current ? (
        <em className="text-[12.5px] font-normal text-admin-muted"> en cours</em>
      ) : null}
    </>
  );
}

/** Toujours « 6 sur 12 », jamais un pourcentage seul (D13). */
function ReturnText({ value }: { value: Return }) {
  if (!value) return <em className="text-[12.5px] text-admin-muted">trop tôt</em>;
  return (
    <span className="tabular-nums">
      <strong className="font-semibold">{value.back}</strong> sur {value.of}
    </span>
  );
}

function Meter({
  value,
  of,
  muted = false,
  className,
}: {
  value: number;
  of: number;
  muted?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={clsx(
        'block h-2 w-full max-w-[110px] overflow-hidden rounded-full',
        muted ? 'bg-admin-bg' : 'bg-admin-data-soft',
        className,
      )}
    >
      <span
        className={clsx(
          'block h-full rounded-full',
          muted ? 'bg-admin-muted-2' : 'bg-admin-data',
          // Un sur cent reste une pastille entière, pas un éclat.
          value > 0 && 'min-w-2',
        )}
        style={{ width: `${of > 0 ? (value / of) * 100 : 0}%` }}
      />
    </span>
  );
}

function FirstReturns({ firsts }: { firsts: FrequentationJson['firsts'] }) {
  const sentence = firstWeekSentence(firsts);
  return (
    <section className="admin-card p-4 lg:p-5">
      <Heading
        title="Au bout de combien de jours reviennent-ils ?"
        hint="le premier retour de chaque membre, depuis l’ouverture de l’app"
      />
      {sentence ? <p className="mt-2 text-[14px]">{sentence}</p> : null}
      <dl className="mt-3 divide-y divide-admin-border border-t border-admin-border text-[13px]">
        {buildFirstReturns(firsts).map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2.5 lg:grid-cols-[230px_44px_1fr]"
          >
            <dt>
              {row.label}
              {row.note ? (
                <span className="block text-[12px] text-admin-muted">{row.note}</span>
              ) : null}
            </dt>
            <dd className="text-right font-semibold tabular-nums">{row.members}</dd>
            <dd aria-hidden className="col-span-2 lg:col-span-1">
              <Meter
                value={row.members}
                of={firsts.members}
                muted={!row.back}
                className="max-w-[420px]"
              />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
