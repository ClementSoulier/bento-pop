import { useCallback, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useToast } from '@/components/primitives';
import { keptEmail } from '@/lib/account';
import { publicBentoLabel } from '@/lib/share';
import { shareCollectionImage } from '@/lib/share-image';
import { useSession } from '@/state/session';

/**
 * Partager une vignette ou une boîte complète (chantier 43, lot 6, v13) :
 * l'image de `ShareCollectionCard`, rendue hors de l'écran (`OffscreenShare`),
 * ses images préchargées, capturée et confiée à la feuille de partage. Sur le
 * web, ou si l'image ne part pas, une adresse, copiée ou partagée, et un toast
 * (D11 du 32) : celle de la boîte, `box`, si elle est complète (chantier 48,
 * D10), sinon celle du profil. Le site ne montre que la collection d'un
 * compte gardé : les autres partagent leur profil.
 *
 * Seule sa propre collection se partage : l'image dit « dans la collection
 * de @pseudo », et c'est le pseudo de celle ou celui qui partage.
 */
export function useCollectionShare(box: { id: string; name: string } | null = null) {
  const pseudo = useSession((s) => s.profile?.pseudo ?? null);
  const kept = useSession((s) => keptEmail(s.user) !== null);
  const showToast = useToast((s) => s.show);
  const ref = useRef<View>(null);
  const images = useRef<readonly string[]>([]);
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    if (sharing || !pseudo) return;
    setSharing(true);
    try {
      const outcome = await shareCollectionImage(
        pseudo,
        ref,
        [...images.current],
        kept ? box : null,
      );
      if (outcome === 'copied') {
        showToast('Lien copié. Tu peux le coller où tu veux.', { variant: 'neutral' });
      } else if (outcome === 'unsupported') {
        showToast('Partage non supporté sur ce navigateur.', { variant: 'danger' });
      }
    } finally {
      setSharing(false);
    }
  };

  const onImages = useCallback((uris: readonly string[]) => {
    images.current = uris;
  }, []);

  return {
    /** Sans pseudo, rien à écrire sur l'image : pas de bouton. */
    pseudo,
    address: pseudo ? publicBentoLabel(pseudo) : '',
    ref,
    sharing,
    share: () => void share(),
    onImages,
  };
}

/**
 * L'image partagée, rendue HORS de la zone visible par `translateX`, pas par
 * `opacity: 0` : iOS saute le rendu des textes à police custom d'une vue
 * transparente (D14 du 32). Cachée aux lecteurs d'écran : ce n'est pas un
 * élément de la page. Sœur du défilement, jamais dedans.
 */
export function OffscreenShare({ children }: { children: ReactNode }) {
  return (
    <View
      pointerEvents="none"
      collapsable={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: 1080,
        height: 1920,
        transform: [{ translateX: 3000 }],
      }}
    >
      {children}
    </View>
  );
}
