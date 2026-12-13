import plateau from '@bento-pop/brand/assets/plateau/plateau-02.jpg';
import comptoir from '@bento-pop/brand/assets/plateau/plateau-04.jpg';
import type {
  AchievementPopy,
  AchievementTint,
  VignetteRarity,
} from '@bento-pop/supabase-mobile/types';
import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import {
  BoxShelf,
  CapsuleCard,
  CapsuleOdds,
  CapsuleRow,
  CapsuleWrap,
  CollectionCard,
  CollectionSummary,
  RarityPill,
  StatusPill,
  Text,
  ThemeProvider,
  Vignette,
  VignetteBox,
  useTheme,
  type BoxCase,
  type ShelfBox,
  type VignetteArt,
} from '@/design';
import { CAPSULE_ORIGINS } from '@bento-pop/supabase-mobile/bento';
import { CARD_SPOT } from '@/design/collection/capsule-geometry';
import { CAPSULE_WRAPS, capsuleOdds } from '@/lib/capsules';
import busteBande from '../../../assets/dev/buste-bande.png';
import busteInvite from '../../../assets/dev/buste-invite.png';

const RARITIES: VignetteRarity[] = ['common', 'rare', 'shiny', 'legendary'];

/** Le numéro d'exemplaire de la légendaire de la planche v09. */
const SERIAL = { number: 12, total: 200 };

/** Le salon du badge (chantier 46). */
const FAIR = { name: 'Japan Expo 2027', logoUrl: null, day: '2027-07-08', total: 200 };

const BLANK = {
  popy: null,
  imageUrl: null,
  quoteText: null,
  quoteEpisode: null,
  quoteDate: null,
  provenance: null,
  backText: null,
} as const;

type Sample = {
  title: string;
  detail: string;
  series: { name: string; size: number };
  vignette: Omit<VignetteArt, 'rarity'>;
  image?: number;
};

/**
 * Les cinq séries de la planche v09 du design, une par contenu, et la photo
 * pleine ajoutée au lot 4 bis.
 */
const SAMPLES: Sample[] = [
  {
    title: 'Les Popys',
    detail: 'Une Popy',
    series: { name: 'Les Popys', size: 9 },
    vignette: {
      ...BLANK,
      name: 'Popy gêné',
      number: 5,
      content: 'popy',
      popy: 'gene',
      tint: 'sakura',
      provenance: 'Gagnée en terminant un défi',
      backText:
        'Quand on lui demande son film préféré, il rougit et cite un nanar. Personne ne sait si c’est du second degré.',
    },
  },
  {
    title: 'La bande',
    detail: 'Une photo détourée',
    series: { name: 'La bande', size: 5 },
    vignette: {
      ...BLANK,
      name: 'Keremasan',
      number: 2,
      content: 'cutout',
      tint: 'shiso',
      provenance: 'Offerte par l’équipe',
    },
    image: busteBande,
  },
  {
    title: 'Les épisodes cultes',
    detail: 'Une image 16:9',
    series: { name: 'Les épisodes cultes', size: 9 },
    vignette: {
      ...BLANK,
      name: 'La nuit des nanars',
      number: 1,
      content: 'wide',
      tint: 'ume',
      provenance: 'Sur un événement',
    },
    image: plateau,
  },
  {
    title: 'Les invités',
    detail: 'Une photo détourée',
    series: { name: 'Les invités', size: 9 },
    vignette: {
      ...BLANK,
      name: 'Camille Ferrand',
      number: 3,
      content: 'cutout',
      tint: 'sakura',
      provenance: 'Dans une capsule',
    },
    image: busteInvite,
  },
  {
    title: 'Les répliques',
    detail: 'Une réplique',
    series: { name: 'Les répliques', size: 6 },
    vignette: {
      ...BLANK,
      name: 'Épisode 138',
      number: 1,
      content: 'quote',
      quoteText: 'Un bento sans film, c’est un onigiri sans riz.',
      quoteEpisode: 'Ép. 138',
      quoteDate: '2026-12-17',
      tint: 'wasabi',
      provenance: 'En écoutant l’épisode',
    },
  },
  {
    title: 'Le plateau',
    detail: 'Une photo pleine (lot 4 bis, hors design)',
    series: { name: 'Le plateau', size: 6 },
    vignette: {
      ...BLANK,
      name: 'Le comptoir',
      number: 4,
      content: 'full',
      tint: 'thon',
      provenance: 'Sur un événement',
    },
    image: comptoir,
  },
];

