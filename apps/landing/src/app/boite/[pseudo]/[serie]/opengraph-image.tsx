import { ImageResponse } from 'next/og';
import {
  PICTO,
  RARETES,
  toCoreVignette,
  type CoreVignette,
  type Rarete,
  type Teinte,
} from '@bento-pop/ui/vignette';
import { logoDataUrl } from '@/app/_og/assets';
import { boxImageAlt, boxOwnerLine, shareBoxLayout, type ShareCell } from '@/lib/bento/box';
import type { AlbumBox } from '@bento-pop/supabase-mobile/bento';
import { getCompleteBox } from '@/lib/bento/box-lookup';
import { bentoPath } from '@/lib/bento/metadata';
import { canonicalPseudo } from '@/lib/bento/pseudo';
import { brandFallback } from '@/lib/og/brand-fallback';
import { brandPngDataUrl, readBrandFile } from '@/lib/og/brand-files';
import { OG_CONTENT_TYPE, keptJpegResponse } from '@/lib/og/encode';
import {
  coveredCodePoints,
  fetchFallbackFont,
  loadGasoek,
  missingGlyphs,
  normalizeForOg,
} from '@/lib/og/fonts';
import { allFetched, prefetchImages } from '@/lib/og/images';

/**
 * L'aperçu de lien d'une boîte partagée, chantier 48 (w02) : la boîte
 * complète à gauche, le logo, « Boîte complète », le nom de la série, « 5
 * sur 5 dans la collection de @theo.pixel » et l'adresse du profil. Ni
 * doubles ni « Nouvelle ».
 *
 * Satori ne lit pas la feuille du dessin (`@bento-pop/ui/vignette.css`) : la
 * boîte est redessinée ici, à la même géométrie (`shareBoxLayout`), avec les
 * pictogrammes et les teintes du noyau. Comme l'aperçu d'un compte, elle ne
 * lève jamais : tout échec rend l'image de marque.
 */

export const size = { width: 1200, height: 630 };
export const contentType = OG_CONTENT_TYPE;

const INK = '#0e0e0e';
const PAPER = '#fffdf8';
const CREAM = '#f5efe0';
const YOLK = '#ffc845';
const GROUND = '#f2a82a';
/** Le sceau d'un exemplaire numéroté, `ume-700`. */
const SERIAL = '#a8301f';

/** Les pois du fond, en SVG : Satori ne répète pas un `radial-gradient`. */
const DOTS = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><pattern id="p" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="18" cy="18" r="4.5" fill="${YOLK}"/></pattern></defs><rect width="1200" height="630" fill="url(#p)"/></svg>`,
).toString('base64')}`;

/** Les teintes du dessin, en 300 (`vignette.css`). */
const TINTS: Readonly<Record<Teinte, string>> = {
  yolk: '#ffc845',
  ume: '#ff8b7b',
  thon: '#ffb25c',
  sakura: '#ffadc6',
  shiso: '#c3a8ff',
  ramune: '#7fdaeb',
  wasabi: '#b5d88a',
};

const RARITY_COLORS: Readonly<Record<Rarete, string>> = {
  courante: CREAM,
  rare: '#7fdaeb',
  brillante: '#c3a8ff',
  legendaire: '#ffc845',
};

type ImageParams = { params: Promise<{ pseudo: string; serie: string }> };

export async function generateImageMetadata({ params }: ImageParams) {
  const { pseudo, serie } = await params;
  const lookup = await getCompleteBox(pseudo, serie);
  const alt =
    lookup.kind === 'found'
      ? boxImageAlt(lookup.box, lookup.pseudo)
      : 'Une boîte complète de la collection Mon Bento Pop';
  return [{ id: 'boite', size, contentType, alt }];
}

export default async function BoxImage({ params }: ImageParams) {
  const { pseudo: requested, serie } = await params;
  try {
    let lookup = await getCompleteBox(requested, serie);
    // Un ancien pseudo : la même boîte sous celui d'aujourd'hui, comme la page.
    if (lookup.kind === 'moved') lookup = await getCompleteBox(lookup.pseudo, serie);
    if (lookup.kind !== 'found') return brandFallback();
    const { box, pseudo } = lookup;
    return await keptJpegResponse({ box, pseudo }, () => drawBox(box, pseudo));
  } catch (error) {
    console.error('[og] aperçu de boîte échoué, repli de marque:', error);
    return brandFallback();
  }
}

