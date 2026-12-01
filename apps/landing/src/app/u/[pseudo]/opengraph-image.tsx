import { ImageResponse } from 'next/og';
import {
  MAIN_CASES,
  PALETTES,
  boxPlacements,
  boxRowHeights,
  filledCaseLabel,
  isMainCaseKey,
} from '@bento-pop/supabase-mobile/bento';
import { publicCases, type PublicCase } from '@/components/bento/cases';
import {
  QUESTION_PADDING_H,
  QUESTION_PADDING_V,
  ogQuestionLabel,
} from '@/components/bento/question-label';
import { logoDataUrl } from '@/app/_og/assets';
import { bentoImageAlt } from '@/lib/bento/metadata';
import { cleanTitle, initialOf } from '@/lib/bento/text';
import { lookupPublicBento } from '@/lib/bento/queries';
import { CHECK_POINTS, SEAL_PATH } from '@/components/bento/GuestStamp';
import type { BentoSlots } from '@/lib/bento/map';
import {
  coveredCodePoints,
  fetchFallbackFont,
  loadGasoek,
  missingGlyphs,
  normalizeForOg,
} from '@/lib/og/fonts';
import { prefetchImages } from '@/lib/og/images';
import { OG_CONTENT_TYPE, toJpegResponse } from '@/lib/og/encode';
import {
  DESIGN_HEIGHT,
  DESIGN_WIDTH,
  FRAME,
  TILE,
  TILE_SCRIM,
  TILE_TYPO,
} from '@/components/bento/layout';

/**
 * Image d'aperçu des liens partagés.
 *
 * C'est l'artefact qui décide si un lien collé dans une conversation
 * donne envie de cliquer. Elle doit donc être **toujours** produite : tout
 * le rendu est enveloppé dans un `try/catch` qui retombe sur une image de
 * marque. Une route d'image qui lève casse l'aperçu et, avec la convention
 * de fichier, peut faire échouer le rendu des métadonnées de la page.
 */

export const size = { width: 1200, height: 630 };
export const contentType = OG_CONTENT_TYPE;

/** Échelle de la boîte : 512 points de design tiennent dans 543 pixels. */
const SCALE = 1.06;
const u = (n: number) => Math.round(n * SCALE * 100) / 100;

const YELLOW = '#fbbf24';
const CREAM = '#fbf3de';
const INK = '#0a0a0a';
const RED = '#e63946';

/**
 * Longueur maximale d'un titre par gabarit, en caractères. Satori ne
 * connaît pas `line-clamp` : sans coupe explicite, un titre long
 * déborderait du compartiment. Les valeurs laissent passer le p95 du
 * catalogue (28 caractères) sur les grands compartiments.
 */
const TITLE_MAX = { lg: 38, md: 22, sm: 15 } as const;

/**
 * Idem pour les sous-titres. Satori ne connaît pas `text-overflow`, un
 * sous-titre trop long passait à la ligne et recouvrait le titre
 * (« FR · Person · French rapper » sur le compartiment artiste).
 */
const SUBTITLE_MAX = { lg: 34, md: 18, sm: 14 } as const;

/**
 * `slug` est absent sur `/u/<pseudo>` et présent sur `/u/<pseudo>/<slug>` :
 * la même route sert les deux, et chaque bento a donc son propre aperçu. Sans
 * cela, le HTML d'un bento nommé et son image auraient montré deux bentos
 * différents, exactement le défaut mesuré au §4.6 de la spéc du chantier 16.
 */
type ImageParams = { params: Promise<{ pseudo: string; slug?: string }> };

export async function generateImageMetadata({ params }: ImageParams) {
  const { pseudo } = await params;
  return [{ id: 'bento', size, contentType, alt: bentoImageAlt(pseudo) }];
}

