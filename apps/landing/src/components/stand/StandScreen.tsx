'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { qrPath } from '@bento-pop/ui/qr';
import { SmartImage } from '@/components/SmartImage';
import { popyImage } from '@/lib/bento/popy';
import {
  LOST_AFTER_MS,
  LOST_TEXT,
  REVOKED_MESSAGE,
  STAND_LINK,
  TOKEN_SECONDS,
  countdownText,
  nextPollDelay,
  remainingText,
  standMessage,
  type StandView,
} from '@/lib/stand/screen';
import styles from './StandScreen.module.css';

/** Au-delà, une demande est perdue : on la refait. */
const REQUEST_MS = 5000;
/** Le curseur et le bouton « Plein écran » s'effacent après ce repos. */
const IDLE_MS = 3000;

type Heard = {
  readonly view: StandView;
  /** L'heure de la réponse, en millisecondes de l'appareil. */
  readonly at: number;
};

/**
 * L'état de l'écran, redemandé sans fin. Une tablette qui se réveille
 * redemande aussitôt : son heure a avancé pendant la veille, le QR d'avant
 * est donc déjà retiré.
 */
function useStand(standKey: string, initial: StandView | null) {
  const [heard, setHeard] = useState<Heard | null>(null);
  const [revoked, setRevoked] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;

    const ask = async () => {
      if (stopped || running) return;
      running = true;
      clearTimeout(timer);
      let view: StandView | null = null;
      try {
        const res = await fetch(`/stand/${standKey}/etat`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_MS),
        });
        if (stopped) return;
        if (res.ok) view = (await res.json()) as StandView;
        if (res.ok || res.status === 404) setRevoked(res.status === 404);
      } catch {
        // Pas de réseau : l'écran le dira de lui-même, au bout de huit secondes.
      } finally {
        running = false;
      }
      if (stopped) return;
      if (view) {
        const at = Date.now();
        setHeard({ view, at });
        setNow(at);
      }
      timer = setTimeout(() => void ask(), nextPollDelay(view));
    };

    const wake = () => {
      if (document.visibilityState === 'visible') void ask();
    };
    void ask();
    const tick = setInterval(() => setNow(Date.now()), 250);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    };
  }, [standKey]);

  // Le premier rendu, celui du serveur : sans l'heure de l'appareil, le QR
  // attend la première réponse, une fraction de seconde plus tard.
  if (!heard) return { view: initial, secondsLeft: 0, lost: false, waiting: true, revoked };
  const elapsed = now - heard.at;
  return {
    view: heard.view,
    secondsLeft: Math.max(0, heard.view.secondsLeft - elapsed / 1000),
    // Une horloge remise à l'heure en arrière compte aussi comme une perte.
    lost: elapsed > LOST_AFTER_MS || elapsed < -LOST_AFTER_MS,
    waiting: false,
    revoked,
  };
}

/** L'écran reste allumé ; le navigateur relâche le verrou quand la page se cache. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const hold = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (stopped) void next.release();
        else lock = next;
      } catch {
        // Batterie faible ou réglage du navigateur : l'écran marche quand même.
      }
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}

/** Le bouton « Plein écran », le temps d'un mouvement de souris ou d'un toucher. */
function useFullscreen() {
  const [awake, setAwake] = useState(false);
  const [full, setFull] = useState(true);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const move = () => {
      setAwake(true);
      clearTimeout(timer);
      timer = setTimeout(() => setAwake(false), IDLE_MS);
    };
    const change = () =>
      setFull(!document.fullscreenEnabled || Boolean(document.fullscreenElement));
    change();
    move();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', move);
    document.addEventListener('fullscreenchange', change);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
      document.removeEventListener('fullscreenchange', change);
    };
  }, []);
  const enter = useCallback(() => {
    document.documentElement.requestFullscreen().catch(() => undefined);
  }, []);
  return { awake, offer: awake && !full, enter };
}

