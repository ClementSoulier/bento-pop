'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  SERIES_STATUS_LABELS,
  createSeries,
  createVignette,
  deleteSeries,
  deleteVignette,
  reorderSeries,
  reorderVignettes,
  setCollectionEnabled,
  setSeriesStatus,
  updateSeries,
  updateVignette,
  type SeriesAction,
  type SeriesInput,
  type VignetteInput,
} from '@/lib/collection';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { setCapsulesEnabled, setSeriesInCapsules } from '@/lib/capsules';
import { type SeriesAnnounceRefusal, announceSeries } from '@/lib/push/pipeline';
import { createPushRuntime } from '@/lib/push/runtime';
import { createMobileClient } from '@/lib/supabase/mobile';

/**
 * Les gestes de la rubrique « Collection (mobile) », chantier 43 (§7.1). Le
 * projet mobile s'écrit en service-role, ici seulement ; chaque geste réussi
 * va au journal. La validation fine vit dans `lib/collection.ts`, testée.
 */

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_CONFIGURED = { ok: false, error: 'Supabase mobile non configuré.' } as const;

const idSchema = z.string().uuid();

const seriesSchema = z.object({
  name: z.string(),
  intro: z.string(),
  kind: z.string(),
  tint: z.string(),
  coverUrl: z.string(),
});

const vignetteSchema = z.object({
  name: z.string(),
  content: z.string(),
  popy: z.string(),
  imageUrl: z.string(),
  quoteText: z.string(),
  quoteEpisode: z.string(),
  quoteDate: z.string(),
  tint: z.string(),
  rarity: z.string(),
  provenance: z.string(),
  backText: z.string(),
  isGuest: z.boolean(),
  guestConsentAt: z.string(),
  guestConsentNote: z.string(),
});

function refresh(seriesId?: string) {
  revalidatePath('/collection');
  revalidatePath('/collection/suivi');
  revalidatePath('/collection/capsules');
  if (seriesId) revalidatePath(`/collection/series/${seriesId}`, 'layout');
}

/**
 * L'interrupteur de la collection (D2, D16). Éteinte, l'app garde la barre de
 * la 2.0.0 et la base ne rend rien de la collection ; l'équipe prépare ses
 * séries en attendant. Allumée, Collectionneur est rattrapé pour qui a déjà
 * une boîte complète ; rend leur nombre.
 */
export async function setCollectionSwitchAction(enabled: boolean): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Valeur invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setCollectionEnabled(mobile, parsed.data);
  if (!res.ok) return res;
  refresh();
  revalidatePath('/config/mobile');
  await logAdminAction(admin, {
    action: 'reglages.app',
    details: {
      cles: ['collection_enabled'],
      valeur: parsed.data,
      ...(parsed.data ? { succes_rattrapes: res.value.awarded } : {}),
    },
  });
  return { ok: true, value: res.value.awarded };
}

/**
 * L'interrupteur des capsules, chantier 44 (D15) : allumé par défaut, il ne
 * compte que la collection allumée. Éteint, aucune capsule n'arrive ni ne
 * s'ouvre ; celles déjà reçues attendent.
 */
export async function setCapsulesSwitchAction(enabled: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Valeur invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setCapsulesEnabled(mobile, parsed.data);
  if (!res.ok) return res;
  refresh();
  revalidatePath('/config/mobile');
  await logAdminAction(admin, {
    action: 'reglages.app',
    details: { cles: ['capsules_enabled'], valeur: parsed.data },
  });
  return { ok: true, value: undefined };
}

/**
 * « Dans les capsules », chantier 44 (§7.2) : une série permanente cochée
 * entre dans le tirage dès qu'elle est sortie.
 */
