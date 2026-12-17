'use client';

import { useState, useTransition } from 'react';
import type { StreakOverview } from '@bento-pop/supabase-mobile/types';
import { Modal } from '@/components/Modal';
import { dayTitle, isDay } from '@/lib/quiz-days';
import {
  PROTECT_REASON_MAX,
  oldestProtectable,
  protectedReason,
  protectedSpan,
} from '@/lib/streaks';
import { protectDayAction } from './actions';

/**
 * Les journées qui ne coûtent rien à personne (59, D4) : celles où
 * l'interrupteur a bougé, protégées par la base, et celles de l'équipe après une
 * panne. Rien ne retire une protection : les séries rendues ne se reprennent pas.
 */
export function ProtectedDays({
  today,
  spans,
}: {
  today: string;
  spans: StreakOverview['protected'];
}) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  return (
    <section className="admin-card overflow-hidden pb-1">
      <header className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 pb-2 pt-3.5">
        <div className="min-w-0 flex-1 basis-[280px]">
          <h2 className="text-[16px] font-semibold">Les journées protégées</h2>
          <p className="max-w-[75ch] text-[12.5px] text-admin-muted">
            Ces jours-là, ne pas jouer n’arrête aucune série et ne dépense aucun joker. Ceux qui ont
            joué gardent leur jour.
          </p>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-sm"
          onClick={() => {
            setDone(null);
            setOpen(true);
          }}
        >
          Protéger une journée
        </button>
      </header>
      <p role="status" className="px-4 text-[13px] text-admin-green empty:hidden">
        {done}
      </p>
      {spans.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-admin-muted">Aucune pour l’instant.</p>
      ) : (
        <ul className="divide-y divide-admin-border text-[13px]">
          {spans.map((span) => (
            <li
              key={`${span.first_day}/${span.last_day}/${span.reason}`}
              className="flex flex-wrap gap-x-4 gap-y-0.5 px-4 py-2.5"
            >
              <span className="basis-[210px] font-semibold">{protectedSpan(span, today)}</span>
              <span className="min-w-0 flex-1 basis-[220px] break-words text-admin-ink-2">
                {protectedReason(span)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <ProtectDialog
          today={today}
          onClose={() => setOpen(false)}
          onDone={(day) => {
            setOpen(false);
            setDone(`${dayTitle(day)} est protégé. Les séries sont rendues.`);
          }}
        />
      ) : null}
    </section>
  );
}

function ProtectDialog({
  today,
  onClose,
  onDone,
}: {
  today: string;
  onClose: () => void;
  onDone: (day: string) => void;
}) {
  const [day, setDay] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = isDay(day) && reason.trim() !== '';

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const res = await protectDayAction({ day, reason: reason.trim() }).catch(() => null);
      if (res?.ok) onDone(day);
      else setError(res?.error ?? 'Le back-office n’a pas répondu. Recommence.');
    });
  };

  return (
    <Modal
      open
      onOpenChange={(next) => (next ? null : onClose())}
      crumbs="Quiz · séries"
      title="Protéger une journée"
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-sm" onClick={onClose}>
            Revenir
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary admin-btn-sm"
            disabled={!ready || pending}
            onClick={submit}
          >
            {isDay(day) ? `Protéger le ${dayTitle(day).toLowerCase()}` : 'Protéger'}
          </button>
        </>
      }
    >
      <p className="text-[14px]">
        Pour une panne : ceux qui n’ont pas pu jouer ce jour-là retrouvent leur série, et leur joker
        s’il a servi. Cela ne s’annule pas.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          La journée
          <input
            type="date"
            className="admin-input font-normal"
            value={day}
            min={oldestProtectable(today)}
            max={today}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          La raison
          <input
            type="text"
            className="admin-input font-normal"
            placeholder="Le quiz ne s’ouvrait plus le soir"
            value={reason}
            maxLength={PROTECT_REASON_MAX}
            onChange={(e) => setReason(e.target.value)}
          />
          <span className="font-normal text-admin-muted">Pour l’équipe seulement.</span>
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
