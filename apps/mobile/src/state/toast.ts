import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import { create } from 'zustand';
import type { PantryColor } from '@/design/brand/Avatar';
import type { Mood } from '@/design/brand/popy-images';
import type { IconName } from '@/design/icons';
import type { ToastTone } from '@/design/overlays/toast-rules';

export type ToastVariant = ToastTone;

type ToastAction = { label: string; onPress: () => void };

/**
 * Un succès débloqué (chantier 42, b05) : sa médaille à la place de l'icône,
 * « Succès débloqué » en sur-titre, son nom pour message ; l'hôte joue avec
 * lui les confettis et le retour de succès, une fois.
 */
export type ToastMedal = { title: string; mood: Mood; color: PantryColor };

/**
 * Une capsule reçue (chantier 44, k01) : la capsule fermée à la place de
 * l'icône, « Une capsule t'attend » en sur-titre, d'où elle vient pour
 * message. Ni confettis ni retour : la fête est à l'ouverture (lot 4).
 */
export type ToastCapsule = { title: string; origin: CapsuleOrigin };

type ToastState = {
  message: string | null;
  variant: ToastVariant;
  /** L'icône que la maquette dessine, quand ce n'est pas celle de la variante. */
  icon: IconName | null;
  action: ToastAction | null;
  /** La durée que l'appel demande ; le guide en fixe le plancher (`toastDuration`). */
  durationMs: number | null;
  /** Le toast d'un succès débloqué, ou `null`. */
  medal: ToastMedal | null;
  /** Le toast d'une capsule reçue, ou `null`. */
  capsule: ToastCapsule | null;
  /** Incrémenté à chaque toast : un nouveau message est un nouveau toast. */
  seq: number;
  show: (
    message: string,
    opts?: {
      variant?: ToastVariant;
      icon?: IconName;
      action?: ToastAction;
      durationMs?: number;
      medal?: ToastMedal;
      capsule?: ToastCapsule;
    },
  ) => void;
  hide: () => void;
  /** Retire le toast `seq`, s'il est encore celui qu'on montre. */
  dismiss: (seq: number) => void;
};

/**
 * La file des toasts de l'app : un magasin global, pour en lever un de
 * n'importe où (`useToast().show(...)`), et un seul hôte, `ToastHost`, monté
 * une fois à la racine. Une file d'un seul : le suivant remplace le précédent.
 *
 * Sa forme n'a pas changé au chantier 31, qui a refait l'hôte au design (D7) :
 * les trente appels de l'app restent tels quels, l'icône en plus.
 */
export const useToast = create<ToastState>((set, get) => ({
  message: null,
  variant: 'neutral',
  icon: null,
  action: null,
  durationMs: null,
  medal: null,
  capsule: null,
  seq: 0,
  show: (message, opts) =>
    set({
      message,
      variant: opts?.variant ?? 'neutral',
      icon: opts?.icon ?? null,
      action: opts?.action ?? null,
      durationMs: opts?.durationMs ?? null,
      medal: opts?.medal ?? null,
      capsule: opts?.capsule ?? null,
      seq: get().seq + 1,
    }),
  hide: () => set({ message: null, action: null, medal: null, capsule: null }),
  dismiss: (seq) => {
    if (get().seq === seq) set({ message: null, action: null, medal: null, capsule: null });
  },
}));
