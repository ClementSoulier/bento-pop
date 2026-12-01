import { GuestStampSheet } from './GuestStampSheet';
import { useGuestSheet } from './guest-sheet';

/** Monte la feuille du tampon d'invité à la racine, comme les autres hôtes. */
export function GuestStampHost() {
  const { visible, pseudo, composedByTeam, close } = useGuestSheet();
  return <GuestStampSheet visible={visible} pseudo={pseudo} composedByTeam={composedByTeam} onClose={close} />;
}
