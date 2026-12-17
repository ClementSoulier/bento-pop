import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { cancelAnimation, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  Button,
  Confetti,
  EmptyState,
  Screen,
  ShareCollectionCard,
  Skeleton,
  StatusPill,
  Text,
  TopBar,
  VignetteBox,
  timingConfig,
  useMotion,
  useTheme,
  type BoxMotion,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { celebrateUnlocked } from '@/components/achievements/celebrate';
import { announceNewCapsules } from '@/components/collection/use-capsules';
import { boxCases, boxSeries, freshKeys } from '@/components/collection/album-view';
import { OffscreenShare, useCollectionShare } from '@/components/collection/CollectionShare';
import { CapsuleOddsSheet } from '@/components/collection/CapsuleSection';
import { EmptyCaseSheet, type EmptyCase } from '@/components/collection/EmptyCaseSheet';
import {
  useAccountAlbum,
  useCapsulesOpen,
  useCodesOpen,
  useMyAlbum,
} from '@/components/collection/use-collection';
import { openCodeScreen } from '@/components/collection/use-codes';
import { tableSideInset } from '@/components/feed';
import { RouteTabBar } from '@/components/RouteTabBar';
import { FIRST_COMPLETE_BOX } from '@/lib/achievement-celebration';
import { CAPSULE_PROVENANCE, capsuleOdds, vignetteInCapsules } from '@/lib/capsules';
import { episodeCodeLive } from '@/lib/codes';
import { EVENT_PHASE_LABELS, eventDatesLine, eventPhase, eventPlaceLine } from '@/lib/events';
import { boxSummaryLine, closesNow, type AlbumBox } from '@/lib/collection';
import { COLLECTION_QUERY_ROOT, markVignettesSeen } from '@/lib/collection-actions';
import { lightFeedback, likeFeedback, successFeedback } from '@/lib/haptics';
import { offerStoreReview } from '@/lib/store-review';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

/** Une boîte ne dépasse pas cette largeur, sur tablette. */
const BOX_MAX_WIDTH = 520;

/** Sous cette hauteur (l'iPhone SE), la présentation passe sous la boîte (v04 SE). */
const COMPACT_HEIGHT = 700;

/** Le temps que l'écran finisse d'arriver avant que la boîte ne se ferme. */
const CLOSING_DELAY_MS = 450;

/** Les temps de la fermeture (v08), et leur version sans animation. */
const CLOSING = {
  full: { arrival: 320, shine: 480, lid: 360 },
  reduced: { arrival: 120, shine: 0, lid: 200 },
} as const;

/** Rouvrir le couvercle : 240 ms, un fondu de 120 sans animation. */
const OPENING = { full: 240, reduced: 120 } as const;

/**
 * Une série ouverte, chantier 43 (lot 5) : sa boîte en grand, sa
 * présentation, « 7 sur 9 · 3 doubles » (v04).
 *
 * - Une vignette touchée ouvre sa fiche (v05) ; une case vide, sa feuille
 *   (v07).
 * - « Nouvelle » s'éteint à l'ouverture (D20) : l'écran garde celles qu'il a
 *   trouvées, la base les éteint aussitôt.
 * - Une boîte complète reste fermée, son couvercle posé ; il se soulève d'un
 *   toucher (240 ms).
 * - Une boîte complétée depuis la dernière visite se ferme sous les yeux
 *   (v08) : ses nouvelles vignettes arrivent, elle brille, le couvercle se
 *   pose, les confettis tombent, puis Collectionneur se fête s'il n'a pas
 *   encore été fêté sur ce téléphone. Un toucher termine l'animation.
 *
 * - Une boîte complète se partage (v13, D38) : « Partager la boîte », sous
 *   l'indication.
 *
 * `owner` ouvre la série d'un autre compte (v10) : jamais « Nouvelle », rien
 * ne se marque, rien ne se fête, rien ne se partage.
 *
 * Chantier 45 : `case` ouvre la feuille d'une case vide à l'arrivée, celle
 * d'un code expiré (« Voir la vignette », q03) ; une case d'épisode dont le
 * code marche y gagne « J'ai un code » (v07).
 *
 * Chantier 46 (e01) : la série d'un salon dit s'il est en cours, ses jours et
 * son lieu, au-dessus de sa présentation.
 */
export default function SeriesScreen() {
  const {
    seriesId,
    owner,
    case: caseId,
  } = useLocalSearchParams<{ seriesId: string; owner?: string; case?: string }>();
  const me = useSession((s) => s.user?.id ?? null);
  const ownerId = owner && owner !== me ? owner : null;
  const mine = useMyAlbum();
  const theirs = useAccountAlbum(ownerId);
  const source = ownerId ? theirs : mine;
  const box = source.album?.boxes.find((b) => b.series.id === seriesId) ?? null;
  // Chantier 44 : absente de l'album gardé (une série toute neuve, annoncée
  // par push), elle est relue une fois avant de dire qu'elle n'y est plus.
  const [checked, setChecked] = useState(false);
  const recheck = !box && !source.isLoading && !checked;
  const { refetch } = source;
  useEffect(() => {
    if (!recheck) return;
    let live = true;
    void refetch().finally(() => {
      if (live) setChecked(true);
    });
    return () => {
      live = false;
    };
  }, [recheck, refetch]);
  const { size } = useTheme();
  const width = useScreenWidth();
  const side = Math.max(tableSideInset(width), size['screen-margin']);

  return (
    <Screen column="feed">
      <TopBar
        title={box?.series.name ?? ''}
        onBack={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.collection))}
      />
      {box ? (
        <SeriesBox
          key={box.series.id}
          box={box}
          ownerId={ownerId}
          catalogue={mine.album?.boxes.map((b) => b.series) ?? null}
          openCase={typeof caseId === 'string' ? caseId : null}
        />
      ) : source.isLoading || !checked ? (
        <View style={{ paddingTop: 6, paddingHorizontal: side, flex: 1 }}>
          <Skeleton kind="list" rows={3} />
        </View>
      ) : (
        <View style={{ paddingTop: 64, flex: 1 }}>
          <EmptyState
            mood="gene"
            message={
              source.isError
                ? 'On n’arrive pas à charger cette boîte. Vérifie ta connexion et réessaie.'
                : 'Cette boîte n’est plus dans l’album.'
            }
            action={source.isError ? 'Réessayer' : undefined}
            actionVariant="secondary"
            onAction={() => void source.refetch()}
          />
        </View>
      )}
      <RouteTabBar />
    </Screen>
  );
}