export async function setSeriesInCapsulesAction(
  id: string,
  inCapsules: boolean,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsed = z.boolean().safeParse(inCapsules);
  if (!parsedId.success || !parsed.success) return { ok: false, error: 'Geste invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setSeriesInCapsules(mobile, parsedId.data, parsed.data);
  if (!res.ok) return res;
  refresh(parsedId.data);
  if (res.value.changed) {
    await logAdminAction(admin, {
      action: 'collection.serie_capsules',
      target: res.value.name,
      details: { serie: parsedId.data, dans_les_capsules: parsed.data },
    });
  }
  return { ok: true, value: undefined };
}

const ANNOUNCE_REFUSALS: Record<SeriesAnnounceRefusal, string> = {
  'unknown-series': 'Cette série n’existe plus.',
  'collection-off':
    'La collection est éteinte : l’annonce mènerait à un écran que l’app ne montre pas encore.',
  'not-released': 'Elle n’est pas encore sortie : elle s’annonce une fois publiée.',
  'already-announced': 'Elle a déjà été annoncée : une série s’annonce une fois.',
  'no-recipient':
    'Aucun appareil d’une app 2.5 ou plus n’accepte les nouveautés : l’annonce ne partirait vers personne. Elle reste possible plus tard.',
};

/**
 * Annonce une série sortie par push, une seule fois, chantier 44 (§6.9) :
 * aux appareils qui acceptent les nouveautés, d'une app 2.5 ou plus. Rend le
 * nombre d'appareils prévenus et ceux qu'Expo a acceptés.
 */
export async function announceSeriesAction(
  id: string,
): Promise<ActionResult<{ recipients: number; accepted: number }>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: 'Série invalide.' };
  const runtime = createPushRuntime();
  if (!runtime) return NOT_CONFIGURED;

  let outcome;
  try {
    outcome = await announceSeries(parsedId.data, runtime);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `L’annonce n’est pas partie : ${message}` };
  }
  if (outcome.state === 'refused') return { ok: false, error: ANNOUNCE_REFUSALS[outcome.reason] };
  if (outcome.state === 'unreachable') {
    return {
      ok: false,
      error: 'Expo est injoignable : rien n’est parti, et la série peut s’annoncer de nouveau.',
    };
  }
  refresh(parsedId.data);
  await logAdminAction(admin, {
    action: 'collection.serie_annoncee',
    target: outcome.name,
    details: {
      serie: parsedId.data,
      appareils: outcome.recipients,
      acceptes: outcome.accepted,
      ...(outcome.errors.length > 0 ? { erreurs: outcome.errors.length } : {}),
    },
  });
  return { ok: true, value: { recipients: outcome.recipients, accepted: outcome.accepted } };
}

/** Crée une série, en brouillon ; rend son identifiant. */
export async function createSeriesAction(input: SeriesInput): Promise<ActionResult<string>> {
  const admin = await requireAdmin();
  const parsed = seriesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await createSeries(mobile, parsed.data);
  if (!res.ok) return res;
  refresh(res.value);
  await logAdminAction(admin, {
    action: 'collection.serie_creee',
    target: parsed.data.name.trim(),
    details: { serie: res.value, type: parsed.data.kind },
  });
  return res;
}

