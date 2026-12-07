// Mon Bento Pop 2.5 · les composants de la collection (chantiers 43 à 45).
// Le cadre et les boîtes sont rendus par le noyau sans React (collection/core.js), le même que le composant web
// du back-office, du site, de l'écran du stand et du PDF d'impression : un seul dessin, partout.
import { h, Fragment, base, cx, truthy, num, popySrc, Picto } from './shared.js';
import { vignetteHTML, boxHTML, printHTML, vignetteLabel, RARETES, CHANCES, rarete, picto } from './collection/core.js';
import { wrapSVG, ORIGINES, EMBALLAGES, CARD_SPOT } from './collection/capsule.js';

const logoSrc = () => (base.Logo ? base.Logo({ height: 28 }).props.src : '');
const parse = (v) => {
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch (e) { return v; }
};
const arr = (v) => { const x = parse(v); return Array.isArray(x) ? x : []; };

function vData(p) {
  return {
    kind: p.kind, mood: p.mood, src: p.src, art: p.art, ep: p.ep, duration: p.duration, quote: p.quote, quoteMeta: p.quoteMeta,
    name: p.name, series: p.series, number: p.number, total: p.total, rarity: p.rarity, tint: p.tint,
    back: p.back, provenance: p.provenance, serial: p.serial,
    eventName: p.eventName, eventLogo: p.eventLogo, code: p.code, qr: p.qr, howto: p.howto,
  };
}

/** Une vignette (D12, D13) : recto, verso, dos anonyme du tirage ; taille M ou S ; pas encore obtenue. */
export function Vignette(p) {
  const o = {
    side: p.side, width: num(p.width, 189), size: p.size, empty: truthy(p.empty), count: num(p.count, 1), isNew: truthy(p.isNew),
    static: truthy(p.static), tag: truthy(p.interactive) ? 'button' : 'span', label: p.label, popySrc, logoSrc: logoSrc(),
  };
  return h('span', { className: cx('mbp-vg-host', p.className), style: p.style, dangerouslySetInnerHTML: { __html: vignetteHTML(vData(p), o) } });
}

/** La carte imprimée : 69 × 94 mm (63 × 88 et 3 mm de fond perdu), avec les repères de coupe et de zone sûre si guides. */
export function VignettePrint(p) {
  const o = { side: p.side, guides: truthy(p.guides), popySrc, logoSrc: logoSrc() };
  return h('div', { className: 'mbp-vg-print-host', style: { zoom: num(p.zoom, 1) }, dangerouslySetInnerHTML: { __html: printHTML(vData(p), o) } });
}

/** Une boîte (une série) : rangées E1, cases vides en silhouette, doubles, couvercle quand elle est complète. */
export function VignetteBox(p) {
  const b = { title: p.title, tint: p.tint, items: arr(p.items), illustration: p.illustration, art: p.art };
  const o = {
    width: num(p.width, 370), lid: p.lid, header: p.header == null ? true : truthy(p.header), heading: num(p.heading, 3),
    interactive: p.interactive == null ? true : truthy(p.interactive), static: truthy(p.static), popySrc, logoSrc: logoSrc(),
  };
  return h('div', { className: cx('mbp-vgb-host', p.className), style: p.style, dangerouslySetInnerHTML: { __html: boxHTML(b, o) } });
}

/** L'étagère de l'album (v01) : les boîtes en petit, deux par rangée, avec leur nom et leur progression. */
export function BoxShelf(p) {
  const boxes = arr(p.boxes);
  const W = num(p.width, 370);
  const cols = Math.max(1, num(p.columns, 2));
  const gap = num(p.gap, 14);
  const cell = (W - gap * (cols - 1)) / cols;
  return h('div', { className: 'mbp-shelf', role: 'list', style: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, columnGap: gap } }, boxes.map((b, i) => {
    const items = b.items || [];
    const owned = items.filter((x) => !x.empty).length;
    const n = items.length;
    const done = n > 0 && owned === n;
    const html = boxHTML({ ...b, items }, { width: cell, mini: true, header: false, interactive: false, lid: done ? 'closed' : 'none', static: true, popySrc, logoSrc: logoSrc() });
    const meta = done ? 'Complète' : `${owned}/${n}`;
    const label = `${b.title}, ${done ? 'boîte complète' : `${owned} vignettes sur ${n}`}${b.note ? `, ${b.note}` : ''}`;
    return h('div', { key: i, role: 'listitem', className: 'mbp-shelf__item' },
      h('button', { type: 'button', className: 'mbp-shelf__cell', 'aria-label': label },
        h('span', { className: 'mbp-shelf__box', 'aria-hidden': 'true', dangerouslySetInnerHTML: { __html: html } }),
        h('span', { className: 'mbp-shelf__caption', 'aria-hidden': 'true' },
          h('span', { className: 'mbp-shelf__title' }, b.title),
          h('span', { className: cx('mbp-shelf__meta', done && 'is-done') }, done ? h(Picto, { name: 'seal-check/fill', size: 14 }) : null, meta, b.note ? ` · ${b.note}` : ''))));
  }));
}

