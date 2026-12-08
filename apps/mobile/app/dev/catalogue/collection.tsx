import plateau from '@bento-pop/brand/assets/plateau/plateau-02.jpg';
import comptoir from '@bento-pop/brand/assets/plateau/plateau-04.jpg';
import type { VignetteRarity } from '@bento-pop/supabase-mobile/types';
import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import { RarityPill, Text, ThemeProvider, Vignette, useTheme, type VignetteArt } from '@/design';
import busteBande from '../../../assets/dev/buste-bande.png';
import busteInvite from '../../../assets/dev/buste-invite.png';

const RARITIES: VignetteRarity[] = ['common', 'rare', 'shiny', 'legendary'];

/** Le numéro d'exemplaire de la légendaire de la planche v09. */
const SERIAL = { number: 12, total: 200 };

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
