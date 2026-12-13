'use client';

import { useEffect, useRef, useState } from 'react';

type CopyState = 'idle' | 'copied' | 'failed';

/**
 * Copie le code : le presse-papiers du navigateur, sinon l'ancienne copie
 * d'une sélection, que les navigateurs intégrés (Instagram, Messenger)
 * laissent souvent passer quand ils refusent le premier.
 */
async function writeCode(code: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(code);
      return true;
    }
  } catch {
    // On tente la copie d'une sélection.
  }
  const field = document.createElement('textarea');
  field.value = code;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

/**
 * « Copier le code », chantier 48 (w03) : le code sans tiret, tel que l'app
 * l'attend. Le bouton dit « Code copié » à l'écran, et une zone polie, muette
 * à l'écran, le dit au lecteur d'écran. Sans presse-papiers (navigateur intégré, page pas
 * sûre), la phrase dit de le recopier : le code reste écrit en grand juste
 * au-dessus.
 */
export function CopyCodeButton({ code }: { code: string }) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    setState((await writeCode(code)) ? 'copied' : 'failed');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 4000);
  };

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={copy}
        className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-[3px] border-solid border-bento-ink bg-bento-cream px-5 font-display-sm text-[14px] tracking-[0.06em] text-bento-ink shadow-[0_4px_0_var(--bento-ink)] transition-transform active:translate-y-[2px] active:shadow-[0_2px_0_var(--bento-ink)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-bento-ink"
      >
        <svg
          viewBox="0 0 256 256"
          aria-hidden
          focusable="false"
          className="h-[18px] w-[18px]"
          fill="currentColor"
        >
          <path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z" />
        </svg>
        {state === 'copied' ? 'Code copié' : 'Copier le code'}
      </button>
      <p
        aria-live="polite"
        className={state === 'failed' ? 'mt-2 text-[13px] text-bento-ink/70' : 'sr-only'}
      >
        {state === 'copied'
          ? 'Code copié.'
          : state === 'failed'
            ? 'Copie impossible : recopie le code à la main.'
            : ''}
      </p>
    </div>
  );
}
