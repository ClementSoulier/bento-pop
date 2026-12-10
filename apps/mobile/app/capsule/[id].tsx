import { useLocalSearchParams } from 'expo-router';
import { CapsuleOpening } from '@/components/collection/CapsuleOpening';

/** L'ouverture d'une capsule (chantier 44, k03 à k07). */
export default function CapsuleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CapsuleOpening capsuleId={typeof id === 'string' ? id : ''} />;
}
