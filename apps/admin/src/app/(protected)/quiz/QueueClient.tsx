'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { flushSync } from 'react-dom';
import { clsx } from '@/lib/clsx';
import { plural } from '@/lib/collection';
import {
  DOUBT_LABELS,
  NO_CHANGES,
  ORIGIN_LABELS,
  nextInQueue,
  problemsSentence,
  proposalKind,
  queueOf,
  quizProblems,
  reportsSentence,
  reserveQuery,
  sourceName,
  thinnestShelves,
  withProposal,
  type QuizContent,
  type QuizFigures,
  type QuizQuestion,
} from '@/lib/quiz';
import { reviewQuestionAction, saveQuestionAction } from './actions';
import { Answers, Placement } from './Answers';
import { QuestionForm } from './QuestionForm';
import { QuizShell } from './QuizShell';

/** `fine` : « Ça me va », relue sans rien changer. */
type Decision = 'fine' | 'ready' | 'to_check' | 'discarded';

type Notice = {
  tone: 'ok' | 'error';
  text: string;
  /** La décision à défaire, et la révision qu'elle a donnée à la question. */
  undo?: { question: QuizQuestion; revision: number; decision: Decision };
};

/** « Quelle est la natio… » : assez pour la reconnaître dans un message. */
const short = (text: string) => (text.length > 60 ? `${text.slice(0, 58).trimEnd()}…` : text);

/** Les questions à emojis ont toutes les mêmes mots : leurs emojis les distinguent. */
const titleOf = ({ prompt, emojis }: QuizContent) =>
  emojis ? `${short(prompt)} ${emojis}` : prompt;

/**
 * Une file de questions, une par une (57, §4.1) : « À trancher », où Claude hésite
 * et que des membres signalent (58, §6), ou « À relire », prêtes et que personne
 * n'a encore lues. La file avance sans relire
 * la base entre deux décisions ; elle la relit au calme, pour la pastille du menu
 * et pour ce qu'une autre personne aurait fait entre-temps.
 */
