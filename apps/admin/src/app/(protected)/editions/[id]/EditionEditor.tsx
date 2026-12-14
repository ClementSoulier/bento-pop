'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { BoxPreview } from '@/components/BoxPreview';
import {
  EDITION_MIN_CASES,
  EDITION_STATUS_LABELS,
  EDITION_TITLE_MAX,
  type EditionCase,
  type EditionDetail,
  caseVerdicts,
  editionStatus,
  validateCases,
} from '@/lib/editions';
import { saveCasesAction, updateEditionAction } from '../actions';

export type TypeOption = { id: number; label: string; active: boolean };

/** Lundi 18 h de Paris : le jeudi du chantier 13 (D4), changé le 9 décembre 2026. */
const JOUR_DE_SORTIE = 1;
const HEURE_DE_SORTIE = 18;

/**
 * Le prochain lundi 18 h, en heure locale, au format d'un `datetime-local`.
 *
 * Le champ HTML travaille en heure locale et sans fuseau : c'est la même
 * heure que celle de l'équipe, donc celle de Paris. La conversion en instant
 * se fait à l'enregistrement, par `new Date(valeur).toISOString()`.
 */
function prochaineSortie(depuis: Date = new Date()): string {
  const d = new Date(depuis);
  d.setHours(HEURE_DE_SORTIE, 0, 0, 0);
  const avance = (JOUR_DE_SORTIE - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + (avance === 0 && d <= depuis ? 7 : avance));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Une case neuve, dans le type le plus courant. */
function caseVierge(order: number, typeId: number): EditionCase {
  return { order, prompt: '', stamp: '', gender: 'm', typeId };
}

function versChampLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function EditionEditor({
  detail,
  types,
}: {
  detail: EditionDetail;
  types: TypeOption[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [title, setTitle] = useState(detail.edition.title);
  const [slug, setSlug] = useState(detail.edition.slug);
  const [releasedAt, setReleasedAt] = useState(versChampLocal(detail.edition.releasedAt));
  const [cases, setCases] = useState<EditionCase[]>(
    detail.cases.length > 0
      ? detail.cases
      : [caseVierge(1, types[0]?.id ?? 1), caseVierge(2, types[0]?.id ?? 1)],
  );

  const [cadrePending, startCadre] = useTransition();
  const [casesPending, startCases] = useTransition();

  const statut = editionStatus(releasedAt ? new Date(releasedAt).toISOString() : null);
  const sortie = statut === 'sortie';
  /**
   * Le verrou suit la composition, pas la date : une édition sortie que
   * personne n'a composée n'a aucun item à protéger. Verrouillée sur sa
   * seule date, une édition créée pour sortir tout de suite naissait vide et
   * ne se décrivait plus (1er décembre 2026).
   */
  const verrouillee = detail.composed > 0;
  /**
   * Pas de date sans cases enregistrées : datée, une édition sort dans l'app
   * et s'annonce à tout le monde. Un champ déjà rempli reste modifiable, pour
   * qu'on puisse toujours le vider.
   */
  const dateBloquee =
    verrouillee || (detail.cases.length < EDITION_MIN_CASES && releasedAt === '');

  const verdicts = useMemo(() => caseVerdicts(cases), [cases]);
  const verdictPar = useMemo(
    () => new Map(verdicts.map((v) => [v.order, v])),
    [verdicts],
  );
  const validation = useMemo(() => validateCases(cases), [cases]);

  const apercu = useMemo(
    () =>
      [...cases]
        .sort((a, b) => a.order - b.order)
        .map((c) => {
          const v = verdictPar.get(c.order);
          // Une case pas encore écrite n'est pas une case coupée : l'aperçu
          // ne la cercle pas de rouge, la validation la refuse déjà.
          return {
            prompt: c.prompt,
            stamp: c.stamp,
            fits: v ? v.fits || v.empty : false,
            tight: v?.tight ?? false,
          };
        }),
    [cases, verdictPar],
  );

  const majCase = (order: number, patch: Partial<EditionCase>) => {
    setCases((liste) => liste.map((c) => (c.order === order ? { ...c, ...patch } : c)));
  };

  const ajouter = () => {
    if (cases.length >= 6) return;
    setCases((liste) => [...liste, caseVierge(liste.length + 1, types[0]?.id ?? 1)]);
  };

  const retirer = (order: number) => {
    if (cases.length <= 2) return;
    setCases((liste) =>
      liste
        .filter((c) => c.order !== order)
        .sort((a, b) => a.order - b.order)
        .map((c, i) => ({ ...c, order: i + 1 })),
    );
  };

  const deplacer = (order: number, sens: -1 | 1) => {
    const cible = order + sens;
    if (cible < 1 || cible > cases.length) return;
    setCases((liste) =>
      liste.map((c) =>
        c.order === order ? { ...c, order: cible } : c.order === cible ? { ...c, order } : c,
      ),
    );
  };

  const enregistrerCadre = () => {
    setError(null); setMessage(null);
    startCadre(async () => {
      const res = await updateEditionAction({
        id: detail.edition.id,
        title,
        slug,
        releasedAt: releasedAt ? new Date(releasedAt).toISOString() : null,
      });
      if (!res.ok) setError(res.error);
      else { setMessage('Cadre enregistré.'); router.refresh(); }
    });
  };

  const enregistrerCases = () => {
    setError(null); setMessage(null);
    startCases(async () => {
      const res = await saveCasesAction({ id: detail.edition.id, cases });
      if (!res.ok) setError(res.error);
      else { setMessage(`${cases.length} cases enregistrées.`); router.refresh(); }
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <div className="admin-card border-bento-red bg-bento-red/10 px-4 py-3 text-[13px] text-bento-red">
          {error}
        </div>
      )}
      {message && (
        <div className="admin-card bg-bento-yellow/20 px-4 py-3 text-[13px]" role="status">
          {message}
        </div>
      )}

      {verrouillee ? (
        <div className="admin-card border-admin-border bg-admin-yellow-soft px-4 py-3 text-[13px]">
          <strong>
            {detail.composed === 1
              ? 'Une personne a composé cette édition.'
              : `${detail.composed} personnes ont composé cette édition.`}
          </strong>{' '}
          Ses cases, son adresse et sa date de sortie ne se modifient plus : des items sont posés
          sur ses cases, et son adresse est celle de leurs bentos. Son titre se corrige encore.
        </div>
      ) : (
        sortie && (
          <div className="admin-card border-admin-border bg-admin-yellow-soft px-4 py-3 text-[13px]">
            <strong>Cette édition est sortie.</strong> Personne ne l’a encore composée : ses cases
            se modifient encore, mais plus dès la première composition.
          </div>
        )
      )}

      {/* ─── Le cadre ─────────────────────────────────────────────── */}
      <section className="admin-card p-4">
        <h2 className="mb-3 text-[13px] font-semibold">Cadre</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block w-full sm:w-auto">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
              Titre
            </span>
            <input
              id="cadre-title"
              className="admin-input h-[34px] w-full py-0 text-[13px] sm:w-[280px]"
              value={title}
              maxLength={EDITION_TITLE_MAX}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="block w-full sm:w-auto">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
              Adresse
            </span>
            <input
              id="cadre-slug"
              className="admin-input h-[34px] w-full py-0 font-mono text-[13px] sm:w-[200px]"
              value={slug}
              maxLength={40}
              disabled={verrouillee}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
            />
          </label>
          <label className="block w-full sm:w-auto">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
              Sortie
            </span>
            <input
              id="cadre-released"
              type="datetime-local"
              className="admin-input h-[34px] w-full py-0 font-mono text-[13px] sm:w-[210px]"
              value={releasedAt}
              disabled={dateBloquee}
              onChange={(e) => setReleasedAt(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="admin-btn admin-btn-sm h-[34px] py-0"
            onClick={() => setReleasedAt(prochaineSortie())}
            disabled={dateBloquee}
          >
            Lundi 18 h
          </button>
          <span className="inline-block h-[34px] rounded-full border-2 border-bento-ink px-3 py-[7px] font-mono text-[9px] uppercase tracking-[0.12em]">
            {EDITION_STATUS_LABELS[statut]}
          </span>
          <button
            type="button"
            className="admin-btn admin-btn-primary h-[34px] py-0"
            onClick={enregistrerCadre}
            disabled={cadrePending}
          >
            {cadrePending ? 'Enregistrement…' : 'Enregistrer le cadre'}
          </button>
        </div>
        {dateBloquee && !verrouillee && (
          <p className="mt-3 text-[12px] font-semibold">
            Pas encore de date : enregistre d’abord les cases ci-dessous. Datée, une édition sort
            dans l’app à cette heure-là et s’annonce à tout le monde par notification.
          </p>
        )}
        <p className="mt-3 text-[12px] text-admin-muted">
          L’adresse devient celle du bento de chaque personne qui compose l’édition :{' '}
          <code className="font-mono">/u/&lt;pseudo&gt;/{slug || '…'}</code>. Elle est partagée, donc
          elle ne se change plus dès la première composition.
        </p>
      </section>

      {/* ─── Les cases, et l'aperçu ───────────────────────────────── */}
      <div className="flex flex-wrap items-start gap-5">
        <section className="admin-card min-w-full flex-1 overflow-hidden md:min-w-[520px]">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-admin-border bg-admin-bg/60 px-4 py-3">
            <span className="text-[13px] font-semibold">
              Cases · {cases.length} sur 6
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                className="admin-btn admin-btn-sm h-[28px] py-0"
                onClick={ajouter}
                disabled={cases.length >= 6 || verrouillee}
              >
                Ajouter
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary admin-btn-sm h-[28px] py-0"
                onClick={enregistrerCases}
                disabled={casesPending || verrouillee || !validation.ok}
              >
                {casesPending ? 'Enregistrement…' : 'Enregistrer les cases'}
              </button>
            </span>
          </header>

          {/* Sous 768 px, chaque ligne devient une fiche : les champs y gardent leur place. */}
          <table className="block w-full min-w-0 border-collapse text-[13px] md:table">
            <thead className="hidden md:table-header-group">
              <tr className="border-b border-admin-border text-left font-mono text-[10px] uppercase tracking-[0.18em] text-admin-muted">
                <th className="px-4 py-2 font-medium">Rang</th>
                <th className="px-2 py-2 font-medium">Intitulé</th>
                <th className="px-2 py-2 font-medium">Tampon</th>
                <th className="px-2 py-2 font-medium">Genre</th>
                <th className="px-2 py-2 font-medium">Type</th>
                <th className="px-4 py-2 text-right font-medium">Tient ?</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-admin-border md:table-row-group">
              {[...cases].sort((a, b) => a.order - b.order).map((c) => {
                const v = verdictPar.get(c.order);
                return (
                  <tr
                    key={c.order}
                    className="grid grid-cols-2 items-center gap-3 px-4 py-4 hover:bg-admin-bg/40 md:table-row"
                  >
                    <td className="md:px-4 md:py-2">
                      <span className="flex items-center gap-1">
                        <span className="font-mono text-[12px]">{c.order}</span>
                        <button
                          type="button" aria-label={`Monter la case ${c.order}`}
                          className="admin-btn admin-btn-ghost admin-btn-sm h-[22px] px-1.5 py-0"
                          onClick={() => deplacer(c.order, -1)} disabled={c.order === 1 || verrouillee}
                        >↑</button>
                        <button
                          type="button" aria-label={`Descendre la case ${c.order}`}
                          className="admin-btn admin-btn-ghost admin-btn-sm h-[22px] px-1.5 py-0"
                          onClick={() => deplacer(c.order, 1)}
                          disabled={c.order === cases.length || verrouillee}
                        >↓</button>
                      </span>
                    </td>
                    <td className="order-1 col-span-2 md:px-2 md:py-2">
                      <FieldName>Intitulé</FieldName>
                      <input
                        id={`case-prompt-${c.order}`}
                        className="admin-input h-[30px] w-full py-0 text-[12px]"
                        value={c.prompt} maxLength={120} disabled={verrouillee}
                        placeholder="Le film qui t’a fait pleurer"
                        onChange={(e) => majCase(c.order, { prompt: e.target.value })}
                      />
                    </td>
                    <td className="order-2 md:px-2 md:py-2">
                      <FieldName>Tampon</FieldName>
                      <input
                        id={`case-stamp-${c.order}`}
                        className="admin-input h-[30px] w-full py-0 md:w-[80px] font-mono text-[12px] uppercase"
                        value={c.stamp} maxLength={8} disabled={verrouillee} placeholder="FILM"
                        onChange={(e) => majCase(c.order, { stamp: e.target.value.toUpperCase() })}
                      />
                    </td>
                    <td className="order-3 md:px-2 md:py-2">
                      <FieldName>Genre</FieldName>
                      <select
                        id={`case-gender-${c.order}`}
                        className="admin-select h-[30px] w-full py-0 md:w-[78px] text-[12px]"
                        value={c.gender} disabled={verrouillee}
                        onChange={(e) => majCase(c.order, { gender: e.target.value as 'm' | 'f' })}
                      >
                        <option value="m">un</option>
                        <option value="f">une</option>
                      </select>
                    </td>
                    <td className="order-4 col-span-2 md:px-2 md:py-2">
                      <FieldName>Type</FieldName>
                      <select
                        id={`case-type-${c.order}`}
                        className="admin-select h-[30px] w-full py-0 md:w-[130px] text-[12px]"
                        value={c.typeId} disabled={verrouillee}
                        onChange={(e) => majCase(c.order, { typeId: Number(e.target.value) })}
                      >
                        {types.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}{t.active ? '' : ' (inactif)'}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="whitespace-nowrap text-right md:px-4 md:py-2">
                      <Verdict v={v} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <footer className="border-t border-admin-border px-4 py-3 text-[12px]">
            {validation.ok ? (
              <span className="text-admin-muted">
                Les {cases.length} cases tiennent dans la disposition à {cases.length}.
              </span>
            ) : (
              <span className="text-bento-red">{validation.error}</span>
            )}
            {cases.length > 2 && (
              <button
                type="button"
                className="admin-btn admin-btn-sm ml-3 h-[24px] py-0"
                onClick={() => retirer(cases.length)} disabled={verrouillee}
              >
                Retirer la dernière
              </button>
            )}
          </footer>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-[13px] font-semibold">Aperçu</h2>
          <BoxPreview cases={apercu} />
          <p className="max-w-[300px] text-[12px] text-admin-muted">
            Géométrie réelle, 361 × 512, et coupe à deux lignes comme la case vide de l’app. Une
            case <span className="text-bento-red">cerclée de rouge</span> sera tronquée ;{' '}
            <span className="text-bento-orange">d’orange</span>, elle tient mais risque la coupe sur
            un petit écran.
          </p>
        </section>
      </div>
    </div>
  );
}

/** Le nom d'un champ, là où l'en-tête du tableau ne paraît pas. */
function FieldName({ children }: { children: string }) {
  return (
    <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-admin-muted md:hidden">
      {children}
    </span>
  );
}

function Verdict({ v }: { v: ReturnType<typeof caseVerdicts>[number] | undefined }) {
  if (!v) return <span className="text-admin-muted">—</span>;
  if (v.empty) {
    return (
      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-admin-muted">
        à écrire
      </span>
    );
  }
  const part = `${Math.round(v.ratio * 100)} %`;
  if (!v.fits) {
    return (
      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-bento-red">
        coupé · {v.lines} lignes
      </span>
    );
  }
  if (v.tight) {
    return (
      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-bento-orange">
        serré · {part}
      </span>
    );
  }
  return (
    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-admin-muted">
      tient · {part}
    </span>
  );
}