/** « En cours », « Du 8 au 11 juillet 2027 », puis « Paris Nord Villepinte · Stand K120 » (e01). */
function EventLine({ event }: { event: NonNullable<AlbumBox['series']['event']> }) {
  const [phase] = useState(() => eventPhase(event, Date.now()));
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <StatusPill
          label={EVENT_PHASE_LABELS[phase]}
          tone={phase === 'live' ? 'live' : phase === 'before' ? 'pending' : 'over'}
        />
        <Text variant="subhead" color="text-secondary" style={{ flexShrink: 1 }}>
          {eventDatesLine(event)}
        </Text>
      </View>
      <Text variant="subhead" color="text-secondary">
        {eventPlaceLine(event)}
      </Text>
    </View>
  );
}

type Opening = {
  /** Les vignettes « Nouvelle » trouvées à l'ouverture. */
  fresh: ReadonlySet<string>;
  /** La boîte se ferme sous les yeux (v08). */
  closing: boolean;
};

function SeriesBox({
  box,
  ownerId,
  catalogue,
  openCase,
}: {
  box: AlbumBox;
  ownerId: string | null;
  /** Son catalogue, pour les chances d'une case vide (chantier 44). */
  catalogue: AlbumBox['series'][] | null;
  /** La case vide dont la feuille s'ouvre à l'arrivée (chantier 45). */
  openCase: string | null;
}) {
  const own = ownerId === null;
  const { size } = useTheme();
  const { height } = useWindowDimensions();
  const width = useScreenWidth();
  const motion = useMotion();
  const queryClient = useQueryClient();
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const boxWidth = Math.min(width - 2 * side, BOX_MAX_WIDTH);
  const compact = height < COMPACT_HEIGHT;

  // Ce que l'écran a trouvé en s'ouvrant : la base éteint « Nouvelle » aussitôt.
  const [opening] = useState<Opening>(() =>
    own ? { fresh: freshKeys(box), closing: closesNow(box) } : { fresh: new Set(), closing: false },
  );
  const [lidShown, setLidShown] = useState(box.complete);
  const [confetti, setConfetti] = useState(0);
  const [emptyCase, setEmptyCase] = useState<EmptyCase | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Chantier 44 (v07) : une case vide en jeu dit « Dans les capsules », et sa
  // feuille mène aux chances, ouvertes une fois la sienne partie.
  const capsulesOpen = useCapsulesOpen();
  const [oddsAfter, setOddsAfter] = useState(false);
  const [oddsOpen, setOddsOpen] = useState(false);
  // Chantier 45 (v07) : « J'ai un code » s'ouvre une fois la feuille partie,
  // une route poussée pendant qu'une modale se ferme se perd sous iOS.
  const codesOpen = useCodesOpen();
  const [codeAfter, setCodeAfter] = useState(false);
  const odds = useMemo(() => capsuleOdds(catalogue), [catalogue]);
  const inPlay = (c: AlbumBox['cases'][number]) =>
    capsulesOpen && c.copies === 0 && vignetteInCapsules(c.vignette, box.series);

  const lid = useSharedValue(box.complete && !opening.closing ? 1 : 0);
  const arrival = useSharedValue(opening.closing ? 0 : 1);
  const shine = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const animating = useRef(false);

  useEffect(() => {
    if (!own || opening.fresh.size === 0) return;
    markVignettesSeen(supabase, box.series.id)
      .then(() => queryClient.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] }))
      .catch((error: unknown) => console.warn('[collection] vues', error));
    // Une fois, à l'ouverture de la série.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishClosing = () => {
    if (!animating.current) return;
    animating.current = false;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    cancelAnimation(arrival);
    cancelAnimation(shine);
    cancelAnimation(lid);
    arrival.value = 1;
    shine.value = 1;
    lid.value = 1;
    setConfetti((n) => n + 1);
    successFeedback();
    // Collectionneur, puis la capsule de ce succès (chantier 44).
    void celebrateUnlocked([FIRST_COMPLETE_BOX]).then(announceNewCapsules);
    // Chantier 64 : la note de l'app, au retour sur un onglet.
    void offerStoreReview();
  };

  useEffect(() => {
    if (!opening.closing) return;
    const t = motion.reduced ? CLOSING.reduced : CLOSING.full;
    const later = (run: () => void, at: number) => {
      timers.current.push(setTimeout(run, CLOSING_DELAY_MS + at));
    };
    animating.current = true;
    later(() => {
      lightFeedback();
      arrival.value = withTiming(
        1,
        timingConfig(motion.reduced ? motion.fade('fast') : { duration: t.arrival, curve: 'pop' }),
      );
    }, 0);
    if (t.shine > 0) {
      later(() => {
        shine.value = withTiming(1, timingConfig({ duration: t.shine, curve: 'standard' }));
      }, t.arrival);
    }
    later(() => {
      lid.value = withTiming(
        1,
        timingConfig({ duration: t.lid, curve: motion.reduced ? 'standard' : 'pop' }),
      );
    }, t.arrival + t.shine);
    later(
      () => {
        likeFeedback();
        finishClosing();
      },
      t.arrival + t.shine + t.lid,
    );
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
    // Une fois, à l'ouverture de la série.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openLid = () => {
    if (animating.current) {
      finishClosing();
      return;
    }
    lid.value = withTiming(
      0,
      timingConfig({
        duration: motion.reduced ? OPENING.reduced : OPENING.full,
        curve: 'standard',
      }),
      (finished) => {
        if (finished) scheduleOnRN(setLidShown, false);
      },
    );
  };

  const boxMotion: BoxMotion = useMemo(
    () => ({ lid, arrival, shine, arriving: opening.fresh, reduced: motion.reduced }),
    [lid, arrival, shine, opening.fresh, motion.reduced],
  );
  const cases = useMemo(
    () =>
      boxCases(box, own ? opening.fresh : undefined).map((c, i) => {
        const at = box.cases[i];
        return at && inPlay(at)
          ? { ...c, vignette: { ...c.vignette, provenance: CAPSULE_PROVENANCE } }
          : c;
      }),
    // `inPlay` ne dépend que de la boîte et de l'interrupteur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [box, own, opening, capsulesOpen],
  );
  // L'image partagée : ni doubles ni « Nouvelle » (LISEZMOI-2-5, w02).
  const sharedCases = useMemo(
    () => boxCases(box).map((c) => ({ ...c, copies: 1, isNew: false })),
    [box],
  );
  const sharing = useCollectionShare(box.complete ? box.series : null);
  const canShare = own && box.complete && sharing.pseudo !== null;

  const pressCase = (index: number) => {
    const c = box.cases[index];
    if (!c) return;
    if (c.copies > 0) {
      router.push({
        pathname: '/album/vignette/[vignetteId]',
        params: ownerId
          ? { vignetteId: c.vignette.id, owner: ownerId }
          : { vignetteId: c.vignette.id },
      });
      return;
    }
    setEmptyCase({
      case: inPlay(c) ? { ...c, vignette: { ...c.vignette, provenance: CAPSULE_PROVENANCE } } : c,
      series: { name: box.series.name, size: box.series.size, event: box.series.event },
    });
    setSheetOpen(true);
  };

  // « Voir la vignette » d'un code expiré : sa feuille, une fois, à l'arrivée.
  useEffect(() => {
    if (!openCase) return;
    const index = box.cases.findIndex((c) => c.vignette.id === openCase);
    if (index >= 0 && box.cases[index]?.copies === 0) pressCase(index);
    // Une fois, à l'ouverture de la série.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { event } = box.series;
  const intro = box.series.intro ? (
    <Text variant="body-l" color="text-secondary">
      {box.series.intro}
    </Text>
  ) : null;
  const hint = lidShown
    ? own
      ? 'Touche le couvercle pour revoir tes vignettes.'
      : 'Touche le couvercle pour revoir ses vignettes.'
    : 'Touche une vignette pour la voir en grand, ou une case vide pour savoir comment l’obtenir.';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: 8,
          paddingBottom: 32,
          paddingHorizontal: side,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {event ? <EventLine event={event} /> : null}
        <View style={{ gap: 6 }}>
          {compact ? null : intro}
          <Text variant="label-l">{boxSummaryLine(box)}</Text>
        </View>
        <View style={{ alignSelf: 'center' }}>
          <VignetteBox
            series={boxSeries(box)}
            cases={cases}
            width={boxWidth}
            lid={lidShown}
            onPressLid={openLid}
            onPressCase={pressCase}
            motion={boxMotion}
          />
        </View>
        {compact ? intro : null}
        <Text variant="body-l" color="text-secondary">
          {hint}
        </Text>
        {canShare ? (
          <Button
            variant="secondary"
            block
            icon={sharing.sharing ? undefined : 'share-fat'}
            label={sharing.sharing ? 'Préparation…' : 'Partager la boîte'}
            loading={sharing.sharing}
            accessibilityLabel={
              sharing.sharing
                ? 'Génération de l’image en cours'
                : `Partager la boîte ${box.series.name}`
            }
            onPress={sharing.share}
          />
        ) : null}
      </ScrollView>
      {confetti > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Confetti key={confetti} />
        </View>
      ) : null}
      <EmptyCaseSheet
        shown={emptyCase}
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onHidden={() => {
          setEmptyCase(null);
          if (oddsAfter) setOddsOpen(true);
          setOddsAfter(false);
          if (codeAfter) openCodeScreen();
          setCodeAfter(false);
        }}
        onCode={
          own &&
          codesOpen &&
          emptyCase?.case.vignette.episodeCode &&
          episodeCodeLive(emptyCase.case.vignette.episodeCode, Date.now())
            ? () => {
                setCodeAfter(true);
                setSheetOpen(false);
              }
            : null
        }
        capsules={
          emptyCase && inPlay(emptyCase.case)
            ? {
                odds,
                onOdds: () => {
                  setOddsAfter(true);
                  setSheetOpen(false);
                },
              }
            : null
        }
      />
      <CapsuleOddsSheet
        visible={oddsOpen}
        catalogue={catalogue}
        odds={odds}
        onClose={() => setOddsOpen(false)}
      />
      {canShare && sharing.pseudo ? (
        <OffscreenShare>
          <ShareCollectionCard
            ref={sharing.ref}
            kind="box"
            pseudo={sharing.pseudo}
            address={sharing.address}
            series={boxSeries(box)}
            cases={sharedCases}
            onImages={sharing.onImages}
          />
        </OffscreenShare>
      ) : null}
    </View>
  );
}
