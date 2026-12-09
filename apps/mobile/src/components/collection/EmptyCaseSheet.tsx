import { View } from 'react-native';
import { RarityPill, Sheet, StatusPill, Text, Vignette, useTheme } from '@/design';
import { seriesNumberLine, type AlbumCase } from '@/lib/collection';

/** La vignette de la feuille, en taille M : la provenance s'y imprime. */
const SHEET_VIGNETTE_WIDTH = 140;

/** « Pas encore obtenue », la pastille d'une case vide. */
export const NOT_YET_OWNED = 'Pas encore obtenue';

/** Une case vide qu'on touche, avec sa série. */
export type EmptyCase = { case: AlbumCase; series: { name: string; size: number } };

/**
 * La feuille d'une case vide (chantier 43, lot 5, v07) : la silhouette, son
 * nom, « Les Popys · n° 6 sur 9 », « Pas encore obtenue », sa rareté, et
 * comment l'obtenir, la provenance écrite au back-office. Les chances et
 * « Ce que contient une capsule » viennent avec les capsules (D22).
 */
export function EmptyCaseSheet({
  shown,
  visible,
  onClose,
  onHidden,
}: {
  shown: EmptyCase | null;
  visible: boolean;
  onClose: () => void;
  onHidden?: () => void;
}) {
  const { colors } = useTheme();
  const vignette = shown?.case.vignette;
  return (
    <Sheet visible={visible} onClose={onClose} onHidden={onHidden}>
      {vignette && shown ? (
        <View style={{ alignItems: 'center', gap: 14, paddingBottom: 8 }}>
          <Vignette
            vignette={vignette}
            series={shown.series}
            width={SHEET_VIGNETTE_WIDTH}
            size="m"
            empty
            hidden
          />
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text variant="title-2" accessibilityRole="header" style={{ textAlign: 'center' }}>
              {vignette.name}
            </Text>
            <Text variant="body" color="text-secondary" style={{ textAlign: 'center' }}>
              {seriesNumberLine(shown.series.name, vignette.number, shown.series.size)}
            </Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <StatusPill label={NOT_YET_OWNED} tone="pending" />
            <RarityPill rarity={vignette.rarity} />
          </View>
          <View
            style={{
              alignSelf: 'stretch',
              gap: 6,
              padding: 16,
              borderRadius: 20,
              backgroundColor: colors['bg-sunken'],
            }}
          >
            <Text variant="label-l" accessibilityRole="header">
              Comment l’obtenir
            </Text>
            <Text variant="body">
              {vignette.provenance ?? 'L’équipe dira bientôt comment l’obtenir.'}
            </Text>
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