export default async function OpenGraphImage({ params }: ImageParams) {
  const { pseudo: requested, slug } = await params;

  try {
    let lookup = await lookupPublicBento(requested, slug ?? null);
    // Un ancien pseudo : l'aperçu est celui du compte sous son pseudo
    // d'aujourd'hui, comme la page vers laquelle il redirige (chantier 21).
    if (lookup.kind === 'moved') lookup = await lookupPublicBento(lookup.pseudo, slug ?? null);
    // Un compte introuvable : l'image de marque, sans texte. Reprendre le
    // pseudo demandé ferait écrire n'importe quoi aux couleurs de Bento Pop,
    // et chaque texte inédit coûterait un rendu complet.
    if (lookup.kind === 'not-found') return brandFallback();
    const pseudo = lookup.kind === 'published' ? lookup.bento.pseudo : lookup.pseudo;
    const slots: BentoSlots = lookup.kind === 'published' ? lookup.bento.slots : {};
    // Les cases du bento, vides comprises : leur nombre décide de la
    // disposition, comme dans l'app et sur la page web.
    const cases = lookup.kind === 'published' ? lookup.bento.cases : MAIN_CASES;

    const gasoek = await loadGasoek();
    const covered = coveredCodePoints(gasoek);

    // Textes réellement rendus, pour ne demander en repli que les glyphes
    // qui manquent vraiment.
    const rendered = [
      `@${pseudo}`,
      lookup.kind === 'published' ? (lookup.bento.displayName ?? '') : '',
      ...Object.values(slots).flatMap((tile) =>
        tile ? [cleanTitle(tile.title), tile.subtitle ?? ''] : [],
      ),
      // Les étiquettes du bento dessiné, questions d'édition comprises.
      ...cases.flatMap((c) => [c.stamp, c.prompt]),
    ];

    const [fallbackFont, imageMap] = await Promise.all([
      fetchFallbackFont(missingGlyphs(rendered, covered)),
      prefetchImages(Object.values(slots).map((tile) => tile?.imageUrl ?? null)),
    ]);

    const fonts = [
      { name: 'GasoekOne', data: gasoek, weight: 900 as const, style: 'normal' as const },
      ...(fallbackFont
        ? [{ name: 'Noto', data: fallbackFont, weight: 700 as const, style: 'normal' as const }]
        : []),
    ];

    return toJpegResponse(
      new ImageResponse(
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            background: YELLOW,
            fontFamily: 'GasoekOne, Noto',
            padding: '0 44px',
          }}
        >
          <BentoBox cases={publicCases(cases, slots)} images={imageMap} />
          <SidePanel
            pseudo={pseudo}
            displayName={lookup.kind === 'published' ? lookup.bento.displayName : null}
            isEmpty={lookup.kind !== 'published'}
            guestBadge={
              lookup.kind === 'published'
                ? lookup.bento.guestBadge
                : lookup.kind === 'unpublished' && lookup.guestBadge
            }
          />
        </div>,
        { ...size, fonts },
      ),
    );
  } catch (error) {
    console.error('[og] génération échouée, repli de marque:', error);
    return brandFallback();
  }
}

// ─── Boîte bento ───────────────────────────────────────────────────────

/**
 * ⚠️ Les rangées portent leur hauteur, elles ne se la partagent pas.
 *
 * Ce fichier a longtemps posé `flex: 1` sur chaque rangée sans importer
 * `ROW_HEIGHTS` : les trois se répartissaient la hauteur à parts égales.
 * Mesuré au pixel le 16 septembre 2026 sur l'image de production de
 * `@dark_hifus` : **160 px chacune**, quand la page web du même bento
 * mesurait 259,2 / 157,2 / 117,0. Le compartiment film, signature de la
 * boîte, perdait 31 % de sa hauteur dans chaque lien partagé.
 *
 * Les rangées se dérivent donc de `ROW_HEIGHTS`, seule source des hauteurs,
 * plutôt que d'un littéral `[1, 2, 3]` qui ne disait rien de leur taille.
 * `layout.test.ts` verrouille la somme.
 */
function BentoBox({
  cases,
  images,
}: {
  cases: readonly PublicCase[];
  images: Map<string, string>;
}) {
  const places = boxPlacements(cases.length);
  const rowHeights = boxRowHeights(cases.length);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: u(DESIGN_WIDTH),
        height: u(DESIGN_HEIGHT),
        background: CREAM,
        border: `${u(FRAME.border)}px solid ${INK}`,
        borderRadius: u(FRAME.radius),
        padding: u(FRAME.padding),
        gap: u(FRAME.gap),
        boxShadow: `0 ${u(8)}px 0 ${INK}`,
      }}
    >
      {rowHeights.map((rowHeight, index) => (
        <div key={index + 1} style={{ display: 'flex', gap: u(FRAME.gap), height: u(rowHeight) }}>
          {places
            .filter((place) => place.row === index + 1)
            .map((place) => {
              const item = cases[place.index];
              if (!item) return null;
              const tile = item.tile;
              return tile ? (
                <Tile
                  key={item.key}
                  // Le tampon pour le bento principal, la question pour une
                  // édition, comme dans l'app et sur la page web.
                  stamp={filledCaseLabel(item)}
                  question={!isMainCaseKey(item.key)}
                  title={cleanTitle(tile.title, TITLE_MAX[place.size])}
                  subtitle={tile.subtitle}
                  image={tile.imageUrl ? images.get(tile.imageUrl) : undefined}
                  paletteKey={tile.paletteKey}
                  size={place.size}
                />
              ) : (
                <EmptyTile key={item.key} label={item.prompt} />
              );
            })}
        </div>
      ))}
    </div>
  );
}