/** La pastille de rareté, en taille d'interface (fiche, listes, chances). */
export function RarityPill({ rarity = 'courante', size = 'm', className }) {
  const r = rarete(rarity);
  return h('span', { className: cx('mbp-rarity', size === 's' && 'mbp-rarity--s', className), 'data-rarity': r },
    h('span', { className: 'mbp-rarity__picto', 'aria-hidden': 'true', dangerouslySetInnerHTML: { __html: picto(RARETES[r].picto) } }),
    h('span', null, RARETES[r].label));
}

/** Les chances d'une capsule tirée au hasard (D2, D17) : toujours à côté d'une capsule au hasard. */
export function CapsuleOdds({ variant = 'inline', className }) {
  const label = `Chances : ${CHANCES.map(([r, c]) => `${RARETES[r].label.toLowerCase()} ${c}\u202f%`).join(', ')}`;
  if (variant === 'table') {
    return h('div', { className: cx('mbp-odds mbp-odds--table', className), role: 'table', 'aria-label': 'Ce que contient une capsule' },
      CHANCES.map(([r, c]) => h('div', { key: r, className: 'mbp-odds__row', role: 'row' },
        h('span', { role: 'cell', className: 'mbp-odds__who' }, h(RarityPill, { rarity: r })),
        h('span', { role: 'cell', className: 'mbp-odds__bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${c}%` } })),
        h('span', { role: 'cell', className: 'mbp-odds__pct' }, `${c}\u202f%`))),
      h('div', { className: 'mbp-odds__row mbp-odds__row--never', role: 'row' },
        h('span', { role: 'cell', className: 'mbp-odds__who' }, h(RarityPill, { rarity: 'legendaire' })),
        h('span', { role: 'cell', className: 'mbp-odds__never' }, 'Jamais dans une capsule\u00a0: seulement sur un événement')));
  }
  return h('p', { className: cx('mbp-odds', className), 'aria-label': label },
    h('span', { className: 'mbp-odds__lead', 'aria-hidden': 'true' }, 'Chances'),
    CHANCES.map(([r, c]) => h('span', { key: r, className: 'mbp-odds__item', 'aria-hidden': 'true' },
      h('span', { className: 'mbp-odds__picto', dangerouslySetInnerHTML: { __html: picto(RARETES[r].picto) } }), `${RARETES[r].label} ${c}\u202f%`)));
}

/** Un emballage et son état (D14) ; à l'ouverture (open2), le dos de la vignette sort de l'emballage. */
export function CapsuleWrap(p) {
  const size = num(p.size, 240);
  const wrap = EMBALLAGES[p.wrap] ? p.wrap : 'capsule';
  const origin = ORIGINES[p.origin] ? p.origin : 'semaine';
  const card = parse(p.card);
  const spot = CARD_SPOT[wrap];
  const k = size / 240;
  const label = p.label || `${ORIGINES[origin].long}, emballage ${EMBALLAGES[wrap]}`;
  return h('div', { className: cx('mbp-capstage', p.className), style: { width: size, height: size, ...p.style }, role: 'img', 'aria-label': label },
    h('span', { className: 'mbp-capstage__svg', dangerouslySetInnerHTML: { __html: wrapSVG({ wrap, state: p.state, origin, progress: num(p.progress, 0) }) } }),
    card && p.state === 'open2' ? h('span', {
      className: 'mbp-capstage__card',
      style: { left: (spot.x - spot.w / 2) * k, top: (spot.y - (spot.w * 88 / 63) / 2) * k, transform: `rotate(${spot.rot}deg)` },
      dangerouslySetInnerHTML: { __html: vignetteHTML(card, { side: 'dos', width: spot.w * k, hidden: true, static: true, popySrc, logoSrc: logoSrc() }) },
    }) : null);
}

/** « Une capsule t'attend » (k01) : l'emballage, d'où elle vient, les chances, et le bouton pour l'ouvrir. */
export function CapsuleCard(p) {
  const origin = ORIGINES[p.origin] ? p.origin : 'semaine';
  const count = num(p.count, 1);
  const random = origin !== 'edition' && !truthy(p.fixed);
  return h('section', { className: 'mbp-capcard', 'aria-label': p.title || 'Une capsule t’attend' },
    h('div', { className: 'mbp-capcard__top' },
      h('div', { className: 'mbp-capcard__stage' },
        h(CapsuleWrap, { wrap: p.wrap || 'capsule', origin, state: p.state || 'closed', size: 92, label: ORIGINES[origin].long }),
        count > 1 ? h('span', { className: 'mbp-capcard__count', 'aria-hidden': 'true' }, `×${count}`) : null),
      h('div', { className: 'mbp-capcard__body' },
        h('span', { className: 'mbp-capcard__eyebrow' }, p.eyebrow || ORIGINES[origin].long),
        h('h3', { className: 'mbp-capcard__title' }, p.title || (count > 1 ? `${count} capsules t’attendent` : 'Une capsule t’attend')),
        p.detail ? h('p', { className: 'mbp-capcard__detail' }, p.detail) : null)),
    random ? h('div', { className: 'mbp-capcard__odds' }, h(CapsuleOdds, null), p.oddsLink ? h('button', { type: 'button', className: 'mbp-capcard__link' }, p.oddsLink) : null) : null,
    p.action === 'none' ? null : h(base.Button, { variant: p.variant || 'primary', block: true, icon: p.icon }, p.action || 'Ouvrir'));
}

/** Une ligne de « Tes capsules » (k02) : l'emballage en petit, la provenance, les chances si elle est au hasard. */
export function CapsuleRow(p) {
  const origin = ORIGINES[p.origin] ? p.origin : 'semaine';
  const random = origin !== 'edition' && !truthy(p.fixed);
  return h('button', { type: 'button', className: 'mbp-caprow' },
    h('span', { className: 'mbp-caprow__stage' }, h(CapsuleWrap, { wrap: p.wrap || 'capsule', origin, state: 'closed', size: 64, label: ORIGINES[origin].long })),
    h('span', { className: 'mbp-caprow__body' },
      h('span', { className: 'mbp-caprow__title' }, p.title || ORIGINES[origin].long),
      p.detail ? h('span', { className: 'mbp-caprow__detail' }, p.detail) : null,
      random ? h(CapsuleOdds, null) : null),
    h(Picto, { name: 'caret-right/bold', size: 20, className: 'mbp-caprow__chev' }));
}

/** Une bulle d'explication (A1 : « Tes notifs sont ici maintenant »), posée près de ce qu'elle désigne. */
export function Coachmark(p) {
  const pos = {};
  ['top', 'left', 'right', 'bottom'].forEach((k) => { if (p[k] != null && p[k] !== '') pos[k] = num(p[k], 0); });
  return h('div', {
    className: cx('mbp-coach', p.arrow === 'bottom' && 'mbp-coach--below'), role: 'status',
    style: { ...pos, width: num(p.width, 270), '--arrow-x': `${num(p.arrowX, 230)}px` },
  },
    p.title ? h('p', { className: 'mbp-coach__title' }, p.title) : null,
    p.message ? h('p', { className: 'mbp-coach__text' }, p.message) : null,
    h('div', { className: 'mbp-coach__foot' }, h(base.Button, { variant: 'inverse', size: 'md' }, p.action || 'Compris')));
}

/** L'entrée de la Collection sur un profil (v11) : le compte, la progression, quelques vignettes. */
export function CollectionCard(p) {
  const items = arr(p.items).slice(0, 4);
  const count = num(p.count, 0), total = num(p.total, 0), complete = num(p.complete, 0);
  const meta = `${count} vignette${count > 1 ? 's' : ''} sur ${total}` + (complete ? ` · ${complete} boîte${complete > 1 ? 's' : ''} complète${complete > 1 ? 's' : ''}` : '');
  const title = p.title || 'Collection';
  return h('button', { type: 'button', className: 'mbp-colcard', 'aria-label': `${title}, ${meta}` },
    h('span', { className: 'mbp-colcard__head', 'aria-hidden': 'true' },
      h('span', { className: 'mbp-colcard__titles' }, h('span', { className: 'mbp-colcard__title' }, title), h('span', { className: 'mbp-colcard__meta' }, meta)),
      h(Picto, { name: 'caret-right/bold', size: 20 })),
    items.length ? h('span', { className: 'mbp-colcard__strip', 'aria-hidden': 'true' }, items.map((v, i) => h('span', {
      key: i, className: 'mbp-colcard__v',
      dangerouslySetInnerHTML: { __html: vignetteHTML(v, { width: num(p.itemWidth, 72), size: 's', hidden: true, static: true, popySrc, logoSrc: logoSrc() }) },
    }))) : null);
}

/* ---------- La barre d'onglets (A1) ---------- */
const TABS_20 = [['table', 'La table', 'bowl-steam'], ['trouver', 'Trouver', 'magnifying-glass'], ['compose', 'Compose', 'plus'], ['notifs', 'Notifs', 'bell'], ['profil', 'Profil', null]];

/**
 * La barre d'onglets. 2.5 : collection remplace Notifs par Collection (A1) ; capsules pose le point d'une capsule qui attend.
 * Collection coupée à distance : sans collection, la barre est exactement celle de la 2.0.0.
 */
export function TabBar({ active = 'compose', notifs, collection, capsules, mood = 'content', color = 'yolk' }) {
  const col = truthy(collection);
  const n = num(notifs, 0), c = num(capsules, 0);
  const tabs = TABS_20.map((t) => (col && t[0] === 'notifs' ? ['collection', 'Collection', null] : t));
  return h('nav', { className: 'mbp-tabbar', 'aria-label': 'Navigation principale' }, tabs.map(([key, label, icon]) => {
    const on = key === active;
    let ic;
    if (key === 'compose') ic = h('span', { className: 'mbp-tab__compose' }, h(base.Icon, { name: 'plus', size: 22, weight: 'bold' }));
    else if (key === 'profil') ic = h(base.Avatar, { mood, color, size: 26, className: 'mbp-tab__me' });
    else if (key === 'collection') ic = h(Picto, { name: on ? 'sticker/fill' : 'sticker/bold', size: 26 });
    else ic = h(base.Icon, { name: icon, size: 26, weight: on ? 'fill' : 'bold' });
    let badge = null;
    if (key === 'notifs' && n > 0) badge = h(base.Badge, { count: n, label: `${n} nouveautés` });
    if (key === 'collection' && c > 0) badge = h(base.Badge, { dot: true, label: c > 1 ? `${c} capsules à ouvrir` : 'Une capsule à ouvrir' });
    return h('a', { key, href: '#' + key, className: cx('mbp-tab', key === 'compose' && 'mbp-tab--compose'), 'aria-current': on ? 'page' : undefined },
      h('span', { className: 'mbp-tab__icon' }, ic, badge), h('span', null, label));
  }));
}

/** Une ligne de Notifs. 2.5 : kind « capsule » (k11) montre la capsule à la place de la médaille. */
export function NotificationRow(p) {
  if (p.kind === 'trade') {
    return h('div', { className: 'mbp-notif' },
      h('span', { className: 'mbp-medallion mbp-medallion--trade', style: { '--s': '44px' } }, h(Picto, { name: 'arrows-left-right/bold', size: 22 })),
      h('p', { className: 'mbp-notif__text', style: { margin: 0 } }, p.children != null ? p.children : p.text,
        p.time ? h('span', { className: 'mbp-notif__time' }, ' · ' + p.time) : null));
  }
  if (p.kind !== 'capsule') return h(base.NotificationRow, p);
  const origin = ORIGINES[p.origin] ? p.origin : 'semaine';
  return h('div', { className: 'mbp-notif' },
    h('span', { className: 'mbp-medallion mbp-medallion--capsule', style: { '--s': '44px' } },
      h('span', { className: 'mbp-medallion__wrap', dangerouslySetInnerHTML: { __html: wrapSVG({ wrap: 'capsule', state: 'closed', origin }) } })),
    h('p', { className: 'mbp-notif__text', style: { margin: 0 } }, p.children != null ? p.children : p.text,
      p.time ? h('span', { className: 'mbp-notif__time' }, ' · ' + p.time) : null));
}

/** Le compte de la collection (v01) : « 23 vignettes sur 42 », la barre, les boîtes complètes. */
export function CollectionSummary(p) {
  const count = num(p.count, 0), total = num(p.total, 0), complete = num(p.complete, 0);
  const pct = total ? Math.round((count / total) * 1000) / 10 : 0;
  return h('div', { className: 'mbp-colsum' },
    h('div', { className: 'mbp-colsum__line' },
      h('span', { className: 'mbp-colsum__count' }, h('b', null, count), ` vignette${count > 1 ? 's' : ''} sur ${total}`),
      complete ? h('span', { className: 'mbp-colsum__done' }, h(Picto, { name: 'seal-check/fill', size: 16 }), `${complete} boîte${complete > 1 ? 's' : ''} complète${complete > 1 ? 's' : ''}`) : null),
    h('div', { className: 'mbp-colsum__bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': count, 'aria-label': `Collection : ${count} vignettes sur ${total}` },
      h('i', { style: { width: `${pct}%` } })));
}

/** L'image à partager, au format story (1080 × 1920, zones sûres de u07) : une vignette, ou une boîte complète. */
export function ShareCollection(p) {
  const k = num(p.scale, 1);
  const handle = p.handle || '@theo.pixel';
  const slug = String(handle).replace(/^@/, '').toLowerCase();
  const kind = p.kind === 'box' ? 'box' : 'vignette';
  const v = parse(p.vignette) || {};
  const b = parse(p.box) || {};
  const items = (b.items || []).map((x) => ({ ...x, count: undefined, isNew: undefined }));
  const visual = kind === 'box'
    ? h('div', { className: 'mbp-sharecol__box', dangerouslySetInnerHTML: { __html: boxHTML({ ...b, items }, { width: 900, lid: 'open', header: false, interactive: false, static: true, popySrc, logoSrc: logoSrc() }) } })
    : h('div', { className: 'mbp-sharecol__card', dangerouslySetInnerHTML: { __html: vignetteHTML(v, { width: 560, hidden: true, static: true, popySrc, logoSrc: logoSrc() }) } });
  const sticker = p.sticker || (kind === 'box' ? 'Boîte complète' : 'Nouvelle vignette');
  const title = kind === 'box' ? b.title : v.name;
  const sub = kind === 'box' ? `${items.length} sur ${items.length} · dans la collection de ${handle}` : `${v.series || ''} · ${RARETES[rarete(v.rarity)].label} · dans la collection de ${handle}`;
  return h('div', { style: { width: 1080 * k, height: 1920 * k, overflow: 'hidden', flex: 'none' } },
    h('div', { className: cx('mbp-sharecol', `mbp-sharecol--${kind}`), style: { transform: `scale(${k})`, transformOrigin: '0 0' }, role: 'img', 'aria-label': `Image à partager : ${title}, ${sub}` },
      h('div', { className: 'mbp-sharecol__inner' },
        h('div', { className: 'mbp-sharecol__top' }, h(base.Logo, { height: 76 }), h('span', { className: 'mbp-sharecol__sticker' }, sticker)),
        h('div', { className: 'mbp-sharecol__visual' }, visual),
        h('div', { className: 'mbp-sharecol__titles' }, h('h1', { className: 'mbp-sharecol__title' }, title), h('p', { className: 'mbp-sharecol__sub' }, sub)),
        h('div', { className: 'mbp-sharecol__foot' }, h(base.AppIcon, { size: 104 }),
          h('div', { style: { display: 'flex', flexDirection: 'column' } },
            h('span', { className: 'mbp-sharecol__url' }, `bento-pop.com/u/${slug}`),
            h('span', { className: 'mbp-sharecol__cta' }, 'Collectionne aussi sur Mon Bento Pop'))))));
}

/** Le champ d'un code (q01) : lettres et chiffres en capitales espacées ; jamais de 0, O, 1 ni I dans un code. */
export function CodeInput(p) {
  return h('div', { className: cx('mbp-code-entry', truthy(p.disabled) && 'is-disabled') },
    h(base.TextField, { label: p.label || 'Ton code', value: p.value, placeholder: p.placeholder || 'RAMUNE', focused: truthy(p.focused) && !truthy(p.disabled),
      error: p.error, helper: p.helper }));
}

/** Un QR à montrer (échange en vrai, x05) : la tuile blanche, sa zone de silence, et le temps qui reste. */
export function QrTile(p) {
  const size = num(p.size, 240);
  const secs = p.seconds == null || p.seconds === '' ? null : num(p.seconds, 0);
  const total = num(p.period, 30);
  return h('figure', { className: 'mbp-qrtile', style: { width: size } },
    h('span', { className: 'mbp-qrtile__tile', style: { width: size, height: size } }, p.src ? h('img', { src: p.src, alt: p.label || 'Code QR' }) : null),
    secs != null ? h('figcaption', { className: 'mbp-qrtile__time' },
      h('span', { className: 'mbp-qrtile__bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${Math.round((secs / total) * 100)}%` } })),
      h('span', null, p.caption || `Nouveau code dans ${secs}\u00a0s`)) : (p.caption ? h('figcaption', { className: 'mbp-qrtile__time' }, p.caption) : null));
}

/** Un échange, face à face (x02, x03, x06) : ce que tu donnes, ce que tu reçois. */
export function TradeSummary(p) {
  const give = parse(p.give) || {}, get = parse(p.get) || {};
  const w = num(p.width, 150);
  const label = `Échange${p.handle ? ` avec ${p.handle}` : ''} : tu donnes ${give.name || ''}, tu reçois ${get.name || ''}`;
  const side = (title, v, tag) => h('div', { className: 'mbp-trade__side' },
    h('span', { className: 'mbp-trade__label' }, title),
    h('span', { className: 'mbp-trade__card', dangerouslySetInnerHTML: { __html: vignetteHTML(v, { width: w, hidden: true, static: true, popySrc, logoSrc: logoSrc() }) } }),
    tag ? h('span', { className: 'mbp-trade__tag' }, tag) : null);
  return h('div', { className: cx('mbp-trade', truthy(p.done) && 'is-done'), role: 'group', 'aria-label': label },
    side(p.giveLabel || 'Tu donnes', give, p.giveTag),
    h('span', { className: 'mbp-trade__swap', 'aria-hidden': 'true' }, h(Picto, { name: 'arrows-left-right/bold', size: 22 })),
    side(p.getLabel || 'Tu reçois', get, p.getTag));
}

// [pastille, ton, ce que dit le lecteur d'écran]
const TRADE_STATE = {
  'a-repondre': ['À toi', 'pending', 'à toi de répondre'], 'en-attente': ['En attente', 'pending', 'en attente de réponse'],
  accepte: ['Échangé', 'live', 'échangé'], refuse: ['Refusé', 'muted', 'refusé'], expire: ['Expiré', 'muted', 'expiré'], annule: ['Annulé', 'muted', 'annulé'],
};

/** Une ligne de « Mes échanges » (x04) : les deux vignettes en petit, avec qui, et l'état. */
export function TradeRow(p) {
  const give = parse(p.give) || {}, get = parse(p.get) || {};
  const [stateLabel, tone, spoken] = TRADE_STATE[p.state] || TRADE_STATE['en-attente'];
  const mini = (v) => h('span', { className: 'mbp-traderow__v', dangerouslySetInnerHTML: { __html: vignetteHTML(v, { width: 40, size: 's', hidden: true, static: true, popySrc, logoSrc: logoSrc() }) } });
  const said = [p.title, p.detail, spoken, p.time].filter(Boolean).join(', ');
  return h('button', { type: 'button', className: 'mbp-traderow', 'aria-label': said },
    h('span', { className: 'mbp-traderow__pair', 'aria-hidden': 'true' }, mini(give), h(Picto, { name: 'arrows-left-right/bold', size: 16 }), mini(get)),
    h('span', { className: 'mbp-traderow__body', 'aria-hidden': 'true' },
      h('span', { className: 'mbp-traderow__title' }, p.title),
      p.detail ? h('span', { className: 'mbp-traderow__detail' }, p.detail) : null),
    h('span', { className: cx('mbp-traderow__state', `is-${tone}`), 'aria-hidden': 'true' }, stateLabel));
}

export { vignetteLabel };
