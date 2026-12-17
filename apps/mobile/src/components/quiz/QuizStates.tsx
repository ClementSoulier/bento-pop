import { View } from 'react-native';
import { EmptyState, Skeleton } from '@/design';

/**
 * Ce que disent les pages des quiz quand elles n'ont rien à montrer : elles se
 * chargent, elles n'ont pas pu se charger, ou les quiz sont en pause, éteints dans
 * la base pendant que la page était ouverte.
 */
export function QuizLoading({ side }: { side: number }) {
  return (
    <View style={{ paddingTop: 6, paddingHorizontal: side }}>
      <Skeleton kind="list" rows={4} />
    </View>
  );
}

export function QuizFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ paddingTop: 48 }}>
      <EmptyState
        mood="gene"
        message="On n’arrive pas à charger les quiz. Vérifie ta connexion et réessaie."
        action="Réessayer"
        actionVariant="secondary"
        onAction={onRetry}
      />
    </View>
  );
}

export function QuizPaused() {
  return (
    <View style={{ paddingTop: 48 }}>
      <EmptyState
        mood="content"
        title="Les quiz font une pause"
        message="Tes étapes finies sont gardées. Reviens bientôt."
      />
    </View>
  );
}
