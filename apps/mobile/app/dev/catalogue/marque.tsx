import * as Notifications from 'expo-notifications';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import { Splash } from '@/components/Splash';
import { GuestStampSheet } from '@/components/guest/GuestStampSheet';
import {
  AppIcon,
  Avatar,
  BrandGround,
  Button,
  Display,
  GuestStamp,
  Logo,
  Popy,
  Sticker,
  Text,
  type Mood,
  type TextVariant,
} from '@/design';

const MOODS: Mood[] = [
  'content',
  'bisou',
  'intello',
  'gene',
  'surpris',
  'enerve',
  'malade',
  'diable',
];

/**
 * Le catalogue, page de la marque (chantier 30, lot 3) : chaque composant dans
 * les états de son aperçu, aux mesures de `preview.html`.
 */
export default function Marque() {
  return (
    <CataloguePage title="Marque">
      <Specimen name="Popy">
        <Row gap={18}>
          {MOODS.map((mood) => (
            <View key={mood} style={{ alignItems: 'center', gap: 6 }}>
              <Popy mood={mood} size={88} />
              <Text variant="footnote" color="text-secondary">
                {mood}
              </Text>
            </View>
          ))}
        </Row>
      </Specimen>
      <Specimen name="Avatar">
        <Row gap={16}>
          <Avatar mood="gene" color="shiso" size="xl" />
          <Avatar mood="content" color="yolk" size="lg" />
          <Avatar mood="surpris" color="ramune" size="md" />
          <Avatar mood="bisou" color="sakura" size="md" />
          <Avatar mood="intello" color="wasabi" size="sm" />
          <Avatar mood="content" color="thon" size="xs" />
        </Row>
      </Specimen>
      <Specimen name="Logo">
        <Row gap={32}>
          <Logo height={30} />
          <Logo height={44} />
          <BrandGround radius={16} style={{ padding: 16 }}>
            <Logo height={40} />
          </BrandGround>
        </Row>
      </Specimen>
      <Specimen name="AppIcon">
        <Row gap={20}>
          <AppIcon size={84} />
          <AppIcon size={60} />
          <AppIcon size={40} />
          <AppIcon size={24} />
        </Row>
      </Specimen>
      <Specimen name="Sticker">
        <BrandGround
          radius={16}
          style={{ padding: 24, flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}
        >
          <Sticker label="L’app companion" />
          <Sticker label="Film préféré" tone="rice" tilt={5} />
          <Sticker label="Nouveau" tone="yolk" tilt={-2} />
        </BrandGround>
      </Specimen>
      <Specimen name="Tampon d’invité">
        <GuestStampSpecimen />
      </Specimen>
      <Specimen name="Display">
        <BrandGround radius={16} style={{ width: 360, maxWidth: '100%', padding: 24, gap: 14 }}>
          <Display size="xl" text="Compose ton bento" outline="pop culture." />
          <Display size="m" text="On revient vite" />
        </BrandGround>
      </Specimen>
      <Specimen name="Lancement">
        <View style={{ height: 460, borderRadius: 16, overflow: 'hidden' }}>
          <Splash />
        </View>
      </Specimen>
      <Specimen name="Petite icône de notification">
        <Text variant="footnote" color="text-secondary">
          Quitter l'app aussitôt : sur Android, la barre d'état montre la petite icône et le volet
          sa couleur (chantier 31, D12).
        </Text>
        <Button
          variant="secondary"
          label="Une notification dans 4 s"
          style={{ alignSelf: 'flex-start' }}
          onPress={sendTestNotification}
        />
      </Specimen>
    </CataloguePage>
  );
}

async function sendTestNotification() {
  await Notifications.requestPermissionsAsync();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Mon Bento Pop', body: 'La petite icône et sa couleur, à la recette.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 4 },
  });
}

/**
 * Le tampon d'invité, chantier 35 (D21) : à valider ici par Clément avant
 * d'être posé partout (lot 5). À côté d'un pseudo dans les trois styles où il
 * se posera, un pseudo trop long qui se tronque sans lui, ses tailles seules,
 * et sa feuille.
 */
function GuestStampSpecimen() {
  const [sheet, setSheet] = useState(false);
  return (
    <View style={{ gap: 16 }}>
      <StampedName variant="title-2" pseudo="joueur_du_grenier" onPress={() => setSheet(true)} />
      <StampedName variant="body-strong" pseudo="elda.bentopop" onPress={() => setSheet(true)} />
      <StampedName variant="subhead-strong" pseudo="dark_hifus" onPress={() => setSheet(true)} />
      <View style={{ width: 220, borderWidth: 1, borderStyle: 'dashed', borderRadius: 8, padding: 8 }}>
        <StampedName variant="body-strong" pseudo="un_pseudo_bien_trop_long" onPress={() => setSheet(true)} />
      </View>
      <Row gap={18}>
        <GuestStamp size={17} />
        <GuestStamp size={23} />
        <GuestStamp size={40} />
        <GuestStamp size={80} />
      </Row>
      <Button
        variant="secondary"
        label="Ouvrir la feuille"
        style={{ alignSelf: 'flex-start' }}
        onPress={() => setSheet(true)}
      />
      <GuestStampSheet
        visible={sheet}
        pseudo="joueur_du_grenier"
        composedByTeam
        onClose={() => setSheet(false)}
      />
    </View>
  );
}

/**
 * Un pseudo et son tampon, comme les composants du design les poseront au
 * lot 5 : le pseudo se tronque, le tampon reste entier, à 4 points.
 */
function StampedName({
  variant,
  pseudo,
  onPress,
}: {
  variant: TextVariant;
  pseudo: string;
  onPress: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', maxWidth: '100%' }}>
      <Text variant={variant} numberOfLines={1} style={{ flexShrink: 1 }}>
        @{pseudo}
      </Text>
      <GuestStamp variant={variant} onPress={onPress} />
    </View>
  );
}

/** Une rangée de l'aperçu, centrée, à la ligne s'il le faut. */
function Row({ gap, children }: { gap: number; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap }}>
      {children}
    </View>
  );
}
