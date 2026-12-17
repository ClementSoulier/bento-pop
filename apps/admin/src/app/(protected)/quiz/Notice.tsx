import { clsx } from '@/lib/clsx';

export type NoticeContent = { ok: boolean; text: string };

export const NO_ANSWER = 'Le back-office n’a pas répondu. Rien n’a changé : recommence.';

/** Ce qu'un geste vient de faire, lu aussitôt par un lecteur d'écran. */
export function Notice({
  notice,
  onUndo,
  disabled,
  className,
}: {
  notice: NoticeContent | null;
  /** « Annuler » ; absent quand on ne peut pas revenir en arrière. */
  onUndo?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div aria-live="polite">
      {notice ? (
        <div
          className={clsx(
            'flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-[13px]',
            notice.ok ? 'bg-admin-green-soft' : 'bg-admin-red-soft text-bento-red',
            className,
          )}
        >
          <p className="min-w-0 flex-1">{notice.text}</p>
          {onUndo ? (
            <button
              type="button"
              disabled={disabled}
              onClick={onUndo}
              className="-my-1 py-1 font-semibold underline underline-offset-2 disabled:opacity-50"
            >
              Annuler
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
