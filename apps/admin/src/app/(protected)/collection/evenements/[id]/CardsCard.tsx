'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Modal } from '@/components/Modal';
import { CODE_REASON_MAX, shortMoment } from '@/lib/codes';
import { CARD_STATE_LABELS, firstCardSerial, type FairCard } from '@/lib/fair-cards';
import { dayLabel, type FairLegendary } from '@/lib/fairs';
import { createCardLotAction, cutCardAction, cutCardLotAction } from '../actions';

type Asked =
  | { kind: 'create'; legendary: FairLegendary }
  | { kind: 'cut-lot'; legendary: FairLegendary }
  | { kind: 'cut-card'; legendary: FairLegendary; serial: number };

const BADGES: Record<FairCard['state'], string> = {
  free: 'admin-badge',
  used: 'admin-badge admin-badge-live',
  waiting: 'admin-badge admin-badge-soon',
  cut: 'admin-badge admin-badge-warn',
};

const cards = (count: number) => `${count} carte${count > 1 ? 's' : ''}`;

/**
 * Les cartes à code (§3.6, §6.1) : créer le lot d'une légendaire, l'imprimer
 * depuis Chrome, et couper ce qui s'est perdu. Une carte porte son code au
 * dos : qui l'a en main peut s'en servir.
 */
