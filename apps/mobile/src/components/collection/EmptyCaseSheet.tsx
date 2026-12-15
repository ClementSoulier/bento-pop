import { View } from 'react-native';
import {
  Button,
  CapsuleOdds,
  RarityPill,
  Sheet,
  SheetFooter,
  StatusPill,
  Text,
  Vignette,
  onSheet,
  useTheme,
} from '@/design';
import { EMPTY_CASE_IN_CAPSULES, ODDS_LINK, type CapsuleOdd } from '@/lib/capsules';
import type { SeriesEvent } from '@bento-pop/supabase-mobile/bento';
import { episodeCaseHow, episodeCodeEnded } from '@/lib/codes';
import {
  UPCOMING_LABEL,
  seriesNumberLine,
  upcomingCaseHow,
  type AlbumCase,
} from '@/lib/collection';
import { eventCaseHow } from '@/lib/events';

/** La vignette de la feuille, en taille M : la provenance s'y imprime. */
const SHEET_VIGNETTE_WIDTH = 140;

/** « Pas encore obtenue », la pastille d'une case vide. */
export const NOT_YET_OWNED = 'Pas encore obtenue';

/** Une case vide qu'on touche, avec sa série. */
export type EmptyCase = {
  case: AlbumCase;
  /** `event` : le salon de la série (chantier 46). */
  series: { name: string; size: number; event?: SeriesEvent };
};

/**
 * La feuille d'une case vide (chantier 43, lot 5, v07) : la silhouette, son
 * nom, « Les Popys · n° 6 sur 9 », « Pas encore obtenue », sa rareté, et
 * comment l'obtenir, la provenance écrite au back-office.
 *
 * Chantier 44 (v07) : une vignette en jeu dit qu'elle peut sortir d'une
 * capsule, avec les chances, et « Ce que contient une capsule » en pied. La
 * silhouette datée d'une édition à venir (D3) dit « À venir », et quand elle
 * sort.
 *
 * Chantier 45 (v07) : une case d'épisode dit le code dit à l'antenne et
 * jusqu'à quand il marche ; son code ouvert, « J'ai un code » en pied. Celle
 * dont le code n'est pas encore ouvert dit « À venir ».
 *
 * Chantier 46 (e01) : une légendaire de salon dit son jour, le QR de l'écran
 * et les cartes ; après, quand elle se donnait.
 */
export function EmptyCaseSheet({
  shown,
  visible,
  onClose,
  onHidden,
  capsules,
  onCode,
}: {
  shown: EmptyCase | null;
  visible: boolean;
  onClose: () => void;
  onHidden?: () => void;
  /** La vignette peut sortir d'une capsule : ses chances, et le détail. */
  capsules?: { odds: readonly CapsuleOdd[]; onOdds: () => void } | null;
  /** Chantier 45 (v07) : son code d'épisode marche, « J'ai un code ». */
  onCode?: (() => void) | null;
}) {
  const { colors } = onSheet(useTheme());
  const vignette = shown?.case.vignette;
  const now = Date.now();
  const episode = vignette?.episodeCode ?? null;
  const how = !vignette
    ? ''
    : vignette.upcomingAt
      ? upcomingCaseHow(vignette.upcomingAt)
      : episode && !(capsules && episodeCodeEnded(episode, now))
        ? episodeCaseHow(episode, now)
        : capsules
          ? EMPTY_CASE_IN_CAPSULES
          : shown?.series.event && vignette.rarity === 'legendary'
            ? eventCaseHow(vignette, shown.series.event, now)
            : (vignette.provenance ?? 'L’équipe dira bientôt comment l’obtenir.');
  const upcoming = Boolean(vignette?.upcomingAt || episode?.upcoming);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={onHidden}
      footer={
        capsules || onCode ? (
          <SheetFooter>
            {onCode ? (
              <Button block variant="primary" label="J’ai un code" onPress={onCode} />
            ) : null}
            {capsules ? (
              <Button block variant="secondary" label={ODDS_LINK} onPress={capsules.onOdds} />
            ) : null}
          </SheetFooter>
        ) : undefined
      }
    >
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
            <StatusPill label={upcoming ? UPCOMING_LABEL : NOT_YET_OWNED} tone="pending" />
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
            <Text variant="body">{how}</Text>
            {capsules ? <CapsuleOdds odds={capsules.odds} style={{ marginTop: 4 }} /> : null}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
