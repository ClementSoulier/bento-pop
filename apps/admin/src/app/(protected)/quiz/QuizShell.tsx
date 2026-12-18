import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { plural } from '@/lib/collection';
import { toDecide, type QuizFigures } from '@/lib/quiz';
import { QuizTabs, type QuizTab } from './QuizTabs';

/**
 * Le cadre des pages « Quiz », chantiers 57 (§4), 58 et 59 (§6), 60 (§7) : le fil, le
 * titre, et les sept onglets en haut à droite. Sans `'use client'` : les deux files s'en servent
 * aussi, pour que leur compteur baisse au même rythme qu'elles.
 */
export function QuizShell({
  current,
  figures,
  done,
  children,
}: {
  /** Aucun : la fiche d'une question. */
  current?: QuizTab;
  /** Absents, la réserve n'est pas en service et les onglets ne mènent nulle part. */
  figures?: QuizFigures;
  /** Ce qu'une file vient de traiter, que la base ne compte pas encore. */
  done?: { decide?: number; review?: number };
  children: React.ReactNode;
}) {
  const ready = figures?.statuses.ready ?? 0;
  return (
    <PageShell
      crumbs={
        figures ? `Mobile · ${plural(ready, 'question prête', 'questions prêtes')}` : 'Mobile'
      }
      title="Quiz"
      actions={
        figures ? (
          <QuizTabs
            current={current}
            toDecide={Math.max(0, toDecide(figures) - (done?.decide ?? 0))}
            toReview={Math.max(0, figures.to_review - (done?.review ?? 0))}
            total={Object.values(figures.statuses).reduce((sum, n) => sum + n, 0)}
          />
        ) : undefined
      }
    >
      {children}
    </PageShell>
  );
}

/** La page avant sa mise en service : projet non branché, ou migration pas jouée. */
export function QuizUnavailable({ reason }: { reason: 'config' | 'migration' }) {
  return (
    <QuizShell>
      <p className="admin-card p-6 text-[14px] text-admin-muted">
        {reason === 'config' ? (
          <>
            Le projet Supabase <strong>mobile</strong> n’est pas configuré.
          </>
        ) : (
          <>
            Pas encore en service : la base de l’app n’a pas encore sa réserve de questions. La page
            s’ouvre dès que la migration{' '}
            <code className="break-words font-mono">20261217100000_quiz_reserve.sql</code> est
            jouée.
          </>
        )}
      </p>
    </QuizShell>
  );
}

/** La réserve est en service, mais pas encore les quiz : leur migration est la suivante. */
export function QuizzesSoon() {
  return (
    <p className="admin-card p-6 text-[14px] text-admin-muted">
      Pas encore en service : la base de l’app n’a pas encore les quiz. L’onglet s’ouvre dès que la
      migration <code className="break-words font-mono">20261218100000_les_quiz.sql</code> est
      jouée.
    </p>
  );
}

/** Les quiz sont en service, mais pas encore leurs étapes (65). */
export function StepsSoon() {
  return (
    <p className="admin-card p-6 text-[14px] text-admin-muted">
      Pas encore en service : la base de l’app n’a pas encore les étapes. L’onglet s’ouvre dès que
      la migration{' '}
      <code className="break-words font-mono">20261220100000_les_etapes_des_quiz.sql</code> est
      jouée.
    </p>
  );
}

/** Les étapes sont en service, mais pas encore les œuvres (60). */
export function WorksSoon() {
  return (
    <p className="admin-card p-6 text-[14px] text-admin-muted">
      Pas encore en service : la base de l’app n’a pas encore les œuvres. L’onglet s’ouvre dès que
      la migration{' '}
      <code className="break-words font-mono">20261223100000_le_quiz_d_une_oeuvre.sql</code> est
      jouée.
    </p>
  );
}

/** Les œuvres se rangent avant d'être allumées (60, D14). */
export function WorksOff() {
  return (
    <p className="admin-card px-4 py-3 text-[13px] text-admin-ink-2">
      Les quiz des œuvres sont éteints dans l’app : range-les ici, personne ne les voit encore.{' '}
      <Link href="/config/mobile" className="underline underline-offset-2">
        L’interrupteur
      </Link>{' '}
      est dans la configuration de l’app.
    </p>
  );
}

/** Rappelle que rien n'est encore visible dans l'app, et où l'allumer. */
export function QuizzesOff() {
  return (
    <p className="admin-card px-4 py-3 text-[13px] text-admin-ink-2">
      Les quiz sont éteints dans l’app : tout se prépare ici, personne ne joue encore.{' '}
      <Link href="/config/mobile" className="underline underline-offset-2">
        L’interrupteur
      </Link>{' '}
      est dans la configuration de l’app.
    </p>
  );
}
