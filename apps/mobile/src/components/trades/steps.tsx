import { View } from 'react-native';
import { EmptyState, Skeleton, Text, VignetteGrid } from '@/design';
import type { MyDouble, Trade } from '@/lib/trades';
import { doubleItem } from './trade-items';

/**
 * Les morceaux que partagent « Proposer un échange » (x02) et l'échange en
 * vrai (x05), chantier 47 : choisir son double, l'attente, la panne.
 */

/** Le refus « déjà en jeu », que la base dirait, avec l'échange qui tient ce double. */
export const inPlay = (held: Trade) => ({
  error: 'in_play' as const,
  tradeId: held.id,
  pseudo: held.other?.pseudo ?? null,
  trade: held,
});

export function GiveStep({
  doubles,
  isLoading,
  isError,
  refetch,
  width,
  selected,
  onSelect,
}: {
  doubles: MyDouble[] | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  width: number;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  if (!doubles) {
    return isError ? (
      <LoadError what="tes doubles" onRetry={refetch} />
    ) : isLoading ? (
      <Wait />
    ) : null;
  }
  if (doubles.length === 0) {
    return (
      <View style={{ paddingTop: 48 }}>
        <EmptyState
          mood="content"
          title="Pas encore de double"
          message="Un double, c’est un deuxième exemplaire de la même vignette. Les capsules en donnent souvent."
        />
      </View>
    );
  }
  return (
    <>
      <Text variant="body-l" color="text-secondary">
        Seulement tes doubles : tu gardes toujours un exemplaire.
      </Text>
      <View style={{ paddingTop: 12 }}>
        <VignetteGrid
          items={doubles.map(doubleItem)}
          width={width}
          selected={selected}
          onPress={onSelect}
        />
      </View>
    </>
  );
}

export const Wait = () => (
  <View style={{ paddingTop: 12 }}>
    <Skeleton kind="list" rows={4} />
  </View>
);

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View style={{ paddingTop: 48 }}>
      <EmptyState
        mood="gene"
        message={`On n’arrive pas à charger ${what}. Vérifie ta connexion et réessaie.`}
        action="Réessayer"
        actionVariant="secondary"
        onAction={onRetry}
      />
    </View>
  );
}
