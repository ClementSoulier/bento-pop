import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { plural } from '@/lib/collection';
import {
  QuizNotMigrated,
  loadFigures,
  loadQuizWorks,
  loadQuizWorksEnabled,
  loadTypeLabels,
} from '@/lib/quiz-data';
import {
  itemFigures,
  itemOf,
  membersText,
  splitAlmost,
  workPlayers,
  workShort,
  workState,
  worksSummary,
  type QuizWorkItemJson,
  type QuizWorkRow,
} from '@/lib/quiz-works';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable, WorksOff, WorksSoon } from '../QuizShell';
import { Cover } from './Cover';

export const dynamic = 'force-dynamic';

/** Les œuvres qui ont leur quiz, et les fiches qui pourraient l'avoir. Chantier 60, §7. */
export default async function WorksPage() {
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

  let data;
  try {
    const [home, enabled, types] = await Promise.all([
      loadQuizWorks(mobile),
      loadQuizWorksEnabled(mobile),
      loadTypeLabels(mobile),
    ]);
    data = { home, enabled, types };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return (
      <QuizShell current="works" figures={figures}>
        <WorksSoon />
      </QuizShell>
    );
  }

  const { works, almost } = data.home;
  const { ready, short } = splitAlmost(almost);

  return (
    <QuizShell current="works" figures={figures}>
      <div className="flex flex-col gap-[18px]">
        {data.enabled ? null : <WorksOff />}
        <section aria-labelledby="oeuvres" className="admin-card overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <h2 id="oeuvres" className="text-[16px] font-semibold">
                Les œuvres
              </h2>
              <p className="max-w-[70ch] text-[12.5px] text-admin-muted">
                {worksSummary(works)} Les étapes se font toutes seules, huit questions à la fois,
                dès qu’il y en a assez.
              </p>
            </div>
            <Link href="/quiz/oeuvres/nouvelle" className="admin-btn max-sm:w-full">
              Ajouter une œuvre
            </Link>
          </header>
          {works.length === 0 ? null : <WorksTable works={works} />}
        </section>

        {almost.length > 0 ? (
          <section aria-labelledby="presque" className="admin-card overflow-hidden">
            <header className="px-4 py-3.5 sm:px-5">
              <h2 id="presque" className="text-[16px] font-semibold">
                Presque prêtes
              </h2>
              <p className="max-w-[70ch] text-[12.5px] text-admin-muted">
                Des fiches qui ont déjà des questions, et qui ne sont dans aucune œuvre. Un livre et
                son film font une seule œuvre : pour ajouter une fiche à une œuvre qui existe, ouvre
                l’œuvre.
              </p>
            </header>
            <Almost
              title="De quoi faire une étape"
              items={ready}
              types={data.types}
              className="border-t border-admin-border"
            />
            <Almost
              title="Il en manque quelques-unes"
              items={short}
              types={data.types}
              className="border-t border-admin-border"
            />
          </section>
        ) : null}
      </div>
    </QuizShell>
  );
}

const TH = 'px-3 py-2.5 text-[12px] font-medium text-admin-muted';
const TD = 'px-3 py-2.5';

function WorksTable({ works }: { works: readonly QuizWorkRow[] }) {
  return (
    <table className="w-full min-w-0 border-collapse border-t border-admin-border text-[14px]">
      <thead>
        <tr className="border-b border-admin-border">
          <th scope="col" className={`${TH} text-left sm:pl-5`}>
            Œuvre
          </th>
          <th scope="col" className={`${TH} text-right max-md:hidden`}>
            Étapes
          </th>
          <th scope="col" className={`${TH} text-right max-md:hidden`}>
            Questions
          </th>
          <th scope="col" className={`${TH} pl-6 text-left max-md:hidden`}>
            Joueurs
          </th>
          <th scope="col" className={`${TH} text-left max-sm:pr-4 sm:pr-5`}>
            Dans l’app
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-admin-border">
        {works.map((work) => {
          const state = workState(work);
          const short = workShort(work);
          return (
            <tr key={work.id}>
              <th scope="row" className={`${TD} text-left font-normal sm:pl-5`}>
                <span className="flex items-center gap-3">
                  <Cover src={work.image} />
                  <span className="min-w-0">
                    <Link
                      href={`/quiz/oeuvres/${work.id}`}
                      className="-my-1 inline-block break-words py-1 font-semibold underline-offset-2 hover:underline"
                    >
                      {work.name}
                    </Link>
                    <span className="block text-[12px] text-admin-muted">
                      {plural(work.items, 'fiche', 'fiches')} · {membersText(work.members)}
                    </span>
                    {/* Plus étroit, les trois colonnes deviennent une ligne. */}
                    <span className="block text-[12px] text-admin-muted md:hidden">
                      {[
                        work.steps > 0 && plural(work.steps, 'étape', 'étapes'),
                        plural(work.questions, 'question', 'questions'),
                      ]
                        .filter(Boolean)
                        .join(', ')}
                      .
                    </span>
                    {short && !work.hidden_at ? (
                      <span className="block text-[12px] text-[#92580c]">{short}</span>
                    ) : null}
                  </span>
                </span>
              </th>
              <td className={`${TD} text-right tabular-nums max-md:hidden`}>{work.steps}</td>
              <td className={`${TD} text-right tabular-nums max-md:hidden`}>{work.questions}</td>
              <td className={`${TD} whitespace-nowrap pl-6 text-admin-muted max-md:hidden`}>
                {workPlayers(work)}
              </td>
              <td className={`${TD} max-sm:pr-4 sm:pr-5`}>
                <span className={`admin-badge whitespace-nowrap ${state.badge}`}>
                  {state.label}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Almost({
  title,
  items,
  types,
  className,
}: {
  title: string;
  items: readonly QuizWorkItemJson[];
  types: ReadonlyMap<string, string>;
  className: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className={className}>
      <h3 className="px-4 pb-1 pt-3 text-[13px] font-semibold sm:px-5">{title}</h3>
      <ul className="grid grid-cols-1 lg:grid-cols-2">
        {items.map((raw) => {
          const item = itemOf(raw, types);
          return (
            <li key={item.id} className="flex items-center gap-3 px-4 py-2 sm:px-5">
              <Cover src={item.image} />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-[14px] font-semibold">{item.title}</span>
                <span className="block text-[12px] text-admin-muted">{item.detail}</span>
                <span className="block text-[12px] text-admin-muted">{itemFigures(item)}</span>
              </span>
              <Link
                href={`/quiz/oeuvres/nouvelle?fiche=${item.id}`}
                className="admin-btn admin-btn-sm shrink-0"
              >
                En faire une œuvre<span className="sr-only">, {item.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
