import { qrPath } from '@bento-pop/ui/qr';
import type { CoreVignette } from '@bento-pop/ui/vignette';
import type { Checked, Done, MobileClient } from './collection';
import { codeHash } from './codes';
import { fairsError, fairsFail, type FairLegendary } from './fairs';

/**
 * Les cartes à code d'un salon, chantier 46 (§3.6 et §6.1 de
 * `docs/UX-46-EVENEMENTS.md`) : un lot par légendaire, imprimé d'avance, qui
 * prend les derniers numéros.
 *
 * Deux endroits, jamais mélangés. La base de l'app garde l'**empreinte** de
 * chaque code ; le **coffre**, un bucket privé du Supabase du site, garde
 * les codes en clair, que la page d'impression relit.
 */

/** L'alphabet des cartes : ni 0, ni O, ni 1, ni I. */
export const CARD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CARD_CODE_LENGTH = 8;
export const CARD_BUCKET = 'vignette-cards';
/** Le lien du QR d'une carte : toujours le domaine public, même depuis un essai. */
export const CARD_LINK = 'https://bento-pop.com/vignette/';

export const CARDS_NOT_READY =
  'Le coffre des codes n’existe pas encore sur le Supabase du site : la migration 20261212210000_bucket_cartes.sql n’est pas jouée.';

// ─── Les codes ───────────────────────────────────────────────────────────

/** Un tirage de la machine, sans biais : 256 est un multiple de 32. */
function randomSigns(length: number): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CARD_ALPHABET[b % CARD_ALPHABET.length] ?? 'A').join('');
}

/** Autant de codes que de cartes, tous différents. */
export function cardCodes(
  count: number,
  draw: () => string = () => randomSigns(CARD_CODE_LENGTH),
): string[] {
  const codes = new Set<string>();
  while (codes.size < count) codes.add(draw());
  return [...codes];
}

// ─── Le coffre ───────────────────────────────────────────────────────────

/** Un lot en clair : les codes dans l'ordre des numéros, à partir de `first`. */
export type CardFile = {
  vignetteId: string;
  first: number;
  codes: string[];
};

/** Ce que sait faire le coffre ; les essais en ont un en mémoire. */
export type CardVault = {
  read: (vignetteId: string) => Promise<CardFile | null>;
  /** Écrit sans jamais remplacer : `false` si un fichier est déjà là. */
  create: (file: CardFile) => Promise<boolean>;
  replace: (file: CardFile) => Promise<void>;
};

const CODE = /^[A-HJ-NP-Z2-9]{8}$/;

/** Le contenu d'un fichier du coffre ; une erreur s'il ne se lit pas, jamais un lot à moitié. */
export function parseCardFile(vignetteId: string, text: string): CardFile {
  const raw = JSON.parse(text) as Partial<Record<string, unknown>> | null;
  const first = raw?.first;
  const codes = raw?.codes;
  if (
    raw?.vignetteId !== vignetteId ||
    typeof first !== 'number' ||
    !Number.isInteger(first) ||
    first < 1 ||
    !Array.isArray(codes) ||
    codes.length === 0 ||
    !codes.every((c): c is string => typeof c === 'string' && CODE.test(c))
  ) {
    throw new Error('Le fichier des codes de ce lot est abîmé.');
  }
  return { vignetteId, first, codes };
}

const sameFile = (a: CardFile | null, b: CardFile): boolean =>
  a !== null && a.first === b.first && a.codes.join() === b.codes.join();

/** Le coffre de Supabase Storage, ouvert avec la clé de service du site. */
export type StorageBucket = {
  download: (path: string) => Promise<{ data: Blob | null; error: StorageFailure | null }>;
  upload: (
    path: string,
    body: string,
    options: { contentType: string; upsert: boolean },
  ) => Promise<{ error: StorageFailure | null }>;
};
type StorageFailure = { message: string; statusCode?: string; status?: number };

export class CardVaultMissing extends Error {
  constructor() {
    super(CARDS_NOT_READY);
  }
}

const codeOf = (e: StorageFailure): string => String(e.statusCode ?? e.status ?? '');

