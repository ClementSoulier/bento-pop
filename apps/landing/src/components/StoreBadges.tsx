import Image from 'next/image';
import appStoreBadge from '@bento-pop/brand/assets/stores/app-store-fr.svg';
import googlePlayBadge from '@bento-pop/brand/assets/stores/google-play-fr.svg';
import { appWebUrl } from '@/lib/bento/app-web';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/bento/stores';
import type { StoreChoice } from '@/lib/vignette/page';

/**
 * Les badges officiels de l'App Store et de Google Play (D42 de la roadmap de
 * la collection), en français, pris sur les sites d'Apple et de Google le
 * 14 décembre 2026 et posés tels quels.
 *
 * Leurs règles, à garder en tête avant d'y toucher :
 *
 * - Apple d'abord, en noir, 40 px de haut au moins ; Google à la même hauteur
 *   ou plus grand ;
 * - un quart de leur hauteur de vide autour ;
 * - ni ombre, ni rotation, ni animation, ni couleur à nous : pas le relief des
 *   autres boutons du site ;
 * - la mention des marques, une fois par page : `StoreTrademarks`.
 *
 * Côte à côte à 40 px, ils tiennent au pixel près dans la carte « Compose le
 * tien » d'un écran de 360 points ; en dessous, ils s'empilent. Seul, sur un
 * téléphone, le badge a la place d'être plus grand.
 */
export function StoreBadges({ stores = 'both' }: { stores?: StoreChoice }) {
  const size = stores === 'both' ? 'h-10 w-auto min-[430px]:h-12' : 'h-12 w-auto';
  return (
    <div className="flex flex-wrap gap-2.5 pt-1 min-[430px]:gap-3">
      {stores !== 'android' ? (
        <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
          <Image src={appStoreBadge} alt="Télécharger dans l’App Store" className={size} />
        </a>
      ) : null}
      {stores !== 'ios' ? (
        <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
          <Image src={googlePlayBadge} alt="Disponible sur Google Play" className={size} />
        </a>
      ) : null}
    </div>
  );
}

/**
 * Sous les badges, sur les pages des bentos : composer sans rien installer, dans
 * l'app web (chantier 51, D4). Rien tant qu'elle n'est pas en ligne (`APP_WEB_URL`).
 */
export function AppWebLink() {
  const url = appWebUrl();
  if (!url) return null;
  return (
    <p className="mt-3 text-[14px] leading-[1.5] text-bento-ink/80">
      Pas de téléphone sous la main ?{' '}
      <a
        href={`${url}/`}
        className="font-semibold text-bento-ink underline underline-offset-[3px] hover:text-bento-ink/80"
      >
        Compose dans ton navigateur
      </a>
    </p>
  );
}

/**
 * La mention des marques, en bas de toute page qui montre un badge : celle de
 * Google sort de son générateur, celle d'Apple suit le modèle de ses règles.
 */
export function StoreTrademarks() {
  return (
    <p className="mx-auto mt-10 max-w-[560px] text-balance text-center text-[12px] leading-[1.5] text-bento-ink/70">
      Apple et le logo Apple sont des marques d’Apple Inc., déposées aux États-Unis et dans d’autres
      pays. App Store est une marque de service d’Apple Inc. Google Play est une marque de Google
      LLC.
    </p>
  );
}