export function CardsCard({
  seriesId,
  legendaries,
  cards: lists,
}: {
  seriesId: string;
  /** Celles qui ont des cartes prévues. */
  legendaries: FairLegendary[];
  /** Les cartes de chaque lot créé, par légendaire. */
  cards: Record<string, FairCard[]>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const ask = (next: Asked) => {
    setReason('');
    setError(null);
    setNotice(null);
    setAsked(next);
  };

  const confirm = () => {
    if (!asked) return;
    const { legendary } = asked;
    startTransition(async () => {
      const res =
        asked.kind === 'create'
          ? await createCardLotAction(seriesId, legendary.id)
          : asked.kind === 'cut-lot'
            ? await cutCardLotAction(seriesId, legendary.id, reason)
            : await cutCardAction(seriesId, legendary.id, asked.serial, reason);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotice(
        asked.kind === 'create'
          ? `${cards(legendary.cards)} prêtes à imprimer pour « ${legendary.name} ».`
          : asked.kind === 'cut-lot'
            ? `Lot coupé : ${cards(Number(res.value ?? 0))} ne ${Number(res.value ?? 0) > 1 ? 'marchent' : 'marche'} plus.`
            : `La carte n°\u00a0${asked.serial} ne marche plus.`,
      );
      setAsked(null);
      router.refresh();
    });
  };

  return (
    <section className="admin-card flex flex-col gap-4 px-5 py-5">
      <div>
        <h2 className="text-[14px] font-semibold">Les cartes à code</h2>
        <p className="mt-1 text-[12px] text-admin-muted">
          À imprimer d’avance, pour donner de la main à la main. Elles portent les derniers numéros
          et marchent dès le jour de leur vignette. Qui a la carte a la vignette : range-les.
        </p>
      </div>
      {notice ? (
        <p role="status" className="text-[13px] text-admin-muted">
          {notice}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {legendaries.map((l) => {
          const list = lists[l.id] ?? [];
          const free = list.filter((c) => c.state === 'free').length;
          const first = firstCardSerial(l);
          return (
            <li key={l.id} className="rounded-lg border border-admin-border px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{l.name}</p>
                  <p className="text-[12px] text-admin-muted">
                    {l.day ? `${dayLabel(l.day)} · ` : ''}
                    {cards(l.cards)}, du n°&nbsp;{first} au n°&nbsp;{l.total}
                    {l.lotCreatedAt ? ` · lot créé le ${shortMoment(l.lotCreatedAt)}` : ''}
                  </p>
                </div>
                {l.lotCutAt ? (
                  <span className="admin-badge admin-badge-warn">
                    lot coupé le {shortMoment(l.lotCutAt)}
                  </span>
                ) : null}
                {l.lotId === null ? (
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary admin-btn-sm"
                    disabled={pending}
                    onClick={() => ask({ kind: 'create', legendary: l })}
                  >
                    Créer les cartes
                  </button>
                ) : (
                  <>
                    {free > 0 ? (
                      // Un lien simple, sans préchargement : chaque ouverture va au journal.
                      <a
                        href={`/impression/cartes/${seriesId}/${l.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="admin-btn admin-btn-sm"
                      >
                        Imprimer
                      </a>
                    ) : null}
                    {l.lotCutAt === null && free > 0 ? (
                      <button
                        type="button"
                        className="admin-btn admin-btn-danger admin-btn-sm"
                        disabled={pending}
                        onClick={() => ask({ kind: 'cut-lot', legendary: l })}
                      >
                        Couper le lot
                      </button>
                    ) : null}
                  </>
                )}
              </div>
              {list.length > 0 ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-[12px] font-medium">
                    {cards(l.cardsUsed)} {l.cardsUsed > 1 ? 'utilisées' : 'utilisée'}
                    {l.cardsWaiting > 0 ? `, ${l.cardsWaiting} de côté` : ''}
                    {l.cardsCut > 0 ? `, ${l.cardsCut} coupée${l.cardsCut > 1 ? 's' : ''}` : ''}
                    {' : voir chaque carte'}
                  </summary>
                  <div className="mt-2 max-h-[420px] overflow-y-auto">
                    <table className="w-full table-fixed text-left text-[13px]">
                      <thead className="text-[12px] text-admin-muted">
                        <tr>
                          <th className="w-14 py-1.5 pr-3 font-medium">N°</th>
                          <th className="w-32 py-1.5 pr-3 font-medium">État</th>
                          <th className="py-1.5 pr-3 font-medium">Détail</th>
                          <th className="w-20 py-1.5 font-medium">
                            <span className="sr-only">Geste</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((c) => (
                          <tr key={c.codeId} className="border-t border-admin-border">
                            <td className="py-1.5 pr-3 tabular-nums">{c.serial}</td>
                            <td className="py-1.5 pr-3">
                              <span className={BADGES[c.state]}>{CARD_STATE_LABELS[c.state]}</span>
                            </td>
                            <td className="py-1.5 pr-3 text-admin-muted">
                              {c.userId ? (
                                <a href={`/utilisateurs/${c.userId}`} className="underline">
                                  {c.pseudo ? `@${c.pseudo}` : 'compte sans pseudo'}
                                </a>
                              ) : null}
                              {c.userId && c.at ? ', ' : ''}
                              {c.at ? shortMoment(c.at) : ''}
                              {c.state === 'cut' && c.cutReason ? ` : ${c.cutReason}` : ''}
                            </td>
                            <td className="py-1.5 text-right">
                              {c.state === 'free' ? (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn-sm"
                                  disabled={pending}
                                  aria-label={`Couper la carte n° ${c.serial}`}
                                  onClick={() =>
                                    ask({ kind: 'cut-card', legendary: l, serial: c.serial })
                                  }
                                >
                                  Couper
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>

      <Modal
        open={asked !== null}
        onOpenChange={(open) => (open ? null : setAsked(null))}
        crumbs={`Cartes · ${asked?.legendary.name ?? ''}`}
        title={
          asked?.kind === 'create'
            ? 'Créer les cartes ?'
            : asked?.kind === 'cut-lot'
              ? 'Couper tout le lot ?'
              : `Couper la carte n° ${asked?.kind === 'cut-card' ? asked.serial : ''} ?`
        }
        footer={
          <>
            <button type="button" className="admin-btn admin-btn-sm" onClick={() => setAsked(null)}>
              Annuler
            </button>
            <button
              type="button"
              className={`admin-btn admin-btn-sm ${asked?.kind === 'create' ? 'admin-btn-primary' : 'admin-btn-danger'}`}
              disabled={pending || (asked?.kind !== 'create' && reason.trim() === '')}
              onClick={confirm}
            >
              {asked?.kind === 'create' ? 'Créer' : 'Couper'}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-[14px]">
          {asked?.kind === 'create' ? (
            <p>
              {cards(asked.legendary.cards)} sur {asked.legendary.total} exemplaires, du n°&nbsp;
              {firstCardSerial(asked.legendary)} au n°&nbsp;{asked.legendary.total}. Ensuite, le
              jour et le tirage de cette légendaire ne changent plus : les numéros seront sur le
              papier.
            </p>
          ) : (
            <p>
              {asked?.kind === 'cut-lot'
                ? 'Les cartes pas encore utilisées ne donneront plus rien, et leurs numéros ne reviendront pas : on ne peut pas refaire de cartes pour ce jour. Les vignettes déjà données restent.'
                : 'Elle ne donnera plus rien, et son numéro ne reviendra pas.'}
            </p>
          )}
          {asked && asked.kind !== 'create' ? (
            <label className="flex flex-col gap-1.5 text-[12px] font-medium">
              <span className="flex items-baseline justify-between gap-3">
                Pourquoi ?
                <span className="font-mono text-[11px] text-admin-muted">
                  {reason.trim().length}/{CODE_REASON_MAX}
                </span>
              </span>
              <input
                className="admin-input"
                maxLength={CODE_REASON_MAX}
                value={reason}
                placeholder="Carton perdu pendant le transport"
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          ) : null}
          {error ? (
            <p role="alert" className="text-[13px] text-bento-red">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
    </section>
  );
}
