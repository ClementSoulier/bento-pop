'use client';

import { useEffect, useRef, useState } from 'react';

type TikTokFacadeProps = {
  videoId: string;
  /** Popy affiché tant que la vidéo n'est pas lancée. */
  mascotSrc: string;
};

/**
 * Le short TikTok du héros en façade (audit unslop du 01/12/2026). Tant que le
 * visiteur n'a pas cliqué, rien n'est demandé à TikTok : ni son bandeau de
 * cookies en anglais en pleine case, ni ses traceurs avant tout consentement.
 * Au clic, le lecteur v1 (sans pseudo ni « vidéos similaires », en 9:16) se
 * charge et démarre.
 */
export function TikTokFacade({ videoId, mascotSrc }: TikTokFacadeProps) {
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);

  // Le bouton disparaît au clic : le focus clavier passe au lecteur au lieu de retomber sur la page.
  useEffect(() => {
    if (playing) player.current?.focus();
  }, [playing]);

  if (playing) {
    const params = new URLSearchParams({
      autoplay: '1',
      music_info: '0',
      description: '0',
      rel: '0',
      loop: '1',
      controls: '1',
      progress_bar: '1',
      play_button: '1',
      volume_control: '1',
      fullscreen_button: '1',
    });
    return (
      <iframe
        ref={player}
        src={`https://www.tiktok.com/player/v1/${videoId}?${params.toString()}`}
        title="Short TikTok de Bento Pop"
        allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute inset-0 h-full w-full border-0"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label="Lire le short TikTok (charge le lecteur de TikTok)"
      className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-4"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mascotSrc}
        alt=""
        aria-hidden
        className="h-auto w-3/4 max-w-[140px]"
        style={{ filter: 'drop-shadow(0 3px 0 rgba(0,0,0,0.15))' }}
      />
      <span
        aria-hidden
        className="grid h-16 w-16 place-items-center rounded-full border-[4px] border-bento-ink bg-bento-cream shadow-[0_4px_0_var(--bento-ink)] transition-transform duration-150 group-hover:-translate-y-0.5"
      >
        <span
          className="ml-1 h-0 w-0"
          style={{
            borderLeft: '18px solid var(--bento-ink)',
            borderTop: '12px solid transparent',
            borderBottom: '12px solid transparent',
          }}
        />
      </span>
      <span className="absolute bottom-3.5 left-3.5 inline-block rounded-full bg-bento-ink px-2.5 pt-1 pb-0.5 text-[11px] font-bold uppercase tracking-[0.15em] text-bento-cream">
        Short TikTok
      </span>
    </button>
  );
}
