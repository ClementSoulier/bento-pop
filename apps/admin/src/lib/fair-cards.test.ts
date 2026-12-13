import assert from 'node:assert/strict';
import { test } from 'node:test';
import { printHTML, vignetteHTML, type CoreVignette } from '@bento-pop/ui/vignette';
import type { MobileClient } from './collection';
import { codeHash } from './codes';
import {
  CARD_ALPHABET,
  CARD_LINK,
  CardVaultMissing,
  cardCodes,
  cardQr,
  createCardLot,
  firstCardSerial,
  loadPrintDeck,
  parseCardFile,
  storageVault,
  type CardFile,
  type CardVault,
  type StorageBucket,
} from './fair-cards';

/** Chantier 46, lot 5 : les cartes à code d'un salon (§3.6 et §6.1 de `docs/UX-46-EVENEMENTS.md`). */

const V = '11111111-1111-4111-8111-111111111111';
const LOT = '22222222-2222-4222-8222-222222222222';

function memoryVault(start?: CardFile) {
  const files = new Map<string, CardFile>(start ? [[start.vignetteId, start]] : []);
  const vault: CardVault = {
    read: async (id) => files.get(id) ?? null,
    create: async (file) => {
      if (files.has(file.vignetteId)) return false;
      files.set(file.vignetteId, file);
      return true;
    },
    replace: async (file) => void files.set(file.vignetteId, file),
  };
  return { files, vault };
}

/** Une base qui n'a qu'un geste : créer le lot. */
function lotDb(answer: { data: string | null; error: { message: string; code?: string } | null }) {
  const sent: string[][] = [];
  const db = {
    rpc: async (_fn: string, args: { p_codes: string[] }) => {
      sent.push(args.p_codes);
      return answer;
    },
  } as unknown as MobileClient;
  return { db, sent };
}
const DONE = { data: LOT, error: null };
const DAY = { id: V, total: 200, cards: 3, lotId: null };

test('des codes de 8 signes, sans 0, O, 1 ni I, et tous différents', () => {
  const codes = cardCodes(400);
  assert.equal(new Set(codes).size, 400);
  assert.ok(codes.every((c) => /^[A-HJ-NP-Z2-9]{8}$/.test(c)));
  assert.equal(CARD_ALPHABET.length, 32);
  const draws = ['AAAAAAAA', 'AAAAAAAA', 'BBBBBBBB'];
  assert.deepEqual(
    cardCodes(2, () => draws.shift() ?? ''),
    ['AAAAAAAA', 'BBBBBBBB'],
  );
});

test('les cartes prennent les derniers numéros', () => {
  assert.equal(firstCardSerial({ total: 200, cards: 50 }), 151);
  assert.equal(firstCardSerial({ total: 3, cards: 3 }), 1);
});

test('le coffre reçoit les codes avant la base, et garde ceux du lot', async () => {
  const { files, vault } = memoryVault();
  const { db, sent } = lotDb(DONE);
  assert.deepEqual(await createCardLot(db, vault, DAY, 'a'), { ok: true, value: LOT });
  const file = files.get(V);
  assert.equal(file?.first, 198);
  assert.deepEqual(sent, [file?.codes]);
});

test('un essai interrompu reprend les codes déjà au coffre', async () => {
  const left: CardFile = { vignetteId: V, first: 198, codes: ['AAAAAAAA', 'BBBBBBBB', 'CCCCCCCC'] };
  const { files, vault } = memoryVault(left);
  const { db, sent } = lotDb(DONE);
  assert.ok((await createCardLot(db, vault, DAY, 'a')).ok);
  assert.deepEqual(sent, [left.codes]);
  assert.deepEqual(files.get(V), left);
});

test('un reste d’un autre tirage est remplacé', async () => {
  const { files, vault } = memoryVault({ vignetteId: V, first: 190, codes: ['AAAAAAAA'] });
  const { db, sent } = lotDb(DONE);
  assert.ok((await createCardLot(db, vault, DAY, 'a')).ok);
  assert.equal(sent[0]?.length, 3);
  assert.deepEqual(files.get(V)?.codes, sent[0]);
});