/** Les neuf Popys du design (v04) : humeur, teinte, rareté. */
const POPYS: [AchievementPopy, AchievementTint, VignetteRarity][] = [
  ['content', 'yolk', 'common'],
  ['diable', 'ume', 'rare'],
  ['enerve', 'thon', 'common'],
  ['fille', 'sakura', 'common'],
  ['gene', 'sakura', 'common'],
  ['intello', 'ramune', 'rare'],
  ['intello-enerve', 'shiso', 'common'],
  ['malade', 'wasabi', 'common'],
  ['nani', 'ramune', 'shiny'],
];

/** La boîte des Popys de v04 : 7 sur 9, « ×3 », « ×2 », une « Nouvelle ». */
function popyCases(owned: (n: number) => boolean = (n) => n !== 6 && n !== 9): BoxCase[] {
  return POPYS.map(([popy, tint, rarity], i) => {
    const number = i + 1;
    const copies = owned(number) ? (number === 1 ? 3 : number === 2 ? 2 : 1) : 0;
    return {
      key: `popy-${number}`,
      vignette: { ...BLANK, name: `Popy ${popy}`, number, content: 'popy', popy, tint, rarity },
      owned: copies > 0,
      copies,
      isNew: number === 8,
      accessibilityLabel: `Popy ${popy}`,
    };
  });
}

/** La bande, cinq photos détourées, toutes obtenues. */
function bandeCases(): BoxCase[] {
  const tints: AchievementTint[] = ['thon', 'ramune', 'wasabi', 'shiso', 'yolk'];
  return tints.map((tint, i) => ({
    key: `bande-${i + 1}`,
    vignette: {
      ...BLANK,
      name: `Membre ${i + 1}`,
      number: i + 1,
      content: 'cutout',
      tint,
      rarity: i === 4 ? 'shiny' : 'common',
    },
    owned: true,
    copies: i === 0 ? 2 : 1,
    isNew: false,
    accessibilityLabel: `Membre ${i + 1}`,
    imageSource: busteBande,
  }));
}

/** Éditions de janvier : quatre répliques, deux obtenues, la provenance sur les vides. */
function editionCases(): BoxCase[] {
  return [1, 2, 3, 4].map((number) => {
    const owned = number <= 2;
    return {
      key: `edition-${number}`,
      vignette: {
        ...BLANK,
        name: `Édition ${number}`,
        number,
        content: 'quote',
        quoteText: 'Ton film doudou, celui que tu revois quand ça va mal ?',
        quoteEpisode: `Édition · ${number * 7 - 3}`,
        quoteDate: '2027-01-04',
        tint: (['yolk', 'thon', 'ramune', 'wasabi'] as const)[number - 1] ?? 'yolk',
        rarity: 'common' as const,
        provenance: `Édition du ${number * 7 - 3} janvier 2027`,
      },
      owned,
      copies: owned ? 1 : 0,
      isNew: number === 2,
      accessibilityLabel: `Édition ${number}`,
    };
  });
}

const SHELF_SAMPLE: ShelfBox[] = [
  {
    key: 'popys',
    series: { name: 'Les Popys', size: 9, tint: 'sakura' },
    cases: popyCases(),
    complete: false,
    progressLabel: '7/9',
    accessibilityLabel: 'Les Popys, 7 vignettes sur 9',
  },
  {
    key: 'bande',
    series: { name: 'La bande', size: 5, tint: 'shiso' },
    cases: bandeCases(),
    complete: true,
    progressLabel: '5/5',
    accessibilityLabel: 'La bande, boîte complète',
  },
  {
    key: 'editions',
    series: { name: 'Éditions de janvier', size: 4, tint: 'yolk' },
    cases: editionCases(),
    complete: false,
    progressLabel: '2/4',
    accessibilityLabel: 'Éditions de janvier, 2 vignettes sur 4',
  },
  {
    key: 'vide',
    series: { name: 'Les invités', size: 9, tint: 'ramune' },
    cases: popyCases(() => false).map((c, i) => ({
      ...c,
      vignette: { ...c.vignette, content: 'cutout' as const, popy: null, number: i + 1 },
    })),
    complete: false,
    progressLabel: '0/9',
    accessibilityLabel: 'Les invités, 0 vignette sur 9',
  },
];