/** Bento Pop, et le salon qui l'accueille : son logo, ou son nom sur une étiquette. */
function Brands({ event, logoUrl }: { event: string | null; logoUrl: string | null }) {
  return (
    <div className={styles.brands}>
      <Image src={logo} alt="Bento Pop" priority className={styles.logo} sizes="420px" />
      {event ? (
        <>
          <svg className={styles.times} viewBox="0 0 20 20" aria-hidden>
            <path d="M4 4 16 16M16 4 4 16" />
          </svg>
          <span className={styles.fair}>
            {logoUrl ? (
              <SmartImage src={logoUrl} alt={event} width={420} height={140} priority />
            ) : (
              event
            )}
          </span>
        </>
      ) : null}
    </div>
  );
}

function Qr({ token, secondsLeft }: { token: string; secondsLeft: number }) {
  const { size, d } = useMemo(() => qrPath(`${STAND_LINK}${token}`), [token]);
  const part = Math.min(1, secondsLeft / TOKEN_SECONDS);
  return (
    <>
      <div className={styles.tile}>
        {/* Une clé par jeton : le nouveau QR arrive en fondu. */}
        <svg
          key={token}
          className={styles.qr}
          viewBox={`0 0 ${size} ${size}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label="Le code à viser avec ton téléphone"
        >
          <path d={d} />
        </svg>
      </div>
      <div className={styles.bar} aria-hidden>
        <span style={{ transform: `scaleX(${part.toFixed(4)})` }} />
      </div>
      <p className={styles.countdown}>{countdownText(secondsLeft)}</p>
    </>
  );
}

export function StandScreen({
  standKey,
  initial,
}: {
  standKey: string;
  initial: StandView | null;
}) {
  const { view, secondsLeft, lost, waiting, revoked } = useStand(standKey, initial);
  const { awake, offer, enter } = useFullscreen();
  useWakeLock();

  const message = revoked ? REVOKED_MESSAGE : view ? standMessage(view) : null;
  const popy = popyImage(message?.popy ?? view?.popy ?? 'content');

  return (
    <main id="main" className={styles.stage} data-awake={awake || undefined}>
      {message ? (
        <div className={styles.message}>
          <Brands event={view?.event ?? null} logoUrl={view?.logoUrl ?? null} />
          <div className={styles.headline}>
            <Image src={popy} alt="" priority className={styles.popy} sizes="320px" />
            <h1 className={styles.title}>{message.title}</h1>
          </div>
          <p className={styles.order}>{message.text}</p>
          {lost && !revoked ? <p className={styles.note}>{LOST_TEXT}</p> : null}
        </div>
      ) : (
        <div className={styles.board}>
          <div className={styles.head}>
            <Brands event={view?.event ?? null} logoUrl={view?.logoUrl ?? null} />
            <div className={styles.headline}>
              <Image src={popy} alt="" priority className={styles.popy} sizes="320px" />
              <h1 className={styles.title}>
                Une
                <br />
                vignette
                <br />
                pour toi
              </h1>
            </div>
          </div>
          <div className={styles.words}>
            <p className={styles.order}>Ouvre l’appareil photo de ton téléphone et vise le code.</p>
            <p className={styles.small}>
              Une légendaire numérotée, offerte. Il te faut l’app{' '}
              <span className={styles.name}>Mon Bento Pop</span> et un compte gardé.
            </p>
          </div>
          <div className={styles.code}>
            {view?.token && !lost && !waiting ? (
              <Qr token={view.token} secondsLeft={secondsLeft} />
            ) : (
              <>
                <div className={styles.tile} data-empty="">
                  {lost || !view ? <p>{LOST_TEXT}</p> : null}
                </div>
                <div className={styles.bar} aria-hidden />
                <p className={styles.countdown}>{'\u00a0'}</p>
              </>
            )}
            <p className={styles.stock}>
              {view && !lost ? remainingText(view.remaining) : '\u00a0'}
            </p>
          </div>
        </div>
      )}
      {offer ? (
        <button type="button" className={styles.full} onClick={enter}>
          Plein écran
        </button>
      ) : null}
    </main>
  );
}
