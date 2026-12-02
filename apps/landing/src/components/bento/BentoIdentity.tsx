import Image from 'next/image';
import {
  SOCIAL_LABELS,
  SOCIAL_NETWORKS,
  followSegment,
  socialProfileUrl,
} from '@bento-pop/supabase-mobile/bento';
import { popyFor } from '@/lib/bento/popy';
import { formatVisits } from '@/lib/bento/visits';
import { GuestStampBubble, GuestStampButton } from './GuestStamp';

/**
 * En-tête d'identité : avatar Popy, pseudo, nom affiché, date de
 * publication, compteur de visites, nombres d'abonnés (chantier 23, D16),
 * réseaux (chantier 25, D15), et le cas échéant la distinction « à la une »
 * et le tampon d'invité (chantier 35, D24).
 *
 * Le pseudo porte le `<h1>` de la page. Un seul par document, et il dit
 * exactement ce que le visiteur est venu voir.
 */
export function BentoIdentity({
  pseudo,
  avatar = null,
  displayName,
  publishedAt,
  isFeatured = false,
  isGuest = false,
  guestBadge = false,
  subtitle,
  visits = null,
  follows = null,
  links = null,
}: {
  pseudo: string;
  /** Le Popy choisi, ou `null` pour celui du pseudo. Chantier 21 (D7). */
  avatar?: string | null;
  displayName?: string | null;
  publishedAt?: string;
  isFeatured?: boolean;
  /** Bento composé par l'équipe pour un créateur invité. */
  isGuest?: boolean;
  /**
   * Le tampon d'invité, collé au pseudo, chantier 35 (D5, D24) : le compte
   * est passé dans l'émission. Il reste après la réclamation, quand la
   * pastille « Invité » s'efface.
   */
  guestBadge?: boolean;
  /** Remplace la ligne de date, pour l'état « pas encore terminé ». */
  subtitle?: string;
  /**
   * Le compteur de visites, affiché même à zéro (D7 du chantier 8). `null`
   * ou absent : rien, que le propriétaire le masque ou que le bento ne soit
   * pas en ligne.
   */
  visits?: number | null;
  /**
   * Les abonnés et les abonnements, chantier 23 (D16) : le nombre d'abonnés
   * dès le premier, à défaut celui des abonnements, comme dans l'app. `null`
   * ou sans nombre : rien, la ligne reste celle d'avant.
   */
  follows?: { followers: number; following: number } | null;
  /**
   * Ses réseaux, chantier 25 (D15) : la base ne les rend que s'il les montre.
   * `null` : rien, la page reste celle d'avant.
   */
  links?: { instagram: string | null; tiktok: string | null } | null;
}) {
  const popy = popyFor(pseudo, avatar);
  const segment = followSegment(follows);
  const networks = SOCIAL_NETWORKS.flatMap((network) => {
    const handle = links?.[network];
    return handle ? [{ network, handle }] : [];
  });

  return (
    <div className="flex flex-col items-center text-center [container-type:inline-size] lg:items-start lg:text-left">
      <div className="relative">
        {/* Le Popy est inséré dans le cercle plutôt que collé au bord :
            les visuels remplissent tout leur cadre, et sans cette marge le
            masque rond leur coupe le haut de la tête. L'app applique le
            même retrait (image de 110 dans un cercle de 130). */}
        <span className="flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-full border-[4px] border-bento-ink bg-white shadow-stamp">
          <Image src={popy} alt="" width={64} height={64} priority className="h-16 w-16 object-contain" />
        </span>
        {/* Une seule pastille, et « invité » l'emporte : c'est la seule
            information que le lecteur ne peut déduire de rien d'autre, alors
            que « à la une » est un avis qui se devine. Même arbitrage que
            l'étiquette du fil, cf. `components/feed/ribbon.ts`.
            Le libellé est porté par du texte, pas seulement par le
            pictogramme et sa couleur : une information ne doit jamais
            dépendre de la seule couleur. */}
        {isGuest ? (
          <span className="absolute -bottom-1 -right-1 inline-flex items-center gap-1 rounded-full border-[2.5px] border-bento-ink bg-bento-ink px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-bento-yellow">
            <span aria-hidden>◆</span> Invité
          </span>
        ) : isFeatured ? (
          <span className="absolute -bottom-1 -right-1 inline-flex items-center gap-1 rounded-full border-[2.5px] border-bento-ink bg-bento-red px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-bento-cream">
            <span aria-hidden>★</span> À la une
          </span>
        ) : null}
      </div>

      <h1
        className="font-display mt-4 text-[clamp(30px,7vw,44px)] text-bento-ink"
        style={guestBadge ? { fontSize: stampedTitleSize(pseudo) } : undefined}
      >
        @{pseudo}
        {guestBadge ? <GuestStampButton /> : null}
      </h1>
      {guestBadge ? <GuestStampBubble pseudo={pseudo} composedByTeam={isGuest} /> : null}

      <p className="mt-1 text-[14px] leading-[1.5] text-bento-ink/70">
        {displayName ? <span className="font-semibold">{displayName}</span> : null}
        {displayName && (subtitle || publishedAt) ? ' · ' : null}
        {subtitle ??
          (publishedAt ? (
            <>
              publié le{' '}
              <time dateTime={publishedAt}>{formatPublishedDate(publishedAt)}</time>
            </>
          ) : null)}
        {visits !== null ? (
          <>
            {displayName || subtitle || publishedAt ? ' · ' : null}
            <span className="whitespace-nowrap">{formatVisits(visits)}</span>
          </>
        ) : null}
        {segment ? (
          <>
            {displayName || subtitle || publishedAt || visits !== null ? ' · ' : null}
            <span className="whitespace-nowrap">{segment}</span>
          </>
        ) : null}
      </p>

      {/* Les liens d'un pseudo saisi, jamais vérifié (D6) : `nofollow` et
          `ugc`, comme tout lien écrit par un utilisateur. */}
      {networks.length > 0 ? (
        <p className="mt-1 text-[14px] leading-[1.5] text-bento-ink/70">
          {networks.map(({ network, handle }, i) => (
            <span key={network} className="whitespace-nowrap">
              {i > 0 ? ' · ' : null}
              {SOCIAL_LABELS[network]}{' '}
              <a
                href={socialProfileUrl(network, handle)}
                target="_blank"
                rel="nofollow noopener noreferrer ugc"
                className="font-semibold text-bento-ink underline decoration-2 underline-offset-2"
              >
                @{handle}
              </a>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

/**
 * La taille du titre d'un compte qui porte le tampon (chantier 35, D21) : celle
 * de toujours, sauf si le pseudo et son tampon ne tiennent pas sur une ligne,
 * auquel cas le titre rétrécit juste assez. Sans ça, un pseudo long remplit
 * déjà la colonne, et le tampon passerait seul à la ligne.
 *
 * `cqi` : la largeur de la colonne d'identité, déclarée conteneur. Le compte
 * de caractères compte « @ », le pseudo, puis le tampon et son écart pour un
 * peu plus d'un caractère ; 0,7 em est la largeur moyenne mesurée de Gasoek One
 * en capitales (0,66), avec une marge.
 */
export function stampedTitleSize(pseudo: string): string {
  const chars = pseudo.length + 2.2;
  return `min(clamp(30px, 7vw, 44px), calc(100cqi / ${(chars * 0.7).toFixed(2)}))`;
}

/**
 * « 15 mai 2026 ». En UTC pour que le rendu du serveur et celui du client
 * soient identiques : sans fuseau explicite, une page pré-rendue à Paris et
 * réhydratée ailleurs peut afficher deux dates différentes et déclencher
 * une erreur d'hydratation.
 */
export function formatPublishedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