async function drawBox(box: AlbumBox, pseudo: string) {
  const vignettes = box.cases.map((c) => toCoreVignette(c.vignette, box.series, c.serial));

  const [gasoek, fredoka] = await Promise.all([
    loadGasoek(),
    readBrandFile('fonts/google/fredoka-semicondensed-bold.ttf'),
  ]);
  const name = normalizeForOg(box.series.name).toUpperCase();
  const owner = boxOwnerLine(box, pseudo);
  const address = `bento-pop.com${bentoPath(canonicalPseudo(pseudo))}`;
  const texts = vignettes.map(
    (v) => `${normalizeForOg(v.name)}${v.kind === 'quote' ? quoteText(v) : ''}`,
  );
  const missing =
    missingGlyphs([name], coveredCodePoints(gasoek)) +
    missingGlyphs([owner, address, ...texts], coveredCodePoints(fredoka));
  const urls = vignettes.map((v) => v.src ?? null);
  const [fallbackFont, popys, images] = await Promise.all([
    fetchFallbackFont(missing),
    popyDataUrls(vignettes),
    prefetchImages(urls),
  ]);

  const layout = shareBoxLayout(box.series.size, 470, 470);
  return {
    complete: allFetched(urls, images) && (!missing || fallbackFont !== null),
    image: new ImageResponse(
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          padding: '0 60px',
          position: 'relative',
          backgroundColor: GROUND,
          fontFamily: 'Fredoka, Noto',
          color: INK,
        }}
      >
        <img
          src={DOTS}
          alt=""
          width={1200}
          height={630}
          style={{ position: 'absolute', top: 0, left: 0 }}
        />
        <div
          style={{ position: 'relative', width: 470, display: 'flex', justifyContent: 'center' }}
        >
          {/* L'ombre et le contour en blocs pleins : le bord arrondi et le `boxShadow`
                de Satori laissent un liseré clair dans les coins. */}
          <div
            style={{
              position: 'absolute',
              top: 8,
              left: (470 - layout.width) / 2 + 8,
              width: layout.width,
              height: layout.height,
              borderRadius: 34,
              backgroundColor: INK,
            }}
          />
          <div
            style={{
              width: layout.width,
              height: layout.height,
              display: 'flex',
              padding: layout.border,
              borderRadius: 34,
              backgroundColor: INK,
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: layout.width - 2 * layout.border,
                height: layout.height - 2 * layout.border,
                gap: layout.gap,
                padding: layout.pad,
                borderRadius: 34 - layout.border,
                backgroundColor: CREAM,
              }}
            >
              {rowsOf(layout.rows, vignettes).map((row, i) => (
                <div key={i} style={{ display: 'flex', gap: layout.gap }}>
                  {row.map(({ cell, vignette }, j) => (
                    <Case key={j} cell={cell} vignette={vignette} popys={popys} images={images} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            width: 560,
            marginLeft: 50,
          }}
        >
          <img src={logoDataUrl} alt="" width={400} height={92} />
          <div
            style={{
              display: 'flex',
              marginTop: 18,
              padding: '10px 20px',
              borderRadius: 12,
              backgroundColor: INK,
              color: YOLK,
              fontSize: 26,
              letterSpacing: 1.5,
              transform: 'rotate(-3deg)',
            }}
          >
            BOÎTE COMPLÈTE
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 26,
              fontFamily: 'GasoekOne, Noto',
              fontSize: nameSize(name),
              lineHeight: 1,
            }}
          >
            {name}
          </div>
          <div style={{ display: 'flex', marginTop: 20, fontSize: 30, lineHeight: 1.2 }}>
            {owner}
          </div>
          <div style={{ display: 'flex', marginTop: 12, fontSize: 25, opacity: 0.8 }}>
            {address}
          </div>
        </div>
      </div>,
      {
        ...size,
        fonts: [
          { name: 'GasoekOne', data: gasoek, weight: 900 as const, style: 'normal' as const },
          { name: 'Fredoka', data: fredoka, weight: 700 as const, style: 'normal' as const },
          ...(fallbackFont
            ? [
                {
                  name: 'Noto',
                  data: fallbackFont,
                  weight: 700 as const,
                  style: 'normal' as const,
                },
              ]
            : []),
        ],
      },
    ),
  };
}

/** Le nom de la série, plus petit quand il est long : il tient sur deux lignes. */
function nameSize(name: string): number {
  if (name.length <= 11) return 76;
  if (name.length <= 20) return 60;
  return 46;
}

function quoteText(v: CoreVignette): string {
  const text = normalizeForOg(v.quote ?? '');
  return text.length > 60 ? `${text.slice(0, 59).trimEnd()}…` : text;
}

/** Les cases rangée par rangée, chacune avec sa vignette. */
function rowsOf(rows: ShareCell[][], vignettes: readonly CoreVignette[]) {
  let k = 0;
  return rows.map((row) =>
    row.flatMap((cell) => {
      const vignette = vignettes[k];
      k += 1;
      return vignette ? [{ cell, vignette }] : [];
    }),
  );
}

async function popyDataUrls(vignettes: readonly CoreVignette[]): Promise<Map<string, string>> {
  const moods = new Set<string>(['content']);
  for (const v of vignettes) if (v.kind === 'popy' && v.mood) moods.add(v.mood);
  const entries = await Promise.all(
    [...moods].map(async (m) => [m, await brandPngDataUrl(`mascot/popy-${m}.png`)] as const),
  );
  return new Map(entries.filter((e): e is readonly [string, string] => e[1] !== null));
}

