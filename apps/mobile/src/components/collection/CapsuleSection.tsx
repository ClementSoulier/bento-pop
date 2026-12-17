import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import type { CatalogueSeries, MyCapsule } from '@bento-pop/supabase-mobile/bento';
import { Button, CapsuleCard, CapsuleOdds, CapsuleRow, Sheet, Text, useTheme } from '@/design';
import { Icon } from '@/design/Icon';
import type { IconName } from '@/design/icons';
import {
  CAPSULE_LOOKS,
  capsuleCardModel,
  capsuleOdds,
  capsuleReason,
  capsuleReportNotes,
  capsuleRowLabel,
  capsuleSources,
  drawSentence,
  firstVignettes,
  isRandomCapsule,
  ODDS_LINK,
  type CapsuleOdd,
  type CapsuleSource,
} from '@/lib/capsules';
import { CODES_SOURCE } from '@/lib/codes';
import type { Album } from '@/lib/collection';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useIsOffline } from '@/lib/use-is-offline';
import { useStreakEnabled } from '@/components/streak/use-streak';
import { markCapsulesSeen, openCapsuleScreen, useMyCapsules } from './use-capsules';
import { useCapsulesOpen, useCodesOpen } from './use-collection';

/**
 * La carte de la capsule en tête de l'album (chantier 44, §8.2) : une
 * capsule attend (k01), plusieurs (k02, « Les voir » ouvre « Tes
 * capsules »), celle de la semaine déjà ouverte (k09) ou pas encore reçue,
 * ou rien encore pour un compte neuf (v02). Rien, capsules fermées.
 *
 * « Ouvrir », et une ligne de « Tes capsules », mènent à l'écran
 * d'ouverture (k03) : la capsule ne s'ouvre que là, par l'appui maintenu ou
 * son bouton.
 */
export function CapsuleSection({ album }: { album: Album }) {
  const capsulesOpen = useCapsulesOpen();
  const { capsules, week } = useMyCapsules();
  const offline = useIsOffline();
  const [sheet, setSheet] = useState<'list' | 'odds' | null>(null);
  // La ligne touchée dans « Tes capsules » s'ouvre une fois la feuille partie :
  // une route poussée pendant qu'une modale se ferme se perd sous iOS.
  const [pending, setPending] = useState<MyCapsule | null>(null);
  const catalogue = useMemo(() => album.boxes.map((b) => b.series), [album]);
  const odds = useMemo(() => capsuleOdds(catalogue), [catalogue]);

  // Vues dans l'album, elles n'ont plus de toast à un geste qui suit. L'onglet
  // reste monté derrière les autres : il ne les voit qu'à l'écran, sinon la
  // relecture d'après un geste les marquait avant leur toast (recette du lot 3).
  const focused = useIsFocused();
  const ids = capsules.map((c) => c.id).join(',');
  useEffect(() => {
    if (focused && capsulesOpen && ids) void markCapsulesSeen(ids.split(','));
  }, [focused, capsulesOpen, ids]);

  if (!capsulesOpen) return null;
  const model = capsuleCardModel({ capsules, week, owned: album.owned, offline });
  if (!model) return null;

  const oddsLink = { label: ODDS_LINK, onPress: () => setSheet('odds') };
  const sheets = (
    <>
      <CapsuleListSheet
        visible={sheet === 'list'}
        capsules={capsules}
        odds={odds}
        offline={offline}
        onClose={() => setSheet(null)}
        onPick={(capsule) => {
          setPending(capsule);
          setSheet(null);
        }}
        onHidden={() => {
          if (pending) openCapsuleScreen(pending.id);
          setPending(null);
        }}
      />
      <CapsuleOddsSheet
        visible={sheet === 'odds'}
        catalogue={catalogue}
        odds={odds}
        onClose={() => setSheet(null)}
      />
    </>
  );

  if (model.kind === 'first') {
    return (
      <View style={{ gap: 20 }}>
        <FirstVignettesCard catalogue={catalogue} />
        <Button
          variant="primary"
          block
          icon="squares-four"
          label="Composer mon bento"
          onPress={() => router.navigate(TAB_HREFS.compose)}
        />
        {sheets}
      </View>
    );
  }

  if (model.kind === 'one') {
    const { capsule } = model;
    return (
      <>
        <CapsuleCard
          origin={capsule.origin}
          eyebrow={model.eyebrow}
          title={model.title}
          detail={model.detail}
          odds={isRandomCapsule(capsule.origin) ? <CapsuleOdds odds={odds} /> : null}
          action={
            model.offline
              ? undefined
              : { label: 'Ouvrir', onPress: () => openCapsuleScreen(capsule.id) }
          }
        />
        {sheets}
      </>
    );
  }

  if (model.kind === 'many') {
    return (
      <>
        <CapsuleCard
          origin={model.origin}
          count={model.capsules.length}
          eyebrow={model.eyebrow}
          title={model.title}
          detail={model.detail}
          odds={
            model.capsules.some((c) => isRandomCapsule(c.origin)) ? (
              <CapsuleOdds odds={odds} />
            ) : null
          }
          action={
            model.offline ? undefined : { label: 'Les voir', onPress: () => setSheet('list') }
          }
        />
        {sheets}
      </>
    );
  }

  return (
    <>
      <CapsuleCard
        origin="week"
        state={model.kind === 'week-opened' ? 'open2' : 'closed'}
        eyebrow={model.eyebrow}
        title={model.title}
        detail={model.detail}
        odds={<CapsuleOdds odds={odds} />}
        oddsLink={oddsLink}
      />
      {sheets}
    </>
  );
}

