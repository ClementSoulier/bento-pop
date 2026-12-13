/**
 * Le dessin d'une vignette et d'une boîte, chantier 43 (§7.1 de
 * `docs/UX-43-ALBUM-VIGNETTES.md`) : l'aperçu du back-office, au cadre du
 * design.
 *
 * Repris de `docs/design-2-5/design-system/code-source/2-5/src/collection/core.js`,
 * le noyau que le design a livré pour l'app, le back-office, le site et
 * l'impression : mêmes classes, mêmes mesures (`--u`, un millimètre de la
 * carte de 63 × 88), même texte pour le lecteur d'écran. Tapé, et réduit à ce
 * que montre le 43 : ni la carte à code ni la carte imprimée (46), ni les
 * dégradés des maquettes. La feuille qui va avec est `vignette.css`, à côté.
 *
 * Rend du HTML, tout texte échappé par `esc` : le back-office (`VignetteFrame`)
 * et le site (chantier 48) l'insèrent tel quel. Déplacé du back-office au
 * paquet partagé au 48, sans changer une ligne du dessin.
 */
import {
  BOX_ROWS,
  vignetteQuoteMeta,
  type CatalogueVignette,
  type VignetteSerial,
} from '@bento-pop/supabase-mobile/bento';
import type { VignetteRarity } from '@bento-pop/supabase-mobile/types';

/** Pictogrammes Phosphor (MIT), par « nom/graisse » : ceux du 43. */
/** Les pictogrammes Phosphor (MIT) du dessin ; l'aperçu d'une boîte partagée du site les reprend. */
export const PICTO = {
  'circle/fill': '<path d="M232,128A104,104,0,1,1,128,24,104.13,104.13,0,0,1,232,128Z"/>',
  'diamond/fill':
    '<path d="M240,128a15.85,15.85,0,0,1-4.67,11.28l-96.05,96.06a16,16,0,0,1-22.56,0h0l-96-96.06a16,16,0,0,1,0-22.56l96.05-96.06a16,16,0,0,1,22.56,0l96.05,96.06A15.85,15.85,0,0,1,240,128Z"/>',
  'sparkle/fill':
    '<path d="M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z"/>',
  'crown-simple/fill':
    '<path d="M239.75,90.81c0,.11,0,.21-.07.32L217,195a16,16,0,0,1-15.72,13H54.71A16,16,0,0,1,39,195L16.32,91.13c0-.11-.05-.21-.07-.32A16,16,0,0,1,44,77.39l33.67,36.29,35.8-80.29a1,1,0,0,0,0-.1,16,16,0,0,1,29.06,0,1,1,0,0,0,0,.1l35.8,80.29L212,77.39a16,16,0,0,1,27.71,13.42Z"/>',
  'seal-check/fill':
    '<path d="M225.86,102.82c-3.77-3.94-7.67-8-9.14-11.57-1.36-3.27-1.44-8.69-1.52-13.94-.15-9.76-.31-20.82-8-28.51s-18.75-7.85-28.51-8c-5.25-.08-10.67-.16-13.94-1.52-3.56-1.47-7.63-5.37-11.57-9.14C146.28,23.51,138.44,16,128,16s-18.27,7.51-25.18,14.14c-3.94,3.77-8,7.67-11.57,9.14C88,40.64,82.56,40.72,77.31,40.8c-9.76.15-20.82.31-28.51,8S41,67.55,40.8,77.31c-.08,5.25-.16,10.67-1.52,13.94-1.47,3.56-5.37,7.63-9.14,11.57C23.51,109.72,16,117.56,16,128s7.51,18.27,14.14,25.18c3.77,3.94,7.67,8,9.14,11.57,1.36,3.27,1.44,8.69,1.52,13.94.15,9.76.31,20.82,8,28.51s18.75,7.85,28.51,8c5.25.08,10.67.16,13.94,1.52,3.56,1.47,7.63,5.37,11.57,9.14C109.72,232.49,117.56,240,128,240s18.27-7.51,25.18-14.14c3.94-3.77,8-7.67,11.57-9.14,3.27-1.36,8.69-1.44,13.94-1.52,9.76-.15,20.82-.31,28.51-8s7.85-18.75,8-28.51c.08-5.25.16-10.67,1.52-13.94,1.47-3.56,5.37-7.63,9.14-11.57C232.49,146.28,240,138.44,240,128S232.49,109.73,225.86,102.82Zm-52.2,6.84-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z"/>',
} as const;