function Tile({
  stamp,
  question,
  title,
  subtitle,
  image,
  paletteKey,
  size: tileSize,
}: {
  stamp: string;
  /** `stamp` est la question d'une édition, cf. `QuestionLabel`. */
  question: boolean;
  title: string;
  subtitle: string | null;
  image?: string;
  paletteKey: keyof typeof PALETTES;
  size: keyof typeof TILE_TYPO;
}) {
  const typo = TILE_TYPO[tileSize];
  const palette = PALETTES[paletteKey];
  const ink = image ? '#ffffff' : palette.ink;

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flex: 1,
        overflow: 'hidden',
        borderRadius: u(TILE.radius),
        border: `${u(TILE.border)}px solid ${INK}`,
        background: image ? INK : `linear-gradient(135deg, ${palette.colors.join(', ')})`,
      }}
    >
      {image ? (
        <img
          src={image}
          alt=""
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            top: u(typo.padding),
            right: u(typo.padding),
            display: 'flex',
            fontSize: u(typo.initial),
            lineHeight: 0.85,
            color: palette.ink,
            opacity: 0.12,
          }}
        >
          {initialOf(title)}
        </div>
      )}

      {image ? (
        <div
          style={{
            // Décalages explicites : satori n'implémente pas le raccourci
            // `inset`, la couche s'effondrait à zéro et le titre blanc
            // devenait invisible sur une pochette claire.
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            background: TILE_SCRIM,
          }}
        />
      ) : null}

      {question ? (
        <QuestionLabel
          question={normalizeForOg(stamp)}
          size={tileSize}
          background={image ? INK : palette.ink}
          color={image ? '#ffffff' : palette.colors[0]}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            top: u(typo.padding),
            left: u(typo.padding),
            display: 'flex',
            padding: `${u(2)}px ${u(6)}px`,
            borderRadius: u(4),
            background: image ? INK : palette.ink,
            color: image ? '#ffffff' : palette.colors[0],
            fontSize: u(typo.stamp + 1),
            letterSpacing: 0.6,
          }}
        >
          {stamp}
        </div>
      )}

      <div
        style={{
          position: 'absolute',
          left: u(typo.padding),
          right: u(typo.padding),
          bottom: u(typo.padding),
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            color: ink,
            fontSize: u(typo.title),
            lineHeight: 1,
            letterSpacing: typo.tracking,
            textTransform: 'uppercase',
          }}
        >
          {normalizeForOg(title)}
        </div>
        {subtitle ? (
          <div
            style={{
              display: 'flex',
              marginTop: u(4),
              color: image ? 'rgba(255,255,255,0.88)' : palette.ink,
              fontSize: u(typo.subtitle),
              opacity: image ? 1 : 0.85,
            }}
          >
            {cleanTitle(normalizeForOg(subtitle), SUBTITLE_MAX[tileSize])}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * La question d'une édition, là où le bento principal écrit « FILM ».
 *
 * Une ligne par élément, coupée et dimensionnée par `ogQuestionLabel` avec les
 * largeurs de Gasoek One : satori ne sait ni rétrécir un texte ni ajuster un fond
 * à sa plus longue ligne, et coupe à sa façon ce qu'on lui laisse couper. Une
 * question que le back-office a acceptée tient en deux lignes ; sinon, la
 * seconde s'arrête sur des points de suspension.
 */
function QuestionLabel({
  question,
  size: tileSize,
  background,
  color,
}: {
  question: string;
  size: keyof typeof TILE_TYPO;
  background: string;
  color: string;
}) {
  const typo = TILE_TYPO[tileSize];
  const { fit, boxTextWidth } = ogQuestionLabel(question, tileSize, SCALE, u);
  const lignes = fit.truncated ? [fit.lines[0] ?? '', `${fit.lines[1] ?? ''}…`] : fit.lines;
  return (
    <div
      style={{
        position: 'absolute',
        top: u(typo.padding),
        left: u(typo.padding),
        display: 'flex',
        flexDirection: 'column',
        width: boxTextWidth + u(QUESTION_PADDING_H) * 2,
        padding: `${u(QUESTION_PADDING_V)}px ${u(QUESTION_PADDING_H)}px`,
        borderRadius: u(4),
        background,
        color,
        fontSize: fit.fontSize,
        lineHeight: 1.2,
        letterSpacing: 0.6,
        overflow: 'hidden',
      }}
    >
      {lignes.slice(0, 2).map((ligne, index) => (
        <div key={index} style={{ display: 'flex', whiteSpace: 'nowrap' }}>
          {ligne}
        </div>
      ))}
    </div>
  );
}

function EmptyTile({ label }: { label: string }) {
  return (
    <div
      style={{
        display: 'flex',
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        background: '#fff4d8',
        border: `${u(2)}px dashed rgba(10,10,10,0.45)`,
        borderRadius: u(TILE.radius),
        color: INK,
        fontSize: u(11),
        letterSpacing: 1,
        textTransform: 'uppercase',
      }}
    >
      {label}
    </div>
  );
}

// ─── Colonne d'identité ────────────────────────────────────────────────

function SidePanel({
  pseudo,
  displayName,
  isEmpty,
  guestBadge,
}: {
  pseudo: string;
  displayName: string | null;
  isEmpty: boolean;
  /** Le tampon d'invité, collé au pseudo comme sur la page. Chantier 35, D24. */
  guestBadge: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        flex: 1,
        height: '100%',
        paddingLeft: 52,
        paddingTop: 44,
        paddingBottom: 44,
      }}
    >
      <img src={logoDataUrl} alt="" width={268} height={62} />

      <div
        style={{
          display: 'flex',
          marginTop: 34,
          fontSize: 20,
          letterSpacing: 3,
          color: 'rgba(10,10,10,0.62)',
          textTransform: 'uppercase',
        }}
      >
        {isEmpty ? 'Bento en préparation' : 'Le bento de'}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          marginTop: 6,
          fontSize: pseudoFontSize(pseudo, guestBadge),
          lineHeight: 1.05,
          color: INK,
          textTransform: 'uppercase',
        }}
      >
        <span style={{ display: 'flex' }}>@{pseudo}</span>
        {guestBadge ? (
          // Le sceau de la page, en couleurs écrites : satori ne lit pas les
          // variables CSS.
          <svg
            width={Math.round(pseudoFontSize(pseudo, guestBadge) * 0.8)}
            height={Math.round(pseudoFontSize(pseudo, guestBadge) * 0.8)}
            viewBox="0 0 256 256"
            style={{ flexShrink: 0, marginLeft: 14, transform: 'rotate(-6deg)' }}
          >
            <path d={SEAL_PATH} fill={RED} stroke={INK} strokeWidth={18} strokeLinejoin="round" />
            <polyline
              points={CHECK_POINTS}
              fill="none"
              stroke={CREAM}
              strokeWidth={24}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </div>

      {displayName ? (
        <div style={{ display: 'flex', marginTop: 10, fontSize: 24, color: 'rgba(10,10,10,0.72)' }}>
          {normalizeForOg(displayName).slice(0, 40)}
        </div>
      ) : null}

      {/* L'adresse en clair : elle sert quand l'image circule en capture
          d'écran, hors de tout lien cliquable. */}
      <div
        style={{
          display: 'flex',
          alignSelf: 'flex-start',
          marginTop: 32,
          padding: '10px 18px',
          borderRadius: 999,
          border: `3px solid ${INK}`,
          background: INK,
          color: YELLOW,
          fontSize: 21,
          letterSpacing: 1,
        }}
      >
        bento-pop.com/u/{pseudo}
      </div>
    </div>
  );
}