/** Les cases vides : les quatre raretés en M, trois en S, la photo pleine dans les deux. */
const EMPTY_M = ['La bande', 'Les épisodes cultes', 'Les répliques', 'Le plateau'];
const EMPTY_S = ['Les Popys', 'Les invités', 'Le plateau'];

function sampleOf(title: string): Sample {
  const sample = SAMPLES.find((s) => s.title === title);
  if (!sample) throw new Error(title);
  return sample;
}

/**
 * Le catalogue, page de la collection (chantier 43, lot 4) : la planche v09
 * du design, une vignette de chaque série dans les quatre raretés, puis la
 * taille S, la case vide, le verso, le dos et la pastille de rareté. Le
 * reflet de la brillante y est figé à 80 %, comme sur la planche, sauf dans
 * « Reflet ».
 */
export default function Collection() {
  const { width: screen } = useWindowDimensions();
  const half = Math.floor((screen - 32 - 16) / 2);
  const third = Math.floor((screen - 32 - 2 * 14) / 3);
  return (
    <CataloguePage title="Collection">
      {SAMPLES.map((sample) => (
        <Specimen key={sample.title} name={sample.title}>
          <Text variant="footnote" color="text-secondary">
            {sample.detail}
          </Text>
          <Grid gap={16}>
            {RARITIES.map((rarity) => (
              <Vignette
                key={rarity}
                vignette={{ ...sample.vignette, rarity }}
                series={sample.series}
                width={half}
                serial={rarity === 'legendary' ? SERIAL : null}
                imageSource={sample.image}
                still
              />
            ))}
          </Grid>
        </Specimen>
      ))}
      <Specimen name="Une légendaire de salon (46)">
        <Text variant="footnote" color="text-secondary">
          Le badge de l’événement à gauche, son logo s’il en a un, le sceau numéroté à droite.
        </Text>
        <Grid gap={16}>
          <Vignette
            vignette={{ ...sampleOf('Les Popys').vignette, rarity: 'legendary', event: FAIR }}
            series={{ name: FAIR.name, size: 4 }}
            width={half}
            serial={SERIAL}
            still
          />
        </Grid>
        <Grid gap={8}>
          <StatusPill label="À venir" tone="pending" />
          <StatusPill label="En cours" tone="live" />
          <StatusPill label="Terminé" tone="over" />
        </Grid>
      </Specimen>
      <Specimen name="Taille S">
        <Grid gap={14}>
          {SAMPLES.map((sample, i) => {
            const rarity = RARITIES[i % RARITIES.length] ?? 'common';
            return (
              <Vignette
                key={sample.title}
                vignette={{ ...sample.vignette, rarity }}
                series={sample.series}
                width={third}
                size="s"
                serial={rarity === 'legendary' ? SERIAL : null}
                imageSource={sample.image}
                still
              />
            );
          })}
        </Grid>
      </Specimen>
      <Specimen name="Pas encore obtenue">
        <Grid gap={16}>
          {EMPTY_M.map(sampleOf).map((sample, i) => (
            <Vignette
              key={sample.title}
              vignette={{ ...sample.vignette, rarity: RARITIES[i] ?? 'common' }}
              series={sample.series}
              width={half}
              empty
              imageSource={sample.image}
            />
          ))}
        </Grid>
        <Grid gap={14}>
          {EMPTY_S.map(sampleOf).map((sample, i) => (
            <Vignette
              key={sample.title}
              vignette={{ ...sample.vignette, rarity: RARITIES[i + 1] ?? 'common' }}
              series={sample.series}
              width={third}
              size="s"
              empty
              imageSource={sample.image}
            />
          ))}
        </Grid>
      </Specimen>
      <Specimen name="Verso">
        <Grid gap={16}>
          {RARITIES.map((rarity) => (
            <Vignette
              key={rarity}
              vignette={{ ...sampleOf('Les Popys').vignette, rarity }}
              series={sampleOf('Les Popys').series}
              width={half}
              side="verso"
              serial={rarity === 'legendary' ? SERIAL : null}
              still
            />
          ))}
        </Grid>
      </Specimen>
      <Specimen name="Dos">
        <Grid gap={16}>
          {RARITIES.map((rarity) => (
            <Vignette
              key={rarity}
              vignette={{ ...sampleOf('Les invités').vignette, rarity }}
              series={sampleOf('Les invités').series}
              width={half}
              side="dos"
              still
            />
          ))}
        </Grid>
      </Specimen>
      <Specimen name="Reflet">
        <Text variant="footnote" color="text-secondary">
          Le reflet passe toutes les 4,2 s ; figé si les animations sont réduites.
        </Text>
        <Grid gap={16}>
          <Vignette
            vignette={{ ...sampleOf('Les Popys').vignette, rarity: 'shiny' }}
            series={sampleOf('Les Popys').series}
            width={half}
          />
          <Vignette
            vignette={{ ...sampleOf('Les Popys').vignette, rarity: 'shiny' }}
            series={sampleOf('Les Popys').series}
            width={half}
            side="verso"
          />
        </Grid>
      </Specimen>
      <Specimen name="En sombre">
        <Text variant="footnote" color="text-secondary">
          La vignette garde ses couleurs ; la case vide et le filet de la pastille changent.
        </Text>
        <ThemeProvider scheme="dark">
          <DarkPanel>
            <Grid gap={14}>
              <Vignette
                vignette={{ ...sampleOf('Les Popys').vignette, rarity: 'rare' }}
                series={sampleOf('Les Popys').series}
                width={third - 4}
                still
              />
              <Vignette
                vignette={{ ...sampleOf('Les Popys').vignette, rarity: 'rare' }}
                series={sampleOf('Les Popys').series}
                width={third - 4}
                empty
              />
              <Vignette
                vignette={{ ...sampleOf('Les invités').vignette, rarity: 'shiny' }}
                series={sampleOf('Les invités').series}
                width={third - 4}
                size="s"
                empty
                imageSource={sampleOf('Les invités').image}
              />
            </Grid>
            <Grid gap={10}>
              {RARITIES.map((rarity) => (
                <RarityPill key={rarity} rarity={rarity} size="s" />
              ))}
            </Grid>
          </DarkPanel>
        </ThemeProvider>
      </Specimen>
      <Specimen name="Boîte de 9 (v04)">
        <Text variant="footnote" color="text-secondary">
          Trois par rangée, taille S ; « ×3 », « ×2 », « Nouvelle », deux cases vides.
        </Text>
        <VignetteBox
          series={{ name: 'Les Popys', size: 9, tint: 'sakura' }}
          cases={popyCases()}
          width={screen - 32}
          still
        />
      </Specimen>
      <Specimen name="Boîte de 4 (v04, éditions)">
        <Text variant="footnote" color="text-secondary">
          Deux par rangée, taille M, avec le nom ; la provenance sur les cases vides.
        </Text>
        <VignetteBox
          series={{ name: 'Éditions de janvier', size: 4, tint: 'yolk' }}
          cases={editionCases()}
          width={screen - 32}
          still
        />
      </Specimen>
      <Specimen name="Boîte complète (v08)">
        <Text variant="footnote" color="text-secondary">
          Le couvercle à la teinte et aux pois de la série, puis la boîte ouverte.
        </Text>
        <VignetteBox
          series={{ name: 'La bande', size: 5, tint: 'shiso' }}
          cases={bandeCases()}
          width={screen - 32}
          lid
        />
        <VignetteBox
          series={{ name: 'La bande', size: 5, tint: 'shiso' }}
          cases={bandeCases()}
          width={screen - 32}
          still
        />
      </Specimen>
      <Specimen name="Étagère (v01)">
        <CollectionSummary owned={23} total={42} complete={1} />
        <BoxShelf boxes={SHELF_SAMPLE} width={screen - 32} />
      </Specimen>
      <Specimen name="Carte du profil (r02-25)">
        <CollectionCard
          title="Ma collection"
          owned={23}
          total={42}
          complete={1}
          items={[...bandeCases().slice(0, 2), ...editionCases().slice(0, 2)].map((c) => ({
            key: c.key,
            vignette: c.vignette,
            series: { name: 'La bande', size: 5 },
          }))}
          width={screen - 32}
          onPress={() => {}}
        />
      </Specimen>
      <Specimen name="Capsules (chantier 44, k01 à k11)">
        <Grid gap={10}>
          {CAPSULE_ORIGINS.map((origin) => (
            <CapsuleWrap key={origin} origin={origin} size={92} />
          ))}
          <CapsuleWrap origin="week" state="open2" size={92} />
        </Grid>
        {CAPSULE_WRAPS.map((wrap) => (
          <View key={wrap} style={{ gap: 6 }}>
            <Text variant="label-s" color="text-secondary">
              {`Emballage ${wrap} : fermé, appui, temps 1, ouvert`}
            </Text>
            <Grid gap={6}>
              {(['closed', 'hold', 'open1', 'open2'] as const).map((state) => (
                <CapsuleWrap
                  key={state}
                  wrap={wrap}
                  origin={
                    wrap === 'furoshiki' ? 'achievement' : wrap === 'onigiri' ? 'gift' : 'week'
                  }
                  state={state}
                  progress={0.6}
                  size={(screen - 32 - 18) / 4}
                  card={
                    state === 'open2' ? (
                      <Vignette
                        vignette={{ ...sampleOf('Les invités').vignette, rarity: 'common' }}
                        series={sampleOf('Les invités').series}
                        width={(((screen - 32 - 18) / 4) * CARD_SPOT[wrap].width) / 240}
                        side="dos"
                        hidden
                        still
                      />
                    ) : undefined
                  }
                />
              ))}
            </Grid>
          </View>
        ))}
        <CapsuleCard
          origin="week"
          eyebrow="Capsule de la semaine"
          title="Une capsule t’attend"
          detail="Pour ton commentaire de lundi"
          odds={<CapsuleOdds odds={capsuleOdds()} />}
          action={{ label: 'Ouvrir', onPress: () => {} }}
        />
        <CapsuleCard
          origin="week"
          count={3}
          eyebrow="Tes capsules"
          title="3 capsules t’attendent"
          detail="De la semaine, d’un succès et du Bento du Nouvel An."
          odds={<CapsuleOdds odds={capsuleOdds()} />}
          action={{ label: 'Les voir', onPress: () => {} }}
        />
        <View style={{ marginHorizontal: -16 }}>
          <CapsuleRow
            origin="achievement"
            title="Capsule d’un succès"
            detail="Succès débloqué : Commentateur"
            odds={<CapsuleOdds odds={capsuleOdds()} size="s" />}
            accessibilityLabel="Capsule d’un succès"
            onPress={() => {}}
          />
          <CapsuleRow
            origin="edition"
            title="Capsule de l’édition"
            detail="Le Bento du Nouvel An · contient sa vignette"
            accessibilityLabel="Capsule de l’édition"
            onPress={() => {}}
          />
        </View>
        <CapsuleOdds odds={capsuleOdds()} variant="table" />
      </Specimen>
      <Specimen name="RarityPill">
        <Grid gap={10}>
          {RARITIES.map((rarity) => (
            <RarityPill key={rarity} rarity={rarity} />
          ))}
        </Grid>
        <Grid gap={10}>
          {RARITIES.map((rarity) => (
            <RarityPill key={rarity} rarity={rarity} size="s" />
          ))}
        </Grid>
      </Specimen>
    </CataloguePage>
  );
}

/** Le fond sombre du thème, autour d'un spécimen. */
function DarkPanel({ children }: { children: ReactNode }) {
  const { colors, space } = useTheme();
  return (
    <View
      style={{
        gap: space[4],
        padding: space[3],
        borderRadius: 20,
        backgroundColor: colors['bg-app'],
      }}
    >
      {children}
    </View>
  );
}

function Grid({ gap, children }: { gap: number; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <View
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: gap + space[1] }}
    >
      {children}
    </View>
  );
}