test('le coffre change pendant l’essai : il finit avec les codes du lot', async () => {
  const other: CardFile = {
    vignetteId: V,
    first: 198,
    codes: ['DDDDDDDD', 'EEEEEEEE', 'FFFFFFFF'],
  };
  const { files, vault } = memoryVault();
  const sent: string[][] = [];
  const db = {
    rpc: async (_fn: string, args: { p_codes: string[] }) => {
      sent.push(args.p_codes);
      files.set(V, other);
      return DONE;
    },
  } as unknown as MobileClient;
  assert.ok((await createCardLot(db, vault, DAY, 'a')).ok);
  assert.deepEqual(files.get(V)?.codes, sent[0]);
});

test('les refus : lot déjà là, pas de carte, base', async () => {
  const { vault } = memoryVault();
  const { db, sent } = lotDb({
    data: null,
    error: { message: 'vignette_card_lots : le lot existe déjà, réimprime-le', code: '22023' },
  });
  const said = async (day: Partial<typeof DAY> | { lotId: string }) => {
    const res = await createCardLot(db, vault, { ...DAY, ...day }, 'a');
    return res.ok ? 'accepté' : res.error;
  };
  assert.equal(await said({ lotId: LOT }), 'Le lot existe déjà : réimprime-le.');
  assert.equal(await said({ cards: 0 }), 'Aucune carte prévue pour ce jour.');
  assert.equal(sent.length, 0);
  assert.equal(await said({}), 'Le lot existe déjà, réimprime-le.');
});

test('un fichier abîmé ne rend jamais un lot à moitié', () => {
  const good = { vignetteId: V, first: 198, codes: ['AAAAAAAA'] };
  assert.deepEqual(parseCardFile(V, JSON.stringify(good)), good);
  for (const bad of [
    { ...good, vignetteId: LOT },
    { ...good, first: 0 },
    { ...good, codes: [] },
    { ...good, codes: ['AAAAAAAA', 'trop-court'] },
    null,
  ]) {
    assert.throws(() => parseCardFile(V, JSON.stringify(bad)), /abîmé/);
  }
});

test('le bucket du site : absent, vide, déjà écrit', async () => {
  const bucket = (message: string, statusCode: string): StorageBucket => ({
    download: async () => ({ data: null, error: { message, statusCode } }),
    upload: async () => ({ error: { message, statusCode } }),
  });
  const file: CardFile = { vignetteId: V, first: 1, codes: ['AAAAAAAA'] };
  await assert.rejects(storageVault(bucket('Bucket not found', '404')).read(V), CardVaultMissing);
  await assert.rejects(
    storageVault(bucket('Bucket not found', '404')).create(file),
    CardVaultMissing,
  );
  assert.equal(await storageVault(bucket('Object not found', '404')).read(V), null);
  assert.equal(
    await storageVault(bucket('The resource already exists', '409')).create(file),
    false,
  );
  await assert.rejects(storageVault(bucket('panne', '500')).read(V), /panne/);
  let body = '';
  const real = storageVault({
    download: async () => ({ data: new Blob([body]), error: null }),
    upload: async (path, text, options) => {
      assert.equal(path, `${V}.json`);
      assert.equal(options.upsert, false);
      body = text;
      return { error: null };
    },
  });
  assert.equal(await real.create(file), true);
  assert.deepEqual(await real.read(V), file);
});

const CORE: CoreVignette = {
  kind: 'popy',
  name: 'Popy au stand',
  series: 'Salon <b>2027</b>',
  number: 1,
  total: 4,
  rarity: 'legendaire',
  tint: 'yolk',
};
const IMAGES = { popySrc: () => '/popy.webp', logoSrc: '/logo.webp' };
type Row = { serial: number; code_hash?: string; cut?: boolean; used?: boolean };
const deckDb = (rows: Row[]) =>
  ({
    rpc: async () => ({
      data: rows.map((r) => ({
        code_id: `c${r.serial}`,
        serial: r.serial,
        used_at: r.used ? '2027-07-08T10:00:00Z' : null,
        delivered_at: r.used ? '2027-07-08T10:00:00Z' : null,
        cut_at: r.cut ? '2027-07-08T10:00:00Z' : null,
      })),
      error: null,
    }),
    from: () => ({
      select: () => ({ eq: () => ({ order: async () => ({ data: rows, error: null }) }) }),
    }),
  }) as unknown as MobileClient;

