/**
 * Le tampon d'invité, collé au pseudo. Chantier 35, D5, D21 et D24.
 *
 * Le sceau dentelé de l'icône `seal-check`, rouge Bento, contour encre, la
 * coche en crème, à plat et penché : la marque « collée à la main » de Bento
 * Pop, sans copier la coche bleue d'Instagram. Il dit que le compte est passé
 * dans l'émission, réclamé ou non.
 *
 * Un clic ouvre une bulle par l'attribut `popover` du HTML, sans script ni
 * bibliothèque : la page reste un composant serveur. Un navigateur qui ne le
 * connaît pas montre le tampon sans bulle, et le lecteur d'écran lit
 * « Invité de Bento Pop » dans tous les cas.
 */

/** Le contour du sceau, repris de `seal-check` (Phosphor, plein), sans sa coche. */
export const SEAL_PATH =
  'M225.86,102.82c-3.77-3.94-7.67-8-9.14-11.57-1.36-3.27-1.44-8.69-1.52-13.94-.15-9.76-.31-20.82-8-28.51s-18.75-7.85-28.51-8c-5.25-.08-10.67-.16-13.94-1.52-3.56-1.47-7.63-5.37-11.57-9.14C146.28,23.51,138.44,16,128,16s-18.27,7.51-25.18,14.14c-3.94,3.77-8,7.67-11.57,9.14C88,40.64,82.56,40.72,77.31,40.8c-9.76.15-20.82.31-28.51,8S41,67.55,40.8,77.31c-.08,5.25-.16,10.67-1.52,13.94-1.47,3.56-5.37,7.63-9.14,11.57C23.51,109.72,16,117.56,16,128s7.51,18.27,14.14,25.18c3.77,3.94,7.67,8,9.14,11.57,1.36,3.27,1.44,8.69,1.52,13.94.15,9.76.31,20.82,8,28.51s18.75,7.85,28.51,8c5.25.08,10.67.16,13.94,1.52,3.56,1.47,7.63,5.37,11.57,9.14C109.72,232.49,117.56,240,128,240s18.27-7.51,25.18-14.14c3.94-3.77,8-7.67,11.57-9.14,3.27-1.36,8.69-1.44,13.94-1.52,9.76-.15,20.82-.31,28.51-8s7.85-18.75,8-28.51c.08-5.25.16-10.67,1.52-13.94,1.47-3.56,5.37-7.63,9.14-11.57C232.49,146.28,240,138.44,240,128S232.49,109.73,225.86,102.82Z';

/** La coche, au tracé de celle de `seal-check`. */
export const CHECK_POINTS = '88,136 112,160 168,104';

/** Le dessin seul, partagé avec l'image de partage. */
export function GuestStampMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" className={className} aria-hidden focusable="false">
      <path d={SEAL_PATH} fill="var(--bento-red)" stroke="var(--bento-ink)" strokeWidth={18} strokeLinejoin="round" />
      <polyline
        points={CHECK_POINTS}
        fill="none"
        stroke="var(--bento-cream)"
        strokeWidth={24}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** L'identifiant de la bulle : un seul tampon par page, celui du compte. */
const BUBBLE_ID = 'tampon-invite';

/** Le bouton, à poser dans la ligne du pseudo. */
export function GuestStampButton() {
  return (
    <button
      type="button"
      popoverTarget={BUBBLE_ID}
      aria-label="Invité de Bento Pop"
      className="ml-[0.2em] inline-flex h-[0.8em] w-[0.8em] -rotate-6 cursor-pointer items-center justify-center align-[-0.06em] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-bento-ink"
    >
      <GuestStampMark className="h-full w-full" />
    </button>
  );
}

/**
 * La bulle, hors du titre : un `<div>` n'a pas sa place dans un `<h1>`. Le
 * navigateur la pose au-dessus de tout et la ferme d'un clic à côté ou par
 * Échap (`popover="auto"`).
 */
export function GuestStampBubble({ pseudo, composedByTeam }: { pseudo: string; composedByTeam: boolean }) {
  return (
    <div
      id={BUBBLE_ID}
      popover="auto"
      className="m-auto w-[min(88vw,320px)] rounded-[22px] border-[4px] border-bento-ink bg-bento-cream p-5 text-left text-bento-ink shadow-stamp backdrop:bg-bento-ink/40"
    >
      <GuestStampMark className="h-10 w-10 -rotate-6" />
      <p className="font-display mt-3 text-[20px] leading-tight">Invité de Bento Pop</p>
      <p className="mt-2 text-[15px] leading-[1.5]">
        {/* « Le compte » porte l'accord : « passé » reste juste pour une
            invitée comme pour un invité. */}
        Le compte @{pseudo} est passé dans l&apos;émission.
        {composedByTeam ? <> Son bento a été composé par l&apos;équipe.</> : null}
      </p>
      <button
        type="button"
        popoverTarget={BUBBLE_ID}
        popoverTargetAction="hide"
        className="mt-4 rounded-full border-[3px] border-bento-ink bg-bento-yellow px-4 py-1.5 text-[14px] font-bold"
      >
        Fermer
      </button>
    </div>
  );
}