/** Le nom, la présentation, le type, la teinte, l'illustration. */
export async function updateSeriesAction(
  id: string,
  input: SeriesInput,
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsed = seriesSchema.safeParse(input);
  if (!parsedId.success || !parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await updateSeries(mobile, parsedId.data, parsed.data);
  if (!res.ok) return res;
  refresh(parsedId.data);
  if (res.value.length > 0) {
    await logAdminAction(admin, {
      action: 'collection.serie_modifiee',
      target: parsed.data.name.trim(),
      details: { serie: parsedId.data, champs: res.value },
    });
  }
  return { ok: true, value: res.value.length };
}

/**
 * Publier, programmer, retirer, republier, remettre en brouillon. La base
 * refuse une série incomplète, et le brouillon d'une série qui a des
 * exemplaires.
 */
export async function setSeriesStatusAction(
  id: string,
  action: SeriesAction,
  publishAt?: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsedAction = z
    .enum(['publish', 'schedule', 'draft', 'retire', 'republish'])
    .safeParse(action);
  const parsedAt = z.string().optional().safeParse(publishAt);
  if (!parsedId.success || !parsedAction.success || !parsedAt.success) {
    return { ok: false, error: 'Geste invalide.' };
  }
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setSeriesStatus(mobile, parsedId.data, parsedAction.data, parsedAt.data);
  if (!res.ok) return res;
  refresh(parsedId.data);
  const after =
    parsedAction.data === 'schedule'
      ? 'scheduled'
      : parsedAction.data === 'retire'
        ? 'retired'
        : parsedAction.data === 'draft'
          ? 'draft'
          : 'published';
  await logAdminAction(admin, {
    action: 'collection.serie_statut',
    target: res.value.name,
    details: {
      serie: parsedId.data,
      avant: SERIES_STATUS_LABELS[res.value.before],
      apres: SERIES_STATUS_LABELS[after],
      ...(parsedAction.data === 'schedule' && parsedAt.data ? { sortie: parsedAt.data } : {}),
    },
  });
  return { ok: true, value: undefined };
}

/** Un brouillon que personne n'a : il disparaît, ses cases avec. */
export async function deleteSeriesAction(id: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: 'Série invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await deleteSeries(mobile, parsedId.data);
  if (!res.ok) return res;
  refresh();
  await logAdminAction(admin, {
    action: 'contenu.supprime',
    target: parsedId.data,
    details: { type: 'serie', titre: res.value },
  });
  return { ok: true, value: undefined };
}

/** Une série un cran plus haut ou plus bas dans l'album. */
export async function moveSeriesAction(
  id: string,
  direction: 'up' | 'down',
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsedDirection = z.enum(['up', 'down']).safeParse(direction);
  if (!parsedId.success || !parsedDirection.success) return { ok: false, error: 'Geste invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await reorderSeries(mobile, parsedId.data, parsedDirection.data);
  if (!res.ok) return res;
  refresh();
  if (res.value > 0) {
    await logAdminAction(admin, {
      action: 'collection.serie_ordre',
      target: parsedId.data,
      details: { sens: parsedDirection.data === 'up' ? 'monte' : 'descend' },
    });
  }
  return res;
}

/** Ajoute une case à un brouillon ; rend son identifiant. */
export async function createVignetteAction(
  seriesId: string,
  input: VignetteInput,
): Promise<ActionResult<string>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(seriesId);
  const parsed = vignetteSchema.safeParse(input);
  if (!parsedId.success || !parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await createVignette(mobile, parsedId.data, parsed.data);
  if (!res.ok) return res;
  refresh(parsedId.data);
  await logAdminAction(admin, {
    action: 'collection.vignette_creee',
    target: parsed.data.name.trim(),
    details: {
      serie: parsedId.data,
      vignette: res.value.id,
      case: res.value.number,
      rarete: parsed.data.rarity,
    },
  });
  return { ok: true, value: res.value.id };
}

/** Enregistre une case : textes, image, teinte ; la rareté tant que personne ne l'a. */
export async function updateVignetteAction(
  id: string,
  input: VignetteInput,
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsed = vignetteSchema.safeParse(input);
  if (!parsedId.success || !parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await updateVignette(mobile, parsedId.data, parsed.data);
  if (!res.ok) return res;
  refresh(res.value.seriesId);
  if (res.value.changed.length > 0) {
    await logAdminAction(admin, {
      action: 'collection.vignette_modifiee',
      target: parsed.data.name.trim(),
      details: { vignette: parsedId.data, champs: res.value.changed },
    });
  }
  return { ok: true, value: res.value.changed.length };
}

/** Retire une case d'un brouillon ; les suivantes se resserrent. */
export async function deleteVignetteAction(id: string): Promise<ActionResult<string>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: 'Vignette invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await deleteVignette(mobile, parsedId.data);
  if (!res.ok) return res;
  refresh(res.value.seriesId);
  await logAdminAction(admin, {
    action: 'contenu.supprime',
    target: parsedId.data,
    details: { type: 'vignette', titre: res.value.name, serie: res.value.seriesId },
  });
  return { ok: true, value: res.value.seriesId };
}

/** Range les cases d'une série dans l'ordre du glisser-déposer. */
export async function reorderVignettesAction(
  seriesId: string,
  order: string[],
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(seriesId);
  const parsedOrder = z.array(idSchema).min(1).max(9).safeParse(order);
  if (!parsedId.success || !parsedOrder.success) return { ok: false, error: 'Ordre invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await reorderVignettes(mobile, parsedId.data, parsedOrder.data);
  if (!res.ok) return res;
  refresh(parsedId.data);
  if (res.value > 0) {
    await logAdminAction(admin, {
      action: 'collection.vignette_ordre',
      target: parsedId.data,
      details: { cases_deplacees: res.value },
    });
  }
  return res;
}
