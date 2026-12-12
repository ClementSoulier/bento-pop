import { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CollectionCard, SectionHeader } from '@/design';
import { latestVignettes, type Album } from '@/lib/collection';
import { TAB_HREFS } from '@/lib/tab-routes';
import { PROFILE_SECTION_GAP } from '@/components/whys/WhySection';
import {
  useAccountAlbum,
  useCollectionEnabled,
  useMyAlbum,
  useRefreshOnFocus,
} from './use-collection';

/**
 * La collection sur un profil (chantier 43, lot 5, r02-25 et r05-25) : sous
 * la boîte et ses réactions, avant les pourquoi. « Ma collection » mène à
 * l'onglet Collection ; « Sa collection » à celle de l'autre compte (v10).
 *
 * Rien collection éteinte, ni chez un autre qui n'a encore aucune vignette.
 * Sur son propre profil, la bande ne montre pas de Popy : la carte
 * « Pourquoi ces choix » a la sienne (règle des Popys du design).
 */
export function CollectionSection({
  userId,
  pseudo,
  isOwn,
  width,
}: {
  userId: string;
  pseudo: string;
  isOwn: boolean;
  /** La largeur de la carte, celle du contenu de la page. */
  width: number;
}) {
  const enabled = useCollectionEnabled();
  if (!enabled) return null;
  return isOwn ? (
    <OwnCollection width={width} />
  ) : (
    <OtherCollection userId={userId} pseudo={pseudo} width={width} />
  );
}

function OwnCollection({ width }: { width: number }) {
  const { album } = useMyAlbum();
  useRefreshOnFocus();
  if (!album || album.boxes.length === 0) return null;
  return (
    <Section
      album={album}
      title="Ma collection"
      withoutPopys
      width={width}
      onPress={() => router.navigate(TAB_HREFS.collection)}
    />
  );
}

function OtherCollection({
  userId,
  pseudo,
  width,
}: {
  userId: string;
  pseudo: string;
  width: number;
}) {
  const { album } = useAccountAlbum(userId);
  if (!album || album.owned === 0) return null;
  return (
    <Section
      album={album}
      title="Sa collection"
      width={width}
      onPress={() =>
        router.push({ pathname: '/album/compte/[userId]', params: { userId, pseudo } })
      }
    />
  );
}

function Section({
  album,
  title,
  withoutPopys = false,
  width,
  onPress,
}: {
  album: Album;
  title: string;
  withoutPopys?: boolean;
  width: number;
  onPress: () => void;
}) {
  const items = useMemo(
    () =>
      latestVignettes(album, { withoutPopys }).map(({ vignette, series, serial }) => ({
        key: vignette.id,
        vignette,
        serial,
        series: { name: series.name, size: series.size },
      })),
    [album, withoutPopys],
  );
  return (
    <View style={{ marginTop: PROFILE_SECTION_GAP, gap: 12 }}>
      <SectionHeader title="Collection" />
      <CollectionCard
        title={title}
        owned={album.owned}
        total={album.total}
        complete={album.completeBoxes}
        items={items}
        width={width}
        onPress={onPress}
      />
    </View>
  );
}