export function storageVault(bucket: StorageBucket): CardVault {
  const path = (vignetteId: string) => `${vignetteId}.json`;
  const fail = (what: string, e: StorageFailure): never => {
    if (/bucket not found/i.test(e.message)) throw new CardVaultMissing();
    throw new Error(`${what} : ${e.message}`);
  };
  const write = (file: CardFile, upsert: boolean) =>
    bucket.upload(path(file.vignetteId), JSON.stringify(file), {
      contentType: 'application/json',
      upsert,
    });
  return {
    async read(vignetteId) {
      const { data, error } = await bucket.download(path(vignetteId));
      if (error) {
        if (/object not found/i.test(error.message)) return null;
        return fail('lecture du coffre des cartes', error);
      }
      return data ? parseCardFile(vignetteId, await data.text()) : null;
    },
    async create(file) {
      const { error } = await write(file, false);
      if (!error) return true;
      if (codeOf(error) === '409' || /already exists/i.test(error.message)) return false;
      return fail('écriture du coffre des cartes', error);
    },
    async replace(file) {
      const { error } = await write(file, true);
      if (error) fail('écriture du coffre des cartes', error);
    },
  };
}

// ─── Le lot ──────────────────────────────────────────────────────────────

/** Le premier numéro des cartes : elles prennent les derniers (D33). */
export const firstCardSerial = (l: Pick<FairLegendary, 'total' | 'cards'>): number =>
  l.total - l.cards + 1;

/**
 * Crée le lot d'une légendaire. Les codes vont au coffre **avant** la base :
 * une coupure entre les deux laisse un fichier sans lot, que l'essai
 * suivant reprend, jamais un lot sans codes, qui serait perdu.
 */
export async function createCardLot(
  db: MobileClient,
  vault: CardVault,
  legendary: Pick<FairLegendary, 'id' | 'total' | 'cards' | 'lotId'>,
  admin: string,
): Promise<Checked<string>> {
  if (legendary.lotId) return { ok: false, error: 'Le lot existe déjà : réimprime-le.' };
  if (legendary.cards === 0) return { ok: false, error: 'Aucune carte prévue pour ce jour.' };
  const first = firstCardSerial(legendary);
  const fresh: CardFile = {
    vignetteId: legendary.id,
    first,
    codes: cardCodes(legendary.cards),
  };
  let file = await vault.read(legendary.id);
  if (!file) file = (await vault.create(fresh)) ? fresh : await vault.read(legendary.id);
  if (!file || file.first !== first || file.codes.length !== legendary.cards) {
    // Un reste d'un essai avorté, d'avant un changement du tirage.
    await vault.replace(fresh);
    file = fresh;
  }
  const { data, error } = await db.rpc('admin_create_card_lot', {
    p_vignette: legendary.id,
    p_codes: file.codes,
    p_admin: admin,
  });
  if (error) return { ok: false, error: fairsError(error) };
  // Deux personnes au même instant : le lot de la base fait foi.
  if (!sameFile(await vault.read(legendary.id), file)) await vault.replace(file);
  return { ok: true, value: data as string };
}

export type FairCard = {
  codeId: string;
  serial: number;
  state: 'free' | 'used' | 'waiting' | 'cut';
  /** Le compte qui l'a utilisée, ou mise de côté. */
  userId: string | null;
  pseudo: string | null;
  at: string | null;
  cutReason: string | null;
};

export const CARD_STATE_LABELS: Record<FairCard['state'], string> = {
  free: 'pas utilisée',
  used: 'utilisée',
  waiting: 'mise de côté',
  cut: 'coupée',
};

/** L'état de chaque carte d'un lot, dans l'ordre des numéros. */
export async function loadCards(db: MobileClient, lotId: string): Promise<FairCard[]> {
  const { data, error } = await db.rpc('admin_card_lot', { p_lot: lotId });
  if (error) fairsFail('lecture des cartes d’un lot', error);
  return (data ?? []).map((r) => ({
    codeId: r.code_id,
    serial: r.serial,
    // Une carte utilisée puis coupée reste donnée : son usage se lit d'abord.
    state: r.delivered_at ? 'used' : r.used_at ? 'waiting' : r.cut_at ? 'cut' : 'free',
    userId: r.user_id,
    pseudo: r.pseudo,
    at: r.delivered_at ?? r.used_at ?? r.cut_at,
    cutReason: r.cut_reason,
  }));
}

