'use client';

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { clsx } from '@/lib/clsx';
import { chartScale, type Column, type WeekBlock } from '@/lib/frequentation';

/**
 * Le dessin des visites, chantier 56 (D12) : un carré par membre venu, orange
 * s'il a fait quelque chose, gris sinon. Le détail d'une colonne se lit au
 * survol ou au toucher ; le lecteur d'écran a la phrase entière.
 */

const BAR_HEIGHT = 220;

type Tip = { key: string; left: number; top: number };

/**
 * Le détail flotte au-dessus de sa colonne, sans sortir du cadre. À la souris,
 * il part avec elle ; au doigt, il reste jusqu'au toucher suivant.
 */
function useTip() {
  const frame = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const shown = tip !== null;
  useEffect(() => {
    if (!shown) return;
    const away = (e: globalThis.PointerEvent) => {
      if (!frame.current?.contains(e.target as Node)) setTip(null);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [shown]);
  const show = (key: string, column: HTMLElement) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    const c = column.getBoundingClientRect();
    const half = Math.min(130, box.width / 2);
    const center = c.left + c.width / 2 - box.left;
    setTip({
      key,
      left: Math.max(half, Math.min(box.width - half, center)),
      top: c.top - box.top,
    });
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') setTip(null);
  };
  return { frame, tip, show, leave, hide: () => setTip(null) };
}

function TipBox({ tip, columns }: { tip: Tip | null; columns: Column[] }) {
  const column = tip ? columns.find((c) => c.key === tip.key) : undefined;
  if (!tip || !column) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 w-max max-w-[260px] -translate-x-1/2 -translate-y-full rounded-lg bg-admin-ink px-3 py-2 text-[12px] leading-snug text-bento-cream"
      style={{ left: tip.left, top: tip.top - 6 }}
    >
      <strong className="block font-semibold">{column.title}</strong>
      {column.lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </div>
  );
}

type ColumnProps = {
  column: Column;
  scale: { squares: boolean; max: number };
  /** Le nombre au-dessus : toujours sur les barres et les semaines. */
  numbered: boolean;
  active: boolean;
  onShow: (key: string, column: HTMLElement) => void;
  onLeave: (e: PointerEvent) => void;
};

function ChartColumn({ column, scale, numbered, active, onShow, onLeave }: ColumnProps) {
  if (column.future) return <li aria-hidden className="min-w-0 flex-1" />;
  const { came, acted } = column;
  const label = `${column.title} : ${column.lines.join(', ')}.`;
  return (
    <li
      className={clsx(
        'relative flex min-w-0 flex-1 flex-col items-center justify-end gap-[2px] rounded-t-md',
        active && 'bg-admin-bg',
      )}
      onPointerEnter={(e) => onShow(column.key, e.currentTarget)}
      onPointerLeave={onLeave}
    >
      <span className="sr-only">{label}</span>
      {numbered && came > 0 ? (
        <span aria-hidden className="text-[11px] font-semibold tabular-nums text-admin-ink-2">
          {came}
        </span>
      ) : null}
      {scale.squares
        ? Array.from({ length: came }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className={clsx(
                'aspect-square w-[14px] max-w-full rounded-[3.5px]',
                i < came - acted ? 'bg-admin-muted-2' : 'bg-admin-data',
              )}
            />
          ))
        : [
            { key: 'idle', n: came - acted, color: 'bg-admin-muted-2' },
            { key: 'acted', n: acted, color: 'bg-admin-data' },
          ]
            .filter((part) => part.n > 0)
            .map((part, i) => (
              <span
                key={part.key}
                aria-hidden
                className={clsx('w-[14px] max-w-full', i === 0 && 'rounded-t-[3.5px]', part.color)}
                style={{ height: Math.max(2, (part.n / scale.max) * BAR_HEIGHT) }}
              />
            ))}
    </li>
  );
}

/** Le plancher des colonnes : la hauteur de la plus haute, la même pour toutes. */
function plotHeight(scale: { squares: boolean; max: number }, numbered: boolean): number {
  const body = scale.squares ? Math.max(4, scale.max) * 16 : BAR_HEIGHT + 4;
  return body + (numbered ? 20 : 4);
}

/** Cinq semaines, jour par jour ; au téléphone, les deux dernières. */
export function DaysChart({ weeks }: { weeks: WeekBlock[] }) {
  const { frame, tip, show, leave } = useTip();
  const columns = weeks.flatMap((w) => w.days);
  const scale = chartScale(columns);
  const numbered = !scale.squares;
  return (
    <div ref={frame} className="relative flex gap-3 sm:gap-4">
      {weeks.map((week, i) => (
        <section
          key={week.monday}
          className={clsx(
            'min-w-0 flex-1 flex-col',
            i < weeks.length - 2 ? 'hidden sm:flex' : 'flex',
          )}
        >
          <header className="mb-3 flex-1 text-[12px] leading-[1.35] text-admin-muted">
            <p className="flex flex-wrap items-baseline gap-x-2 text-admin-ink-2">
              <strong className="text-[14px] font-semibold text-admin-ink">{week.members}</strong>
              {week.newcomers}
            </p>
            <p>{week.label}</p>
            <p>{week.visits}</p>
          </header>
          <ol
            className="flex border-b border-admin-border pb-[2px]"
            style={{ height: plotHeight(scale, numbered) }}
          >
            {week.days.map((day) => (
              <ChartColumn
                key={day.key}
                column={day}
                scale={scale}
                numbered={numbered}
                active={tip?.key === day.key}
                onShow={show}
                onLeave={leave}
              />
            ))}
          </ol>
          <div aria-hidden className="mt-1.5 flex text-[11px] text-admin-muted">
            {week.days.map((day) => (
              <span key={day.key} className="min-w-0 flex-1 text-center">
                {day.future ? '' : day.tick}
              </span>
            ))}
          </div>
        </section>
      ))}
      <TipBox tip={tip} columns={columns} />
    </div>
  );
}

/** Trois mois ou tout, semaine par semaine ; la plus récente est à l'écran. */
export function WeeksChart({ columns }: { columns: Column[] }) {
  const { frame, tip, show, leave, hide } = useTip();
  const scroller = useRef<HTMLDivElement>(null);
  const scale = chartScale(columns);
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [columns.length]);
  return (
    <div ref={frame} className="relative">
      <div ref={scroller} className="overflow-x-auto overflow-y-hidden pb-1" onScroll={hide}>
        <div className="w-max min-w-full">
          <ol
            className="flex border-b border-admin-border pb-[2px]"
            style={{ height: plotHeight(scale, true) }}
          >
            {columns.map((column) => (
              <ChartColumn
                key={column.key}
                column={column}
                scale={scale}
                numbered
                active={tip?.key === column.key}
                onShow={show}
                onLeave={leave}
              />
            ))}
          </ol>
          <div aria-hidden className="mt-1.5 flex text-[11px] leading-tight text-admin-muted">
            {columns.map((column) => (
              <span key={column.key} className="w-6 min-w-6 flex-1 text-center">
                {column.tick}
                <span className="block h-4 whitespace-nowrap font-semibold text-admin-ink-2">
                  {column.month}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <TipBox tip={tip} columns={columns} />
    </div>
  );
}
