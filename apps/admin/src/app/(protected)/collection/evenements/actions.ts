'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import {
  STAND_STATE_LABELS,
  loadFair,
  rotateStand,
  saveFair,
  setStandState,
  validateFair,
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