/** Coupe les cartes pas encore utilisées d'un lot ; rend leur nombre. */
export async function cutCardLot(
  db: MobileClient,
  lotId: string,
  reason: string,
): Promise<Checked<number>> {
  const { data, error } = await db.rpc('admin_cut_card_lot', { p_lot: lotId, p_reason: reason });
  return error ? { ok: false, error: fairsError(error) } : { ok: true, value: data ?? 0 };
}

/** Coupe une carte. */
export async function cutCard(db: MobileClient, codeId: string, reason: string): Promise<Done> {
  const { error } = await db.rpc('admin_cut_code', { p_code: codeId, p_reason: reason });
  return error ? { ok: false, error: fairsError(error) } : { ok: true, value: undefined };
}

// ─── L'impression ────────────────────────────────────────────────────────

/** L'image du QR d'une carte : un tracé, net à toute taille, noir pur sur blanc. */
export function cardQr(code: string): string {
  const { size, d } = qrPath(`${CARD_LINK}${code}`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path fill="#000" d="${d}"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

export type PrintedCard = { serial: number; front: CoreVignette; back: CoreVignette };

export type PrintDeck =
  /** `left` : les cartes coupées ou déjà utilisées, laissées de côté. */
  | { ok: true; cards: PrintedCard[]; left: number }
  /** Le coffre n'a pas ce lot, ou ses codes ne sont pas ceux de la base : rien ne s'imprime. */
  | { ok: false; error: string };

/**
 * Les cartes à imprimer d'un lot, recto et verso. Chaque code est comparé à
 * l'empreinte de la base avant de partir : une planche fausse coûterait le
 * tirage entier. Une carte coupée ou déjà utilisée ne s'imprime plus : elle
 * ne donnerait rien à qui la recevrait.
 */
export async function loadPrintDeck(
  db: MobileClient,
  vault: CardVault,
  legendary: Pick<FairLegendary, 'id' | 'core' | 'total' | 'lotId'>,
  event: { name: string; logoUrl: string | null },
): Promise<PrintDeck> {
  if (!legendary.lotId) return { ok: false, error: 'Ce lot n’est pas encore créé.' };
  const [file, rows, states] = await Promise.all([
    vault.read(legendary.id),
    db
      .from('vignette_codes')
      .select('serial, code_hash')
      .eq('lot_id', legendary.lotId)
      .order('serial'),
    loadCards(db, legendary.lotId),
  ]);
  if (rows.error) fairsFail('lecture des cartes d’un lot', rows.error);
  if (!file) return { ok: false, error: 'Le coffre n’a pas les codes de ce lot.' };
  const known = rows.data ?? [];
  const hashes = await Promise.all(file.codes.map(codeHash));
  const matches =
    known.length === file.codes.length &&
    known.every((k, i) => k.serial === file.first + i && k.code_hash === hashes[i]);
  if (!matches) {
    return {
      ok: false,
      error: 'Les codes du coffre ne sont pas ceux de la base : n’imprime rien, et coupe ce lot.',
    };
  }
  const good = new Set(states.filter((c) => c.state === 'free').map((c) => c.serial));
  const cards = file.codes.flatMap((code, i) => {
    const serial = file.first + i;
    if (!good.has(serial)) return [];
    const face: CoreVignette = {
      ...legendary.core,
      serial: `${serial}/${legendary.total}`,
      eventName: event.name,
      eventLogo: event.logoUrl,
    };
    return [
      {
        serial,
        front: face,
        // L'en-tête du verso tient sur une ligne : le nom du salon, 18 signes au plus.
        back: { ...face, series: event.name, code, qr: cardQr(code) },
      },
    ];
  });
  if (cards.length === 0) {
    return {
      ok: false,
      error: 'Plus une carte à imprimer : elles sont toutes utilisées ou coupées.',
    };
  }
  return { ok: true, cards, left: known.length - cards.length };
}
