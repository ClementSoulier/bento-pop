'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { checkCutReason } from '@/lib/codes';
import { createCardLot, cutCard, cutCardLot, loadCards } from '@/lib/fair-cards';
import { openCardVault } from '@/lib/fair-vault';
import {
  STAND_STATE_LABELS,
  loadFair,
  rotateStand,
  saveFair,
  setStandState,
  validateFair,
  type Fair,
  type FairLegendary,
} from '@/lib/fairs';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Les gestes de l'onglet Événements, chantier 46 (§6). Le projet mobile
 * s'écrit en service-role, ici seulement ; chaque geste réussi va au journal.
 * La validation fine vit dans `lib/fairs.ts`, testée ; la base revérifie tout.
 */

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_CONFIGURED = { ok: false, error: 'Supabase mobile non configuré.' } as const;
const GONE = { ok: false, error: 'Cette série n’existe plus.' } as const;
const NO_SHEET = { ok: false, error: 'Remplis d’abord la fiche du salon.' } as const;

const idSchema = z.string().uuid();

const formSchema = z.object({
  agendaId: z.string().max(64),
  name: z.string().max(200),
  place: z.string().max(400),
  stand: z.string().max(400),
  startsOn: z.string().max(16),
  endsOn: z.string().max(16),
  logoUrl: z.string().max(2000),
  days: z
    .array(
      z.object({
        vignetteId: z.string().uuid(),
        day: z.string().max(16),
        total: z.string().max(16),
        cards: z.string().max(16),
      }),
    )
    .max(100),
});

const stateSchema = z.enum(['live', 'paused', 'stopped']);

function refresh(seriesId: string) {
  revalidatePath('/collection/evenements');
  revalidatePath(`/collection/evenements/${seriesId}`);
  revalidatePath(`/collection/series/${seriesId}`);
}