/** « Tes capsules » (k02) : une ligne par capsule, ouvertes dans l'ordre qu'on veut. */
function CapsuleListSheet({
  visible,
  capsules,
  odds,
  offline,
  onClose,
  onPick,
  onHidden,
}: {
  visible: boolean;
  capsules: readonly MyCapsule[];
  odds: readonly CapsuleOdd[];
  offline: boolean;
  onClose: () => void;
  onPick: (capsule: MyCapsule) => void;
  onHidden: () => void;
}) {
  const now = Date.now();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={onHidden}
      title="Tes capsules"
      subtitle={
        offline
          ? 'Il faut du réseau pour les ouvrir : elles t’attendent.'
          : 'Ouvre-les dans l’ordre que tu veux.'
      }
    >
      <ScrollView style={{ flexGrow: 0, marginHorizontal: -20 }}>
        {capsules.map((capsule) => (
          <CapsuleRow
            key={capsule.id}
            origin={capsule.origin}
            title={CAPSULE_LOOKS[capsule.origin].title}
            detail={capsuleReason(capsule, now)}
            odds={isRandomCapsule(capsule.origin) ? <CapsuleOdds odds={odds} size="s" /> : null}
            accessibilityLabel={capsuleRowLabel(capsule, odds, now)}
            disabled={offline}
            onPress={() => onPick(capsule)}
          />
        ))}
      </ScrollView>
    </Sheet>
  );
}

/** « Ce que contient une capsule » (k08) : les chances, le tirage, d'où elles viennent. */
export function CapsuleOddsSheet({
  visible,
  catalogue,
  odds,
  onClose,
}: {
  visible: boolean;
  catalogue: readonly CatalogueSeries[] | null;
  odds: readonly CapsuleOdd[];
  onClose: () => void;
}) {
  const streakOn = useStreakEnabled();
  const notes = catalogue ? capsuleReportNotes(catalogue) : [];
  return (
    <Sheet visible={visible} onClose={onClose} title={ODDS_LINK} height="large">
      <ScrollView contentContainerStyle={{ gap: 24, paddingBottom: 16 }}>
        <View style={{ gap: 12 }}>
          <CapsuleOdds odds={odds} variant="table" />
          {notes.map((note) => (
            <Text key={note} variant="subhead" color="text-secondary">
              {note}
            </Text>
          ))}
        </View>
        <Text variant="body" color="text-secondary">
          {drawSentence(catalogue)}
        </Text>
        <View style={{ gap: 14 }}>
          <Text variant="title-3" accessibilityRole="header">
            D’où viennent les capsules
          </Text>
          <SourceList items={capsuleSources(catalogue, streakOn)} />
        </View>
      </ScrollView>
    </Sheet>
  );
}

/** v02 : comment viennent les premières vignettes ; les codes ouverts, avec eux (chantier 45). */
function FirstVignettesCard({ catalogue }: { catalogue: readonly CatalogueSeries[] }) {
  const { colors } = useTheme();
  const codesOpen = useCodesOpen();
  const items = firstVignettes(catalogue);
  return (
    <View
      style={{
        gap: 14,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors['border-subtle'],
        backgroundColor: colors['bg-surface'],
      }}
    >
      <Text variant="title-3" accessibilityRole="header">
        Tes premières vignettes
      </Text>
      <SourceList items={codesOpen ? [...items, CODES_SOURCE] : items} />
    </View>
  );
}

type SourceOrigin = CapsuleSource['origin'] | 'code';

const SOURCE_ICONS: Readonly<Record<SourceOrigin, IconName>> = {
  week: 'calendar-blank',
  achievement: 'trophy',
  edition: 'star',
  streak: 'bowl-steam',
  code: 'television-simple',
};

/** Une liste de provenances : la tuile jaune et son pictogramme, le titre, le détail. */
function SourceList({
  items,
}: {
  items: readonly { origin: SourceOrigin; title: string; detail: string }[];
}) {
  const { palette } = useTheme();
  return (
    <View style={{ gap: 16 }}>
      {items.map((item) => (
        <View
          key={item.origin}
          accessible
          accessibilityLabel={`${item.title}. ${item.detail}`}
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              borderWidth: 1.5,
              borderColor: palette['nori-900'],
              backgroundColor: palette['yolk-300'],
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon
              name={SOURCE_ICONS[item.origin]}
              weight="fill"
              size={18}
              tint={palette['nori-900']}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="label-l">{item.title}</Text>
            <Text variant="subhead" color="text-secondary">
              {item.detail}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