/** Une vignette de la boîte : son cadre, sa teinte, son sujet, sa rareté. */
function Case({
  cell,
  vignette,
  popys,
  images,
}: {
  cell: ShareCell;
  vignette: CoreVignette;
  popys: Map<string, string>;
  images: Map<string, string>;
}) {
  const inset = 6;
  const width = cell.width - 2 * inset;
  // Le nom prend le bas d'une grande case, comme au dessin : 59 des 88 à l'image.
  const label = cell.named ? Math.round((cell.height - 2 * inset) * 0.24) : 0;
  const height = cell.height - 2 * inset - (label ? label + 4 : 0);
  const pip = Math.round(Math.max(24, cell.width * 0.17));
  const rarity = RARETES[vignette.rarity];
  // Le numéro d'une légendaire de salon (46) : le sceau, sans son total.
  const serial = vignette.serial?.split('/')[0];
  const stamp = Math.round(Math.max(30, cell.width * 0.28));
  return (
    <div
      style={{
        width: cell.width,
        height: cell.height,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        padding: inset - 1.5,
        border: `1.5px solid ${INK}`,
        borderRadius: 11,
        backgroundColor: PAPER,
      }}
    >
      <div
        style={{
          position: 'relative',
          width,
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          borderRadius: 7,
          backgroundColor: TINTS[vignette.tint],
        }}
      >
        <Subject vignette={vignette} width={width} height={height} popys={popys} images={images} />
        {vignette.rarity === 'brillante' ? (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width,
              height,
              display: 'flex',
              backgroundImage:
                'linear-gradient(115deg, rgba(255,255,255,0) 58%, rgba(255,255,255,0.6) 58%, rgba(255,255,255,0.6) 68%, rgba(255,255,255,0) 68%, rgba(255,255,255,0) 72%, rgba(255,255,255,0.6) 72%, rgba(255,255,255,0.6) 76%, rgba(255,255,255,0) 76%)',
            }}
          />
        ) : null}
        <div
          style={{
            position: 'absolute',
            top: 5,
            left: 5,
            width: pip,
            height: pip,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: pip / 2,
            backgroundColor: INK,
          }}
        >
          <svg
            viewBox="0 0 256 256"
            width={Math.round(pip * 0.56)}
            height={Math.round(pip * 0.56)}
            fill={RARITY_COLORS[vignette.rarity]}
          >
            <path d={pictoPath(rarity.picto)} />
          </svg>
        </div>
        {serial ? (
          <div
            style={{
              position: 'absolute',
              right: 5,
              bottom: 5,
              minWidth: stamp,
              height: stamp,
              padding: '0 6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: stamp / 2,
              backgroundColor: SERIAL,
              color: PAPER,
              fontFamily: 'GasoekOne, Noto',
              fontSize: Math.round(stamp * 0.46),
            }}
          >
            {serial}
          </div>
        ) : null}
      </div>
      {label ? (
        <div
          style={{
            width,
            height: label,
            display: 'flex',
            alignItems: 'center',
            paddingLeft: 8,
            fontSize: Math.min(20, Math.floor((width - 16) / (vignette.name.length * 0.56))),
          }}
        >
          {normalizeForOg(vignette.name)}
        </div>
      ) : null}
    </div>
  );
}

/** Le tracé d'un pictogramme du noyau, qui ne contient qu'un `path`. */
function pictoPath(name: keyof typeof PICTO): string {
  return /d="([^"]+)"/.exec(PICTO[name])?.[1] ?? '';
}

/** Ce que montre la fenêtre : une Popy, une photo détourée ou pleine, une image 16:9, une réplique. */
function Subject({
  vignette,
  width,
  height,
  popys,
  images,
}: {
  vignette: CoreVignette;
  width: number;
  height: number;
  popys: Map<string, string>;
  images: Map<string, string>;
}) {
  if (vignette.kind === 'quote') {
    const text = quoteText(vignette);
    return (
      <div
        style={{
          display: 'flex',
          width: width - 20,
          justifyContent: 'center',
          textAlign: 'center',
          fontSize: Math.round(width * (text.length > 30 ? 0.115 : 0.15)),
          lineHeight: 1.12,
        }}
      >
        {`«\u00a0${text}\u00a0»`}
      </div>
    );
  }
  const image = vignette.src ? images.get(vignette.src) : undefined;
  if (image && vignette.kind === 'full') {
    return <img src={image} alt="" width={width} height={height} style={{ objectFit: 'cover' }} />;
  }
  if (image && vignette.kind === 'photo') {
    return (
      <img
        src={image}
        alt=""
        width={width}
        height={Math.round(height * 0.86)}
        style={{ objectFit: 'contain', objectPosition: 'bottom', alignSelf: 'flex-end' }}
      />
    );
  }
  if (image) {
    const w = Math.round(width * 0.92);
    return (
      <img
        src={image}
        alt=""
        width={w}
        height={Math.round((w * 9) / 16)}
        style={{ objectFit: 'cover', borderRadius: 5, border: `1.5px solid ${INK}` }}
      />
    );
  }
  const popy = popys.get(vignette.mood ?? 'content') ?? popys.get('content');
  const side = Math.round(width * 0.76);
  return popy ? <img src={popy} alt="" width={side} height={side} /> : null;
}