/** La fiche du salon et ses stocks, enregistrés ensemble ou pas du tout. */
export async function saveFairAction(
  seriesId: string,
  form: z.infer<typeof formSchema>,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(seriesId);
  const parsed = formSchema.safeParse(form);
  if (!id.success || !parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const fair = await loadFair(mobile, id.data);
  if (!fair) return GONE;
  const checked = validateFair(parsed.data, new Map(fair.legendaries.map((l) => [l.id, l.name])));
  if (!checked.ok) return checked;
  const res = await saveFair(mobile, id.data, checked.value);
  if (!res.ok) return res;
  refresh(id.data);
  const stocks = checked.value.days.map((d) => ({
    vignette: d.vignetteId,
    jour: d.day,
    tirage: d.total,
    cartes: d.cards,
  }));
  await logAdminAction(admin, {
    action: 'collection.salon_enregistre',
    target: checked.value.name,
    details: {
      serie: id.data,
      lieu: checked.value.place,
      du: checked.value.startsOn,
      au: checked.value.endsOn,
      stocks,
    },
  });
  return res;
}

/** Ouvre, met en pause ou arrête l'écran du stand. Il suit dans les trois secondes. */
export async function setStandStateAction(seriesId: string, state: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(seriesId);
  const parsed = stateSchema.safeParse(state);
  if (!id.success || !parsed.success) return { ok: false, error: 'Geste invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const fair = await loadFair(mobile, id.data);
  if (!fair) return GONE;
  if (!fair.sheet) return NO_SHEET;
  const res = await setStandState(mobile, id.data, parsed.data);
  if (!res.ok) return res;
  refresh(id.data);
  await logAdminAction(admin, {
    action: 'collection.stand_etat',
    target: fair.sheet.name,
    details: {
      serie: id.data,
      avant: STAND_STATE_LABELS[fair.sheet.standState],
      apres: STAND_STATE_LABELS[parsed.data],
    },
  });
  return res;
}

/** Révoque le lien de l'écran : l'ancien s'éteint, ses QR ne valent plus. */
export async function rotateStandAction(seriesId: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(seriesId);
  if (!id.success) return { ok: false, error: 'Geste invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const fair = await loadFair(mobile, id.data);
  if (!fair) return GONE;
  if (!fair.sheet) return NO_SHEET;
  const res = await rotateStand(mobile, id.data);
  if (!res.ok) return res;
  refresh(id.data);
  await logAdminAction(admin, {
    action: 'collection.stand_lien_revoque',
    target: fair.sheet.name,
    details: { serie: id.data },
  });
  return res;
}

const reasonSchema = z.string().max(400);

type WithLegendary =
  | {
      ok: true;
      value: {
        mobile: NonNullable<ReturnType<typeof createMobileClient>>;
        fair: Fair;
        legendary: FairLegendary;
      };
    }
  | { ok: false; error: string };

/** Une légendaire d'un salon, relue avant d'agir sur ses cartes. */
async function legendaryOf(seriesId: string, vignetteId: string): Promise<WithLegendary> {
  const id = idSchema.safeParse(seriesId);
  const vignette = idSchema.safeParse(vignetteId);
  if (!id.success || !vignette.success) return { ok: false, error: 'Geste invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;
  const fair = await loadFair(mobile, id.data);
  if (!fair) return GONE;
  const legendary = fair.legendaries.find((l) => l.id === vignette.data);
  if (!legendary) return { ok: false, error: 'Cette légendaire n’existe plus.' };
  return { ok: true, value: { mobile, fair, legendary } };
}

/** Crée les cartes d'une légendaire : leurs codes au coffre, leurs empreintes à la base. */
export async function createCardLotAction(
  seriesId: string,
  vignetteId: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const found = await legendaryOf(seriesId, vignetteId);
  if (!found.ok) return found;
  const { mobile, fair, legendary } = found.value;
  const vault = openCardVault();
  if (!vault) return { ok: false, error: 'La clé de service du site n’est pas configurée.' };
  let res;
  try {
    res = await createCardLot(mobile, vault, legendary, admin.email);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Le coffre ne répond pas.',
    };
  }
  if (!res.ok) return res;
  refresh(fair.seriesId);
  await logAdminAction(admin, {
    action: 'collection.cartes_creees',
    target: legendary.name,
    details: {
      serie: fair.seriesId,
      salon: fair.sheet?.name ?? fair.seriesName,
      lot: res.value,
      cartes: legendary.cards,
      numeros: `${legendary.total - legendary.cards + 1} à ${legendary.total}`,
    },
  });
  return { ok: true, value: undefined };
}

/** Coupe toutes les cartes pas encore utilisées d'un lot, avec son motif. */
export async function cutCardLotAction(
  seriesId: string,
  vignetteId: string,
  reason: string,
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const motif = checkCutReason(reasonSchema.catch('').parse(reason));
  if (!motif.ok) return motif;
  const found = await legendaryOf(seriesId, vignetteId);
  if (!found.ok) return found;
  const { mobile, fair, legendary } = found.value;
  if (!legendary.lotId) return { ok: false, error: 'Ce lot n’existe plus.' };
  const res = await cutCardLot(mobile, legendary.lotId, motif.value);
  if (!res.ok) return res;
  refresh(fair.seriesId);
  await logAdminAction(admin, {
    action: 'collection.cartes_coupees',
    target: legendary.name,
    details: {
      serie: fair.seriesId,
      lot: legendary.lotId,
      motif: motif.value,
      coupees: res.value,
      deja_utilisees: legendary.cardsUsed,
    },
  });
  return res;
}

/** Coupe une carte perdue ou volée, par son numéro. */
export async function cutCardAction(
  seriesId: string,
  vignetteId: string,
  serial: number,
  reason: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const motif = checkCutReason(reasonSchema.catch('').parse(reason));
  if (!motif.ok) return motif;
  const found = await legendaryOf(seriesId, vignetteId);
  if (!found.ok) return found;
  const { mobile, fair, legendary } = found.value;
  if (!legendary.lotId) return { ok: false, error: 'Ce lot n’existe plus.' };
  const card = (await loadCards(mobile, legendary.lotId)).find((c) => c.serial === serial);
  if (!card) return { ok: false, error: 'Cette carte n’existe plus.' };
  if (card.state !== 'free') return { ok: false, error: 'Cette carte a déjà servi ou est coupée.' };
  const res = await cutCard(mobile, card.codeId, motif.value);
  if (!res.ok) return res;
  refresh(fair.seriesId);
  await logAdminAction(admin, {
    action: 'collection.carte_coupee',
    target: `${legendary.name}, n° ${serial}`,
    details: { serie: fair.seriesId, lot: legendary.lotId, motif: motif.value },
  });
  return res;
}