export function QueueClient({
  mode,
  questions,
  total,
  figures,
  initialId = null,
  filter,
  intro,
  empty,
}: {
  mode: 'decide' | 'review';
  questions: QuizQuestion[];
  /** Toute la file dans la base : `questions` peut n'en être que le début. */
  total: number;
  figures: QuizFigures;
  initialId?: string | null;
  /** Au-dessus de la file, hors d'une correction : les rayons. */
  filter?: React.ReactNode;
  /** Ce qu'on attend de la personne, jusqu'à son premier geste. */
  intro?: string;
  /** Quand il n'y a plus rien. */
  empty: React.ReactNode;
}) {
  const reviewing = mode === 'review';
  const todo = reviewing ? 'à relire' : 'à trancher';
  const router = useRouter();
  const panel = useRef<HTMLElement>(null);
  const filterBox = useRef<HTMLDivElement>(null);
  // Une correction en cours de saisie, que changer de question perdrait.
  const dirty = useRef(false);
  const refresh = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [changes, setChanges] = useState(NO_CHANGES);
  const [currentId, setCurrentId] = useState(initialId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Compte les changements de question voulus : chacun ramène en haut du panneau.
  const [moves, setMoves] = useState(0);
  const [pending, startTransition] = useTransition();

  const queue = useMemo(() => queueOf(questions, changes), [questions, changes]);
  const current = queue.find((q) => q.id === currentId) ?? queue[0] ?? null;
  const editing = current !== null && editingId === current.id;
  // Ce qu'on vient de faire n'est pas encore dans les nombres de la base.
  const done = questions.length - queue.length;
  const left = Math.max(total - done, queue.length);

  // Une question à relire est déjà prête : rien n'y est proposé.
  const kind = !current || reviewing ? 'keep' : proposalKind(current);
  const proposed = current ? withProposal(current.content, current.proposal) : null;
  const shelves = new Set(figures.tags.filter((t) => t.kind === 'shelf').map((t) => t.key));
  const blocked =
    proposed && kind !== 'discard' ? problemsSentence(quizProblems(proposed, true, shelves)) : null;

  useEffect(() => {
    if (moves === 0) return;
    panel.current?.focus({ preventScroll: true });
    // Tout en haut, et pas au panneau : le message et « Annuler » sont au-dessus.
    window.scrollTo(0, 0);
  }, [moves]);

  useEffect(
    () => () => {
      if (refresh.current) clearTimeout(refresh.current);
    },
    [],
  );

  // Au téléphone les rayons défilent : celui qu'on a choisi reste en vue.
  useEffect(() => {
    filterBox.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [editing]);

  const markDirty = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);

  const goTo = (id: string | null) => {
    dirty.current = false;
    setCurrentId(id);
    setEditingId(null);
    setMoves((n) => n + 1);
  };

  /** Changer de question à la main : on demande avant d'oublier une correction. */
  const leaveTo = (id: string | null) => {
    if (dirty.current && !confirm('Oublier ta correction ? Elle n’est pas enregistrée.')) return;
    goTo(id);
  };

  /** Ouvre la correction. Au clavier, le curseur va droit dans la question. */
  const edit = (id: string, withCursor: boolean) => {
    // Relire la base pendant la saisie pourrait retirer la question sous la main.
    if (refresh.current) clearTimeout(refresh.current);
    flushSync(() => setEditingId(id));
    const field = withCursor ? panel.current?.querySelector<HTMLElement>('form textarea') : null;
    (field ?? panel.current)?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };

  /** Une relecture pendant qu'on tranche ferait attendre la décision suivante. */
  const refreshSoon = () => {
    if (refresh.current) clearTimeout(refresh.current);
    refresh.current = setTimeout(() => router.refresh(), 1500);
  };

  const decide = (question: QuizQuestion, decision: Decision, content: QuizContent | null) => {
    if (pending) return;
    if (refresh.current) clearTimeout(refresh.current);
    const next = nextInQueue(queue, question.id);
    const target = { id: question.id, revision: question.revision };
    const label = question.content.prompt;
    startTransition(async () => {
      const res = await (
        decision === 'fine'
          ? reviewQuestionAction({ ...target, reviewed: true })
          : saveQuestionAction({ ...target, status: decision, content, label, queue: mode })
      ).catch(() => null);
      if (!res || (!res.ok && !res.stale)) {
        setNotice({
          tone: 'error',
          text: res?.error ?? 'Le back-office n’a pas répondu. Rien n’est perdu : recommence.',
        });
        window.scrollTo(0, 0);
        return;
      }
      // Espaces insécables : un guillemet ne part pas seul à la ligne.
      const { prompt, emojis } = question.content;
      const name = `«\u00a0${short(prompt)}\u00a0»${emojis && ` ${emojis}`}`;
      setNotice(
        res.ok
          ? {
              tone: 'ok',
              text: {
                fine: `${name} est relue.`,
                ready: `${name} est ${reviewing ? 'corrigée et relue' : 'prête'}.`,
                to_check: `${name} est remise à vérifier.`,
                discarded: `${name} est écartée.`,
              }[decision],
              undo: { question, revision: res.revision, decision },
            }
          : { tone: 'error', text: res.error },
      );
      setChanges((cur) => ({
        ...cur,
        decided: new Map(cur.decided).set(question.id, question.revision),
      }));
      goTo(next);
      refreshSoon();
    });
  };

  const undo = ({ question, revision, decision }: NonNullable<Notice['undo']>) => {
    if (pending) return;
    if (refresh.current) clearTimeout(refresh.current);
    const { id, content, doubt, proposal, review } = question;
    const target = { id, revision };
    // Les signalements réglés par la décision attendent de nouveau.
    const reopen = question.reports !== null;
    startTransition(async () => {
      const res = await (
        decision === 'fine'
          ? reviewQuestionAction({ ...target, reviewed: false, reopen })
          : saveQuestionAction({
              ...target,
              content,
              label: content.prompt,
              queue: mode,
              reopen,
              ...(doubt
                ? { status: 'doubt', doubt: { ...doubt, proposal } }
                : { status: 'ready', unread: !review }),
            })
      ).catch(() => null);
      if (!res?.ok) {
        setNotice({ tone: 'error', text: res?.error ?? 'Le back-office n’a pas répondu.' });
        return;
      }
      setChanges((cur) => {
        const decided = new Map(cur.decided);
        decided.delete(question.id);
        const back = { ...question, revision: res.revision };
        return { decided, restored: new Map(cur.restored).set(question.id, back) };
      });
      setNotice({ tone: 'ok', text: `Elle est de nouveau ${todo}.` });
      goTo(question.id);
      refreshSoon();
    });
  };

  const primary = () => {
    // Signalée par des membres : rien n'est recommandé, Entrée ne décide pas.
    if (!current || !proposed || blocked || kind === 'none') return;
    if (reviewing) decide(current, 'fine', null);
    else if (kind === 'discard') decide(current, 'discarded', null);
    else decide(current, 'ready', proposed);
  };

  // Les raccourcis ne valent que le curseur posé nulle part, ou sur le panneau :
  // jamais dans un champ, ni sur un bouton qui répond déjà à Entrée.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    const focus = document.activeElement;
    const free = !focus || focus === document.body || focus === panel.current;
    // `repeat` : garder Entrée enfoncée ne tranche pas dix questions.
    if (!current || editing || pending || !free || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'enter') primary();
    else if (key === 'g' && kind === 'none' && !blocked) decide(current, 'ready', proposed);
    else if (key === 'm') edit(current.id, true);
    else if (key === 'e' || key === 'é') decide(current, 'discarded', null);
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  return (
    <QuizShell current={mode} figures={figures} done={{ [mode]: done }}>
      {filter && !editing ? <div ref={filterBox}>{filter}</div> : null}
      {intro && current && !editing && !notice ? (
        <p className="mb-4 max-w-[80ch] text-[13px] text-admin-muted">{intro}</p>
      ) : null}
      <div aria-live="polite" className={clsx(notice && 'mb-4')}>
        {notice ? (
          <div
            className={clsx(
              'admin-card flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-[13px]',
              notice.tone === 'error' && 'border-bento-red bg-admin-red-soft text-bento-red',
            )}
          >
            <p className="min-w-0 flex-1">{notice.text}</p>
            {notice.undo ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => notice.undo && undo(notice.undo)}
                className="-my-1 py-1 font-semibold underline underline-offset-2 disabled:opacity-50"
              >
                Annuler
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {!current || !proposed ? (
        <>{left > 0 ? <NextBatch /> : empty}</>
      ) : (
        <div className="grid grid-cols-1 items-start gap-[18px] xl:grid-cols-[290px_1fr]">
          <nav
            aria-label={`Les questions ${todo}`}
            className="admin-card hidden max-h-[calc(100vh-120px)] overflow-y-auto p-1.5 xl:sticky xl:top-[92px] xl:block"
          >
            <ul>
              {queue.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    onClick={() => leaveTo(q.id)}
                    aria-current={q.id === current.id ? 'true' : undefined}
                    className={clsx(
                      'flex w-full flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left -outline-offset-2',
                      q.id === current.id ? 'bg-admin-yellow-soft' : 'hover:bg-admin-surface-2',
                    )}
                  >
                    <span className="line-clamp-2 text-[13px] font-semibold">
                      {titleOf(q.content)}
                    </span>
                    <span className="text-[12px] text-admin-muted">
                      {q.reports
                        ? `Signalée par ${q.reports.count > 1 ? `${q.reports.count} membres` : 'un membre'}`
                        : q.doubt
                          ? DOUBT_LABELS[q.doubt.reason]
                          : shelvesOf(q, figures)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <section
            ref={panel}
            tabIndex={-1}
            aria-label={`${reviewing ? 'À relire' : 'À trancher'} : ${current.content.prompt}`}
            className="admin-card min-w-0 p-4 focus:outline-none focus-visible:!rounded-[12px] lg:p-5"
          >
            <div className="mb-3 flex items-baseline justify-between gap-3 text-[12.5px] text-admin-muted">
              <p>
                {left > 1
                  ? `Encore ${left.toLocaleString('fr-FR')} ${todo}`
                  : `La dernière ${todo}`}
              </p>
              {queue.length > 1 && !editing ? (
                <button
                  type="button"
                  onClick={() => {
                    // Passer fait le tour de la file : au bout, on revient au début.
                    const at = queue.findIndex((q) => q.id === current.id);
                    goTo(queue[(at + 1) % queue.length]?.id ?? null);
                  }}
                  className="-my-1.5 py-1.5 font-medium underline underline-offset-2 hover:text-admin-ink"
                >
                  Passer
                </button>
              ) : null}
            </div>

            <Why question={current} />

            {editing ? (
              <QuestionForm
                key={`${current.id}-${current.revision}`}
                initial={proposed}
                works={current.works}
                tags={figures.tags}
                pending={pending}
                readyLabel={reviewing ? 'Enregistrer' : 'Enregistrer, prête'}
                onDirty={markDirty}
                onSave={(content, status) => decide(current, status, content)}
              >
                {(saveDraft) => (
                  <>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={saveDraft}
                      className="admin-btn"
                    >
                      Remettre à vérifier
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => leaveTo(current.id)}
                      className="admin-btn admin-btn-ghost"
                    >
                      Revenir
                    </button>
                  </>
                )}
              </QuestionForm>
            ) : (
              <>
                <div
                  className={clsx(
                    'grid grid-cols-1 gap-3.5',
                    kind === 'change' && 'md:grid-cols-2',
                  )}
                >
                  <Version
                    title={reviewing ? ORIGIN_LABELS[current.origin] : 'Dans la base'}
                    content={current.content}
                  />
                  {kind === 'change' ? (
                    <Version title="Proposée par Claude" content={proposed} proposal />
                  ) : null}
                </div>
                {kind !== 'change' && !reviewing ? (
                  <p className="mt-3 text-[14px]">
                    {kind === 'keep'
                      ? 'Claude propose de la garder telle quelle.'
                      : kind === 'discard'
                        ? 'Claude propose de l’écarter : il n’a pas trouvé de version juste.'
                        : current.status === 'ready'
                          ? 'Elle est encore dans les quiz. Elle en sort toute seule au deuxième signalement.'
                          : 'Elle est sortie des quiz en attendant.'}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
                  <Placement content={proposed} tags={figures.tags} works={current.works} />
                  <Sources urls={proposed.sources} />
                </div>

                {blocked ? (
                  <p role="alert" className="mt-3 text-[13px] text-bento-red">
                    Elle ne peut pas sortir telle quelle. {blocked}
                  </p>
                ) : null}

                {/* Au téléphone, les gestes restent sous le pouce, quelle que soit la longueur. */}
                <div className="sticky bottom-0 -mx-4 -mb-4 mt-4 flex flex-wrap items-center gap-2 rounded-b-[12px] border-t border-admin-border bg-admin-surface px-4 py-3 lg:static lg:m-0 lg:mt-4 lg:px-0 lg:pb-0 lg:pt-4">
                  {kind === 'discard' ? null : (
                    <Gesture
                      label={
                        reviewing
                          ? 'Ça me va'
                          : kind === 'change'
                            ? 'Prendre la proposition'
                            : 'Garder telle quelle'
                      }
                      shortcut={kind === 'none' ? 'G' : 'Entrée'}
                      keys={kind === 'none' ? 'G' : 'Enter'}
                      className={clsx('max-sm:w-full', kind !== 'none' && 'admin-btn-primary')}
                      disabled={pending || !!blocked}
                      onClick={() =>
                        kind === 'none' ? decide(current, 'ready', proposed) : primary()
                      }
                    />
                  )}
                  <Gesture
                    label="Modifier"
                    shortcut="M"
                    keys="M"
                    className="max-sm:flex-1"
                    disabled={pending}
                    onClick={() => edit(current.id, false)}
                  />
                  <Gesture
                    label="Écarter"
                    shortcut={kind === 'discard' ? 'Entrée' : 'E'}
                    keys={kind === 'discard' ? 'Enter E' : 'E'}
                    className={clsx(
                      'max-sm:flex-1',
                      kind === 'discard' ? 'admin-btn-primary order-first' : 'admin-btn-danger',
                    )}
                    disabled={pending}
                    onClick={() => decide(current, 'discarded', null)}
                  />
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </QuizShell>
  );
}

/** Pourquoi elle attend : ce que des membres ont signalé, ce qui fait hésiter Claude. */
function Why({ question: { doubt, reports } }: { question: QuizQuestion }) {
  const hesitates = doubt && (doubt.reason !== 'reported' || !reports);
  if (!reports && !doubt) return null;
  return (
    <div className="mb-4 flex gap-2.5 rounded-xl bg-admin-yellow-soft px-4 py-3 text-[14px]">
      <WarnIcon />
      <div className="min-w-0 space-y-1.5">
        {reports ? <p className="font-semibold">{reportsSentence(reports)}</p> : null}
        {reports?.notes.map((note, i) => (
          <blockquote key={i} className="break-words">
            {`«\u00a0${note}\u00a0»`}
          </blockquote>
        ))}
        {hesitates ? (
          <p>
            <strong className="font-semibold">{DOUBT_LABELS[doubt.reason]}.</strong> {doubt.note}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Gesture({
  label,
  shortcut,
  keys,
  className,
  disabled,
  onClick,
}: {
  label: string;
  /** La touche, écrite sur le bouton là où il y a un clavier. */
  shortcut: string;
  keys: string;
  className?: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-keyshortcuts={keys}
      className={clsx('admin-btn', className)}
    >
      {label}
      <kbd
        aria-hidden
        className="hidden rounded border border-current px-1.5 py-px text-[10.5px] font-medium opacity-60 lg:inline"
      >
        {shortcut}
      </kbd>
    </button>
  );
}

function Version({
  title,
  content,
  proposal = false,
}: {
  title: string;
  content: QuizContent;
  proposal?: boolean;
}) {
  return (
    <article
      className={clsx(
        'flex min-w-0 flex-col gap-3 rounded-xl p-4',
        proposal ? 'border-2 border-admin-ink' : 'border border-admin-border',
      )}
    >
      <header>
        <p className="text-[12.5px] text-admin-muted">{title}</p>
        <h2 className="text-balance break-words text-[17px] font-semibold leading-snug">
          {content.prompt}
        </h2>
        {content.emojis ? (
          <p className="mt-1.5 text-[28px] leading-tight">{content.emojis}</p>
        ) : null}
      </header>
      <Answers content={content} />
      {content.note ? (
        <p className="text-[13px] text-admin-ink-2">
          <span className="text-admin-muted">Après la réponse :</span> {content.note}
        </p>
      ) : null}
    </article>
  );
}

function Sources({ urls }: { urls: readonly string[] }) {
  const links = urls.filter((url) => url.startsWith('https://'));
  if (links.length === 0) return <p className="text-[12.5px] text-admin-muted">Aucune source</p>;
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-[12.5px]">
      <span className="text-admin-muted">{links.length > 1 ? 'Sources :' : 'Source :'}</span>
      {links.map((url) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          {sourceName(url)}
          <span className="sr-only"> (nouvel onglet)</span>
        </a>
      ))}
    </p>
  );
}

function WarnIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="mt-[3px] h-4 w-4 shrink-0"
    >
      <path d="M12 3.5 22 20.5H2z" />
      <path d="M12 10v4.5M12 17.5v.1" />
    </svg>
  );
}

/** « Manga et animé, Musique » : dans la liste, de quoi parle la question. */
function shelvesOf(question: QuizQuestion, figures: QuizFigures): string {
  return figures.tags
    .filter((t) => t.kind === 'shelf' && question.content.tags.includes(t.key))
    .map((t) => t.label)
    .join(', ');
}

/** Le paquet est fini avant que la base soit relue : on la relit jusqu'à la suite. */
function NextBatch() {
  const router = useRouter();
  useEffect(() => {
    const again = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(again);
  }, [router]);
  return (
    <p role="status" className="admin-card px-5 py-8 text-center text-[14px] text-admin-muted">
      La suite arrive…
    </p>
  );
}

/** Plus rien à relire, partout ou dans le rayon choisi. */
export function AllRead({ shelf }: { shelf: string | null }) {
  return (
    <section className="admin-card px-5 py-8 text-center">
      <h2 className="text-[17px] font-semibold">
        {shelf ? `Tout est relu dans « ${shelf} »` : 'Tout est relu'}
      </h2>
      <p className="mt-1 text-[13px] text-admin-muted">
        Les prochaines questions prêtes arriveront ici.
      </p>
      {shelf ? (
        <Link href="/quiz/relire" className="admin-btn mt-4">
          Voir les autres rayons
        </Link>
      ) : null}
    </section>
  );
}

/** Plus rien à trancher : où aider, plutôt qu'un écran vide. */
export function NothingLeft({ figures }: { figures: QuizFigures }) {
  return (
    <section className="admin-card px-5 py-8 text-center">
      <h2 className="text-[17px] font-semibold">Rien à trancher</h2>
      <p className="mt-1 text-[13px] text-admin-muted">
        Les questions où Claude hésite et celles que des membres signalent arrivent ici.
      </p>
      {figures.to_review > 0 ? (
        <Link href="/quiz/relire" className="admin-btn admin-btn-primary mt-4">
          Relire des questions prêtes
        </Link>
      ) : null}
      <p className="mt-4 text-[13px] text-admin-muted">Les rayons les moins fournis :</p>
      <ul className="mt-2 flex flex-wrap justify-center gap-2">
        {thinnestShelves(figures.tags).map((t) => (
          <li key={t.key}>
            <Link href={`/quiz/reserve${reserveQuery({ shelf: t.key })}`} className="admin-btn">
              {t.label}
              <span className="font-normal text-admin-muted">
                {plural(t.ready, 'prête', 'prêtes')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
