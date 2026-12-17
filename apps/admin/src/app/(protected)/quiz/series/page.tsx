import Link from 'next/link';
import type { StreakOverview } from '@bento-pop/supabase-mobile/types';
import { requireAdmin } from '@/lib/auth';
import { plural } from '@/lib/collection';
import { formatNumber as n } from '@/lib/format';
import { QuizNotMigrated, loadFigures } from '@/lib/quiz-data';
import { loadStreakOverview, playedText, remindersText } from '@/lib/streaks';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable } from '../QuizShell';
import { ProtectedDays } from './ProtectedDays';

export const dynamic = 'force-dynamic';

/**
 * Les séries de jours de l'app, en totaux, et les journées protégées.
 * Chantier 59, §6 de `docs/UX-59-LA-SERIE.md`.
 */
export default async function StreaksPage() {
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let figures;
  try {
    figures = await loadFigures(mobile);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }

  const overview = await loadStreakOverview(mobile);
  return (
    <QuizShell current="streaks" figures={figures}>
      {overview ? (
        <div className="flex flex-col gap-[18px]">
          {overview.open ? null : <StreaksOff />}
          <Figures overview={overview} />
          <ProtectedDays today={overview.today} spans={overview.protected} />
        </div>
      ) : (
        <p className="admin-card p-6 text-[14px] text-admin-muted">
          Pas encore en service : la base de l’app n’a pas encore les séries. L’onglet s’ouvre dès
          que la migration{' '}
          <code className="break-words font-mono">20261219100000_la_serie.sql</code> est jouée.
        </p>
      )}
    </QuizShell>
  );
}

function StreaksOff() {
  return (
    <p className="admin-card px-4 py-3 text-[13px] text-admin-ink-2">
      La série ne compte pas en ce moment : il lui faut les quiz et son propre interrupteur, tous
      les deux dans{' '}
      <Link href="/config/mobile" className="underline underline-offset-2">
        la configuration de l’app
      </Link>
      . Personne ne perd de jour en attendant.
    </p>
  );
}

function Figures({ overview: o }: { overview: StreakOverview }) {
  const reminders = remindersText(o);
  return (
    <section className="admin-card px-4 py-4">
      <h2 className="text-[16px] font-semibold">Les séries en cours</h2>
      <p className="text-[12.5px] text-admin-muted">
        Un jour de série, c’est un quiz fini ou l’édition de la semaine publiée. Équipe comprise.
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <Figure label="Trois jours ou plus" value={o.three} />
        <Figure label="Sept jours ou plus" value={o.seven} />
        <Figure label="Trente jours ou plus" value={o.thirty} />
        <Figure label="La plus longue" value={o.longest} unit={o.longest > 1 ? 'jours' : 'jour'} />
      </dl>

      <ul className="mt-5 flex flex-col gap-1.5 border-t border-admin-border pt-4 text-[13px]">
        <li>{playedText(o)}</li>
        <li>
          {o.waiting === 0
            ? 'Aucune série n’attend qu’on garde son compte.'
            : `${plural(o.waiting, 'série attend', 'séries attendent')} à trois jours que le compte soit gardé.`}
        </li>
        <li>
          {o.jokers_yesterday === 0
            ? 'Aucun joker n’a servi hier.'
            : `${plural(o.jokers_yesterday, 'joker a servi', 'jokers ont servi')} hier.`}
        </li>
        <li>
          {o.reminders_on === 0
            ? 'Personne n’a encore accepté le rappel du soir.'
            : `${plural(o.reminders_on, 'membre a accepté', 'membres ont accepté')} le rappel du soir.`}{' '}
          {reminders}
        </li>
        {o.best > o.longest ? (
          <li className="text-admin-muted">
            Record de l’app : {plural(o.best, 'jour', 'jours')}, par une série arrêtée depuis.
          </li>
        ) : null}
      </ul>
    </section>
  );
}

function Figure({ label, value, unit }: { label: string; value: number; unit?: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-[12px] text-admin-muted">{label}</dt>
      <dd className="text-[26px] font-semibold leading-tight tabular-nums">
        {n(value)}
        {unit ? <span className="ml-1 text-[14px] font-medium">{unit}</span> : null}
      </dd>
    </div>
  );
}