test('la planche : codes de la base, cartes coupées ou utilisées laissées', async () => {
  const codes = ['AAAAAAAA', 'BBBBBBBL', 'CCCCCCCC', 'DDDDDDDD'];
  const { vault } = memoryVault({ vignetteId: V, first: 197, codes });
  const rows = await Promise.all(
    codes.map(async (code, i) => ({
      serial: 197 + i,
      code_hash: await codeHash(code),
      cut: i === 0,
      used: i === 3,
    })),
  );
  const day = { id: V, core: CORE, total: 200, lotId: LOT };
  const event = { name: 'Japan Expo 2027', logoUrl: null };
  const deck = await loadPrintDeck(deckDb(rows), vault, day, event);
  assert.ok(deck.ok);
  assert.equal(deck.left, 2);
  assert.deepEqual(
    deck.cards.map((c) => [c.serial, c.front.serial, c.back.code, c.back.series]),
    [
      [198, '198/200', 'BBBBBBBL', 'Japan Expo 2027'],
      [199, '199/200', 'CCCCCCCC', 'Japan Expo 2027'],
    ],
  );
  const swapped = rows.map((r, i) => ({ ...r, code_hash: rows[3 - i]?.code_hash }));
  assert.equal((await loadPrintDeck(deckDb(swapped), vault, day, event)).ok, false);
  assert.equal((await loadPrintDeck(deckDb(rows.slice(1)), vault, day, event)).ok, false);
  assert.equal((await loadPrintDeck(deckDb(rows), memoryVault().vault, day, event)).ok, false);
  assert.equal(
    (await loadPrintDeck(deckDb(rows), vault, { ...day, lotId: null }, event)).ok,
    false,
  );
  const spent = await loadPrintDeck(
    deckDb(rows.map((r) => ({ ...r, cut: true }))),
    vault,
    day,
    event,
  );
  assert.match(spent.ok ? '' : spent.error, /Plus une carte/);
});

test('le QR d’une carte : 29 modules, noir pur, vers le site public', () => {
  const svg = atob(cardQr('K7MX2QPA').split(',')[1] ?? '');
  assert.match(svg, /viewBox="0 0 29 29"/);
  assert.match(svg, /fill="#000"/);
  assert.equal(CARD_LINK, 'https://bento-pop.com/vignette/');
});

test('le verso : exemplaire, code coupé en deux, consigne, texte échappé', () => {
  const v = { ...CORE, serial: '184/200', code: 'K7MX2QPA', qr: cardQr('K7MX2QPA') };
  const html = printHTML(v, { ...IMAGES, side: 'code' });
  assert.match(html, /^<div class="mbp-vg-print"[^>]*data-side="code"/);
  assert.match(html, /--u: 1mm;/);
  assert.match(html, /data-print=""/);
  assert.match(html, /Exemplaire 184 sur 200/);
  assert.match(html, />K7MX-2QPA</);
  assert.match(html, /ou saisis le code dans l’app/);
  assert.match(html, /exemplaire 184 sur 200, code K 7 M X 2 Q P A"/);
  assert.ok(!html.includes('<b>2027</b>'));
  assert.ok(!html.includes('mbp-vg-print__trim'));
  assert.match(printHTML(v, { ...IMAGES, guides: true }), /mbp-vg-print__trim.*mbp-vg-print__safe/);
  // Le recto garde le sceau numéroté, et ne montre jamais le code.
  assert.match(printHTML(v, IMAGES), /184/);
  assert.ok(!printHTML(v, IMAGES).includes('K7MX'));
  assert.ok(!vignetteHTML(v, IMAGES).includes('data-print'));
});
