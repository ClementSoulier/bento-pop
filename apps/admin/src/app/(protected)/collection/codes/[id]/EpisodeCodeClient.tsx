'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { VignetteFrame } from '@/components/vignette/VignetteFrame';
import {
  CODE_REASON_MAX,
  CODE_STATE_BADGES,
  CODE_STATE_LABELS,
  checkCutReason,
  codeWindowText,
  longMoment,
  parisDay,
  parisInputOf,
  type EpisodeCodeRow,
  type EpisodeSeriesCases,
} from '@/lib/codes';
import { RARITY_LABELS, plural } from '@/lib/collection';
import { cutCodeAction, updateEpisodeCodeAction } from '../actions';
import { VignettePicker, WindowFields, WordField } from '../fields';

const n = (value: number) => value.toLocaleString('fr-FR');

/**
 * La fiche d'un code d'épisode (§7.2) : le suivi en direct, ce qui change
 * encore selon son état, et « Couper ce code », confirmé, avec son motif.
 */
export function EpisodeCodeClient({
  code,
  series,
  words,
  collectionOn,
  codesOn,
}: {
  code: EpisodeCodeRow;
  series: readonly EpisodeSeriesCases[];
  words: readonly string[];
  collectionOn: boolean;
  codesOn: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const upcoming = code.state === 'upcoming';
  const live = code.state === 'upcoming' || code.state === 'open';

  const [word, setWord] = useState(code.word);
  const [vignetteId, setVignetteId] = useState(code.vignette?.id ?? '');
  const [opening, setOpening] = useState(parisInputOf(new Date(code.opensAt)));
  const [lastDay, setLastDay] = useState(parisDay(new Date(code.endsAt)));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Un refus ou un « Enregistré » ne valent que pour ce qui était envoyé.
  useEffect(() => {
    setError(null);
    setNotice(null);
  }, [word, vignetteId, opening, lastDay]);

  const [cutting, setCutting] = useState(false);
  const [reason, setReason] = useState('');
  const [cutError, setCutError] = useState<string | null>(null);

  const save = () => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await updateEpisodeCodeAction(code.id, {
        ...(upcoming ? { word, vignetteId } : {}),
        opening,
        lastDay,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotice(res.value === 0 ? 'Rien n’a changé.' : 'Enregistré.');
      router.refresh();
    });
  };

  const cut = () => {
    setCutError(null);
    const checked = checkCutReason(reason);
    if (!checked.ok) {
      setCutError(checked.error);
      return;
    }
    startTransition(async () => {
      const res = await cutCodeAction(code.id, checked.value);
      if (!res.ok) {
        setCutError(res.error);
        return;
      }
      setCutting(false);
      router.refresh();
    });
  };

  const v = code.vignette;
  return (
    <div className="flex flex-col gap-6">
      {live && (!collectionOn || !codesOn) ? (
        <p className="admin-card bg-admin-yellow-soft px-4 py-3 text-[13px]">
          {!collectionOn
            ? 'La collection est éteinte : ce code ne marche pas tant qu’elle l’est.'
            : 'Les codes sont éteints : ce code ne marche pas tant qu’ils le sont.'}
        </p>
      ) : null}
      {live && v && !v.released ? (
        <p role="alert" className="admin-card bg-admin-yellow-soft px-4 py-3 text-[13px]">
          La série « {v.seriesName} » n’est pas sortie ({v.statusLabel.toLowerCase()}) : le code ne
          donnera rien tant qu’elle ne l’est pas, il répond comme un mot inconnu.{' '}
          <Link href={`/collection/series/${v.seriesId}`} className="underline">
            Ouvrir la série
          </Link>
        </p>
      ) : null}

      <section className="admin-card flex flex-wrap gap-6 px-5 py-4">
        {v ? <VignetteFrame vignette={v.core} width={120} size="m" still /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[20px] font-semibold tracking-[0.12em]">
              {code.word}
            </span>
            <span className={CODE_STATE_BADGES[code.state]}>{CODE_STATE_LABELS[code.state]}</span>
          </div>
          <span>
            {code.episodeNumber !== null ? `Épisode ${code.episodeNumber} · ` : ''}
            {code.episodeTitle}
          </span>
          {v ? (
            <span className="text-admin-ink-2">
              {v.seriesName} · n° {v.number} sur {v.seriesSize} · {v.name} (
              {RARITY_LABELS[v.rarity].toLowerCase()})
            </span>
          ) : (
            <span className="text-bento-red">Sa vignette est introuvable.</span>
          )}
          <span className="text-admin-muted">
            Il marche {codeWindowText(code.opensAt, code.endsAt)}, heure de Paris.
          </span>
          {code.cutAt ? (
            <span className="text-admin-ink-2">
              Coupé le {longMoment(code.cutAt)} : {code.cutReason}
            </span>
          ) : null}
          <span className="text-[12px] text-admin-muted">
            Créé le {longMoment(code.createdAt)} par {code.createdBy}.
          </span>
        </div>
      </section>

      <section className="admin-card overflow-hidden">
        <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
          Le suivi
        </header>
        <div className="grid gap-4 px-4 py-3 text-[13px] sm:grid-cols-4">
          <Figure label="Comptes">{n(code.used)}</Figure>
          <Figure label="Mis de côté">{n(code.waiting)}</Figure>
          <Figure label="Premier usage">
            {code.firstUsedAt ? longMoment(code.firstUsedAt) : 'aucun'}
          </Figure>
          <Figure label="Dernier usage">
            {code.lastUsedAt ? longMoment(code.lastUsedAt) : 'aucun'}
          </Figure>
        </div>
        <p className="border-t border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
          Comptes : ceux qui ont reçu la vignette, mises de côté remises comprises. Mis de côté :
          ceux qui l’attendent encore, faute d’avoir gardé leur compte ; elle leur arrivera même
          après la fin ou la coupure. Rechargez la page pour les derniers chiffres.
        </p>
      </section>

      {live ? (
        <form
          className="admin-card flex flex-col gap-5 px-5 py-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <h2 className="text-[13px] font-semibold">
            {upcoming ? 'Changer le code avant son ouverture' : 'Changer la fin'}
          </h2>
          {upcoming ? (
            <>
              <WordField value={word} onChange={setWord} suggestions={words} current={code.word} />
              <VignettePicker
                value={vignetteId}
                onChange={setVignetteId}
                series={series}
                current={code.vignette?.id}
              />
            </>
          ) : (
            <p className="text-[12px] text-admin-muted">
              Ouvert, il garde son mot, sa vignette, son épisode et son ouverture : seul le dernier
              jour change encore. Pour arrêter un code qui a fui, coupez-le.
            </p>
          )}
          <WindowFields
            opening={opening}
            lastDay={lastDay}
            onOpening={setOpening}
            onLastDay={setLastDay}
            openingLocked={!upcoming}
          />
          {error ? (
            <p role="alert" className="text-[13px] text-bento-red">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-[13px]">
              {notice}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              onClick={() => {
                setCutError(null);
                setCutting(true);
              }}
            >
              Couper ce code
            </button>
            <button
              type="submit"
              className="admin-btn admin-btn-primary admin-btn-sm"
              disabled={pending}
            >
              Enregistrer
            </button>
          </div>
        </form>
      ) : code.state === 'ended' ? (
        <p className="admin-card px-4 py-3 text-[13px] text-admin-muted">
          Fini : il ne change plus. Les vignettes mises de côté arrivent toujours aux comptes qui se
          gardent.
        </p>
      ) : null}

      <Modal
        open={cutting}
        onOpenChange={setCutting}
        crumbs={`Codes · ${code.word}`}
        title="Couper ce code ?"
        footer={
          <>
            <button
              type="button"
              className="admin-btn admin-btn-sm"
              onClick={() => setCutting(false)}
            >
              Annuler
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-danger admin-btn-sm"
              disabled={pending}
              onClick={cut}
            >
              Couper
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-[14px]">
          <p>
            Plus personne ne pourra l’utiliser, et le mot ne reviendra jamais. Ce qui est déjà donné
            reste : {plural(code.used, 'compte garde', 'comptes gardent')} sa vignette, et{' '}
            {plural(code.waiting, 'vignette mise', 'vignettes mises')} de côté{' '}
            {code.waiting > 1 ? 'arriveront' : 'arrivera'} quand même.
          </p>
          <label className="flex flex-col gap-1.5 text-[12px] font-medium">
            <span className="flex items-baseline justify-between gap-3">
              Pourquoi ?
              <span className="font-mono text-[11px] text-admin-muted">
                {reason.trim().length}/{CODE_REASON_MAX}
              </span>
            </span>
            <input
              className="admin-input"
              value={reason}
              placeholder="Le mot a fuité sur les réseaux avant la diffusion"
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          {cutError ? (
            <p role="alert" className="text-[13px] text-bento-red">
              {cutError}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-admin-muted">
        {label}
      </span>
      <span className="tabular-nums">{children}</span>
    </div>
  );
}