type PictoName = keyof typeof PICTO;

/** Échappe un texte pour du HTML (contenu et attributs). */
export function esc(s: unknown): string {
  return String(s == null ? '' : s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

/** Un pictogramme en SVG, à la couleur du texte. */
function picto(name: PictoName, size?: number): string {
  const sz = size ? ` width="${size}" height="${size}"` : '';
  return `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"${sz}>${PICTO[name]}</svg>`;
}

/** Les quatre raretés du design (D5, D13) : un nom et un pictogramme, jamais la couleur seule. */
export const RARETES = {
  courante: { label: 'Courante', picto: 'circle/fill' },
  rare: { label: 'Rare', picto: 'diamond/fill' },
  brillante: { label: 'Brillante', picto: 'sparkle/fill' },
  legendaire: { label: 'Légendaire', picto: 'crown-simple/fill' },
} as const satisfies Record<string, { label: string; picto: PictoName }>;

export type Rarete = keyof typeof RARETES;

/** Les sept teintes du garde-manger que le cadre accepte (§12.2 de la roadmap). */
export const TEINTES = ['yolk', 'ume', 'thon', 'sakura', 'shiso', 'ramune', 'wasabi'] as const;

export type Teinte = (typeof TEINTES)[number];

/**
 * Les dispositions E1 (D15) : des rangées de vignettes entières, `[nombre de
 * vignettes de la rangée, largeur en sixièmes]`, celles du paquet partagé.
 */
export const DISPOSITIONS = BOX_ROWS;

const r2 = (x: number) => Math.round(x * 1000) / 1000;
const rarete = (r: string | undefined): Rarete => (r && r in RARETES ? (r as Rarete) : 'courante');
const teinte = (t: string | undefined): Teinte =>
  TEINTES.includes(t as Teinte) ? (t as Teinte) : 'yolk';

/** Une vignette, dans les mots du design. */
export type CoreVignette = {
  /**
   * Une Popy, une photo détourée, une photo pleine (qui remplit la fenêtre,
   * ajoutée au design au lot 4 bis), une image 16:9, une réplique.
   */
  kind: 'popy' | 'photo' | 'full' | 'image' | 'quote';
  /** La Popy, son fichier : `content`, `diable`… */
  mood?: string | null;
  /** L'image : la photo détourée, la photo pleine ou l'image 16:9. */
  src?: string | null;
  quote?: string | null;
  /** « Ép. 138 · 17 déc. 2026 ». */
  quoteMeta?: string | null;
  name: string;
  series: string;
  number?: number | null;
  total?: number | null;
  rarity: Rarete;
  tint: Teinte;
  /** Le texte du dos. */
  back?: string | null;
  provenance?: string | null;
  /** « 37/200 », une légendaire (46). */
  serial?: string | null;
  /** Le salon qui la donne (46) : son logo, sinon son nom. */
  eventLogo?: string | null;
  eventName?: string | null;
  /** Le verso d'une carte à code (46, e05) : ses 8 signes et l'image de son QR. */
  code?: string | null;
  qr?: string | null;
};

export type VignetteOptions = {
  side?: 'recto' | 'verso' | 'dos' | 'code';
  /** Au gabarit d'impression, en millimètres : `printHTML` s'en sert. */
  print?: boolean;
  /** Largeur en points ; `--u` en vaut un soixante-troisième. */
  width?: number;
  size?: 'm' | 's';
  /** Pas encore obtenue : la case vide, en silhouette. */
  empty?: boolean;
  count?: number;
  isNew?: boolean;
  /** Sans animation (le reflet de la brillante). */
  static?: boolean;
  tag?: 'span' | 'button' | 'div';
  hidden?: boolean;
  label?: string;
  popySrc: (mood: string) => string;
  logoSrc?: string;
  className?: string;
};

function serialText(serial: string | null | undefined) {
  const m = String(serial || '').match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
  return m ? { n: m[1] ?? '', total: m[2] ?? '' } : null;
}

/** Ce que lit le lecteur d'écran (§9 du design) : nom, série, numéro, rareté, « pas encore obtenue ». */
export function vignetteLabel(
  v: CoreVignette,
  o: { side?: string; empty?: boolean; count?: number; isNew?: boolean } = {},
): string {
  const R = RARETES[rarete(v.rarity)].label.toLowerCase();
  if (o.side === 'dos') return `Vignette de la série ${v.series || ''}, ${R}`;
  if (o.side === 'code') {
    const copy = serialText(v.serial);
    // Le code s'épelle : « K, 7, M… » ne se lit pas comme un mot.
    return (
      `Verso de la carte ${v.series || ''}` +
      (copy ? `, exemplaire ${copy.n} sur ${copy.total}` : '') +
      `, code ${[...(v.code ?? '')].join(' ')}`
    );
  }
  const parts = [v.name || 'Vignette'];
  if (v.series) parts.push(v.series);
  if (v.number != null && v.total != null) parts.push(`${v.number} sur ${v.total}`);
  parts.push(R);
  const s = serialText(v.serial);
  if (s && !o.empty) parts.push(`exemplaire ${s.n} sur ${s.total}`);
  if (o.empty) {
    parts.push('pas encore obtenue');
    if (v.provenance) parts.push(v.provenance);
  } else if ((o.count ?? 1) > 1) parts.push(`${o.count} exemplaires`);
  if (o.isNew && !o.empty) parts.push('nouvelle');
  if (o.side === 'verso' && v.back) parts.push(`au dos : ${v.back}`);
  return parts.join(', ');
}

/**
 * Les collines du paysage d'une photo pleine absente, en part de la fenêtre
 * (100 × 100, étiré) : les mêmes que dans l'app (`SCENE` de
 * `vignette-geometry.ts`).
 */
const SCENE_HILLS = 'M0,100 L0,78 L34,50 L52,66 L70,54 L100,80 L100,100 Z';

/** Le contenu de la fenêtre : une Popy, une photo détourée ou pleine, une image 16:9 ou une réplique (§12.2). */
function contentHTML(v: CoreVignette, o: VignetteOptions, empty: boolean): string {
  const mask = (src: string) =>
    `-webkit-mask-image: url(&quot;${esc(src)}&quot;); mask-image: url(&quot;${esc(src)}&quot;);`;
  if (v.kind === 'popy') {
    const src = o.popySrc(v.mood || 'content');
    if (empty) return `<span class="mbp-vg__popy mbp-vg__sil" style="${mask(src)}"></span>`;
    return `<span class="mbp-vg__popy"><img src="${esc(src)}" alt="" draggable="false"></span>`;
  }
  if (v.kind === 'photo') {
    if (v.src) {
      if (empty) return `<span class="mbp-vg__cutout mbp-vg__sil" style="${mask(v.src)}"></span>`;
      return `<span class="mbp-vg__cutout"><img src="${esc(v.src)}" alt="" draggable="false"></span>`;
    }
    // Sans photo encore : le buste en silhouette du design.
    return '<span class="mbp-vg__bust"><i class="b"></i><i class="h"></i></span>';
  }
  if (v.kind === 'full') {
    // Sans photo, ou pas encore obtenue : un paysage en silhouette.
    if (v.src && !empty) {
      return `<span class="mbp-vg__full"><img src="${esc(v.src)}" alt="" draggable="false"></span>`;
    }
    return (
      '<span class="mbp-vg__scene" aria-hidden="true"><i class="sun"></i>' +
      `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${SCENE_HILLS}"/></svg></span>`
    );
  }
  if (v.kind === 'image') {
    const img = v.src && !empty ? `<img src="${esc(v.src)}" alt="" draggable="false">` : '';
    return `<span class="mbp-vg__screen">${img}</span>`;
  }
  if (empty) return '<span class="mbp-vg__qmark">«</span>';
  return (
    `<span class="mbp-vg__qmark">«</span><span class="mbp-vg__quote"><span class="mbp-vg__qtext">${esc(v.quote)}</span>` +
    (v.quoteMeta ? `<span class="mbp-vg__qmeta">${esc(v.quoteMeta)}</span>` : '') +
    '</span>'
  );
}

/** La pastille de rareté (C1) : pictogramme et mot. */
function pillHTML(r: Rarete, o: { flow?: boolean } = {}): string {
  const R = RARETES[r];
  return `<span class="mbp-vg__pill${o.flow ? ' mbp-vg__pill--flow' : ''}">${picto(R.picto)}<span>${esc(R.label)}</span></span>`;
}

function brandHTML(o: VignetteOptions): string {
  return `<span class="mbp-vg__brand">${o.logoSrc ? `<img class="mbp-vg__logo" src="${esc(o.logoSrc)}" alt="">` : '<span class="mbp-vg__word">Bento Pop</span>'}</span>`;
}

/** Une vignette, en HTML : recto, verso (le texte du dos) ou dos du tirage. */
export function vignetteHTML(v: CoreVignette, o: VignetteOptions): string {
  const side = o.side ?? 'recto';
  const r = rarete(v.rarity);
  const t = teinte(v.tint);
  const empty = !!o.empty && side === 'recto';
  const size = o.size === 's' ? 's' : 'm';
  const u = o.print ? '1mm' : `${r2((o.width ?? 189) / 63)}px`;
  const tag = o.tag === 'button' || o.tag === 'div' ? o.tag : 'span';
  const a = [
    `class="mbp-vg${o.className ? ` ${esc(o.className)}` : ''}"`,
    `data-rarity="${r}"`,
    `data-tint="${t}"`,
    `data-side="${side}"`,
    `data-size="${size}"`,
  ];
  if (empty) a.push('data-empty=""');
  if (o.static) a.push('data-static=""');
  if (o.print) a.push('data-print=""');
  a.push(`style="--u: ${u};"`);
  const label =
    o.label != null ? o.label : vignetteLabel(v, { side, empty, count: o.count, isNew: o.isNew });
  if (tag === 'button') a.unshift('type="button"');
  if (o.hidden) a.push('aria-hidden="true"');
  else if (tag === 'button') a.push(`aria-label="${esc(label)}"`);
  else a.push(`role="img" aria-label="${esc(label)}"`);
  const glint = r === 'brillante' && !empty ? '<span class="mbp-vg__glint"></span>' : '';
  let inner = '';
  if (side === 'recto') {
    const ghost =
      empty && v.number != null ? `<span class="mbp-vg__ghost">${esc(v.number)}</span>` : '';
    const num = v.number != null && v.total != null ? ` · ${esc(v.number)}/${esc(v.total)}` : '';
    const fair =
      !empty && (v.eventLogo || v.eventName)
        ? `<span class="mbp-vg__event">${v.eventLogo ? `<img src="${esc(v.eventLogo)}" alt="">` : esc(v.eventName)}</span>`
        : '';
    inner =
      `<span class="mbp-vg__art"><span class="mbp-vg__stage">${contentHTML(v, o, empty)}</span>${pillHTML(r)}${fair}${ghost}${glint}</span>` +
      `<span class="mbp-vg__label"><span class="mbp-vg__series">${esc(v.series)}${num}</span>` +
      (empty
        ? `<span class="mbp-vg__prov">${esc(v.provenance || 'Pas encore obtenue')}</span>`
        : `<span class="mbp-vg__name">${esc(v.name)}</span>`) +
      '</span>';
    const s = serialText(v.serial);
    if (r === 'legendaire' && s && !empty) {
      inner += `<span class="mbp-vg__stamp"><b>${esc(s.n)}</b><i>/${esc(s.total)}</i></span>`;
    }
  } else if (side === 'verso') {
    const s = serialText(v.serial);
    const num =
      v.number != null && v.total != null
        ? `<span class="mbp-vg__pmeta">N°\u00a0${esc(v.number)} sur ${esc(v.total)}</span>`
        : '';
    const ex =
      s && r === 'legendaire'
        ? `<span class="mbp-vg__pmeta">Exemplaire ${esc(s.n)} sur ${esc(s.total)}</span>`
        : '';
    inner =
      `<span class="mbp-vg__panel"><span class="mbp-vg__head"><span class="mbp-vg__ptitle">${esc(v.series)}</span>${num}${ex}${pillHTML(r, { flow: true })}</span>` +
      (v.back ? `<span class="mbp-vg__back">${esc(v.back)}</span>` : '') +
      '</span>' +
      brandHTML(o) +
      glint;
  } else if (side === 'code') {
    // Le verso d'une carte à code (e05) : le QR, le code en clair, la consigne.
    const s = serialText(v.serial);
    const code = v.code ?? '';
    inner =
      `<span class="mbp-vg__panel mbp-vg__panel--code"><span class="mbp-vg__head"><span class="mbp-vg__ptitle">${esc(v.series)}</span>` +
      (s ? `<span class="mbp-vg__pmeta">Exemplaire ${esc(s.n)} sur ${esc(s.total)}</span>` : '') +
      '</span>' +
      `<span class="mbp-vg__qrtile">${v.qr ? `<img src="${esc(v.qr)}" alt="">` : ''}</span>` +
      `<span class="mbp-vg__code">${esc(code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code)}</span>` +
      '<span class="mbp-vg__howto">Lis le QR avec l’appareil photo du téléphone, ou saisis le code dans l’app\u00a0: Collection, J’ai un code.</span></span>' +
      brandHTML(o);
  } else {
    inner =
      `<span class="mbp-vg__medal">${picto(RARETES[r].picto)}</span>` +
      `<span class="mbp-vg__panel mbp-vg__panel--dos"><span class="mbp-vg__ptitle">${esc(v.series)}</span>${pillHTML(r, { flow: true })}</span>` +
      brandHTML(o) +
      glint;
  }
  return `<${tag} ${a.join(' ')}>${inner}</${tag}>`;
}

/**
 * Une face de la carte imprimée (D18 du 43, e05) : 63 × 88 mm et 3 mm de fond
 * perdu, une planche de 69 × 94 mm. `guides` trace la coupe et la zone sûre.
 */
export function printHTML(v: CoreVignette, o: VignetteOptions & { guides?: boolean }): string {
  const side = o.side ?? 'recto';
  const card = vignetteHTML(v, { ...o, print: true, hidden: true, empty: false, static: true });
  const guides = o.guides
    ? '<span class="mbp-vg-print__trim"></span><span class="mbp-vg-print__safe"></span>'
    : '';
  return (
    `<div class="mbp-vg-print" data-rarity="${rarete(v.rarity)}" data-side="${side}" role="img" aria-label="${esc(vignetteLabel(v, { side }))}">` +
    `<span class="mbp-vg-print__bleed"></span>${card}${guides}</div>`
  );
}

/** Géométrie d'une boîte : largeur d'une vignette sur 2 ou 3 sixièmes du plateau. */
export function boxGeometry(width = 370, mini = false) {
  const border = mini ? 1.5 : 2;
  const pad = mini ? 5 : 8;
  const gap = mini ? 4 : 6;
  const inner = width - 2 * border - 2 * pad;
  const col = (inner - 5 * gap) / 6;
  return { border, pad, gap, inner, col, span: { 2: 2 * col + gap, 3: 3 * col + 2 * gap } };
}

export type BoxItem = CoreVignette & {
  empty?: boolean;
  count?: number;
  isNew?: boolean;
  /** Le back-office : la case qu'on édite, soulignée. */
  current?: boolean;
};

export type BoxOptions = {
  width?: number;
  mini?: boolean;
  header?: boolean;
  heading?: number;
  /** Le couvercle d'une boîte complète : fermé, ouvert ou absent. */
  lid?: 'closed' | 'open' | 'none';
  static?: boolean;
  popySrc: (mood: string) => string;
  logoSrc?: string;
};

/**
 * Une boîte (une série), en HTML : rangées E1, cases vides en silhouette,
 * doubles « ×3 », couvercle quand elle est complète. Jamais interactive au
 * back-office.
 */
export function boxHTML(
  b: { title: string; tint?: string; items: BoxItem[]; illustration?: string | null },
  o: BoxOptions,
): string {
  const items = b.items.slice(0, 9);
  const n = Math.max(1, items.length);
  const mini = !!o.mini;
  const W = o.width ?? 370;
  const g = boxGeometry(W, mini);
  const owned = items.filter((i) => !i.empty).length;
  const complete = owned === n && items.length > 0;
  const lid = o.lid || (complete ? 'closed' : 'none');
  const lidClosed = complete && lid === 'closed';
  let k = 0;
  const rows = (DISPOSITIONS[n] ?? [])
    .map(([count, span]) => {
      let cells = '';
      for (let j = 0; j < count; j += 1) {
        const it = items[k];
        k += 1;
        if (!it) continue;
        const vo: VignetteOptions = {
          width: g.span[span],
          size: span === 3 ? 'm' : 's',
          empty: !!it.empty,
          hidden: true,
          static: o.static,
          popySrc: o.popySrc,
          logoSrc: o.logoSrc,
        };
        const badges =
          (!mini && !it.empty && (it.count ?? 1) > 1
            ? `<span class="mbp-vgb__count" aria-hidden="true">×${esc(it.count)}</span>`
            : '') +
          (!mini && it.isNew && !it.empty
            ? '<span class="mbp-vgb__new" aria-hidden="true">Nouvelle</span>'
            : '');
        const label = vignetteLabel(it, { empty: !!it.empty, count: it.count, isNew: it.isNew });
        const style = `style="--u: ${r2(g.span[span] / 63)}px;${it.current ? ' outline: 3px solid var(--ume-500); outline-offset: 3px; border-radius: 12px;' : ''}"`;
        cells += `<span class="mbp-vgb__case" ${style} role="img" aria-label="${esc(label)}">${vignetteHTML(it, vo)}${badges}</span>`;
      }
      return `<span class="mbp-vgb__row">${cells}</span>`;
    })
    .join('');
  const t = teinte(b.tint);
  const H = Math.min(6, Math.max(2, o.heading ?? 3));
  const head =
    o.header === false
      ? ''
      : `<div class="mbp-vgb__head"><h${H} class="mbp-vgb__title">${esc(b.title)}</h${H}>` +
        (complete && lid !== 'closed'
          ? `<span class="mbp-vgb__done">${picto('seal-check/fill')}<span>Complète</span></span>`
          : '') +
        `<span class="mbp-vgb__total" aria-label="${owned} vignettes sur ${n}">${owned}/${n}</span></div>`;
  let lidHTML = '';
  if (lidClosed) {
    const ill = b.illustration
      ? ` style="background-image: url(&quot;${esc(b.illustration)}&quot;);"`
      : '';
    lidHTML =
      `<span class="mbp-vgb__lid${b.illustration ? ' has-illustration' : ''}" data-tint="${t}" aria-hidden="true"${ill}>` +
      '<span class="mbp-vgb__band"></span>' +
      `<span class="mbp-vgb__lidlabel"><span class="mbp-vgb__lidtitle">${esc(b.title)}</span>` +
      `<span class="mbp-vgb__lidmeta">${picto('seal-check/fill')}<span>Complète · ${n}/${n}</span></span></span></span>`;
  }
  const plateStyle = `style="width: ${W}px; --gap: ${g.gap}px;"`;
  const plateA = lidClosed ? ' aria-hidden="true"' : '';
  return (
    `<div class="mbp-vgb${mini ? ' mbp-vgb--mini' : ''}${lidClosed ? ' is-closed' : ''}" data-tint="${t}">${head}` +
    `<div class="mbp-vgb__wrap" style="width: ${W}px;"><div class="mbp-plate${mini ? ' mbp-plate--mini' : ''} mbp-vgb__plate" ${plateStyle}${plateA}>${rows}</div>${lidHTML}</div></div>`
  );
}

/** Les raretés de la base, dans les mots du design. */
const RARITY_TO_CORE: Record<VignetteRarity, Rarete> = {
  common: 'courante',
  rare: 'rare',
  shiny: 'brillante',
  legendary: 'legendaire',
};

/**
 * Une vignette de la base (le back-office, le catalogue du site), dans les
 * mots du dessin du design. Du back-office au paquet partagé au chantier 48,
 * pour que le site dessine la même vignette.
 */
export function toCoreVignette(
  v: Pick<
    CatalogueVignette,
    | 'name'
    | 'content'
    | 'popy'
    | 'imageUrl'
    | 'quoteText'
    | 'quoteEpisode'
    | 'quoteDate'
    | 'tint'
    | 'rarity'
    | 'provenance'
    | 'backText'
  > & { number?: number | null; event?: CatalogueVignette['event'] },
  series: { name: string; size: number },
  /** Le numéro de l'exemplaire d'une légendaire de salon (46). */
  serial?: VignetteSerial | null,
): CoreVignette {
  const kind =
    v.content === 'cutout'
      ? 'photo'
      : v.content === 'full'
        ? 'full'
        : v.content === 'wide'
          ? 'image'
          : v.content === 'quote'
            ? 'quote'
            : 'popy';
  return {
    kind,
    mood: v.popy,
    src: v.imageUrl,
    quote: v.quoteText,
    quoteMeta: vignetteQuoteMeta(v.quoteEpisode, v.quoteDate),
    name: v.name,
    series: series.name,
    number: v.number ?? null,
    total: series.size,
    rarity: RARITY_TO_CORE[v.rarity],
    tint: v.tint,
    back: v.backText,
    provenance: v.provenance,
    serial: serial ? `${serial.number}/${serial.total}` : null,
    eventLogo: v.event?.logoUrl ?? null,
    eventName: v.event?.name ?? null,
  };
}