/**
 * La taille du pseudo de l'image : 68 px, sauf s'il ne tient pas dans le
 * panneau. Un pseudo long sortait du cadre avant le chantier 35, et le tampon
 * se serait posé sur ses dernières lettres. Le panneau laisse environ 670 px
 * au texte ; 660 garde une marge, et 0,68 em est la largeur moyenne de Gasoek
 * One en capitales (0,66 mesuré), avec une marge aussi. Un pseudo de 13
 * caractères, qui tenait déjà, garde ses 68 px.
 */
function pseudoFontSize(pseudo: string, guestBadge: boolean): number {
  const chars = pseudo.length + 1 + (guestBadge ? 1.1 : 0);
  return Math.min(68, Math.floor(660 / (chars * 0.68)));
}

// ─── Repli ─────────────────────────────────────────────────────────────

/**
 * Image de marque servie si quoi que ce soit échoue : base injoignable,
 * police illisible, rendu satori en erreur. Sans police embarquée, pour
 * qu'elle ne puisse pas échouer pour la même raison que l'originale.
 */
function brandFallback(): Promise<Response> {
  return toJpegResponse(
    new ImageResponse(
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: YELLOW,
          gap: 28,
        }}
      >
        <img src={logoDataUrl} alt="" width={520} height={120} />
        <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, color: RED }}>
          Compose ton bento pop culture
        </div>
      </div>,
      size,
    ),
  );
}
