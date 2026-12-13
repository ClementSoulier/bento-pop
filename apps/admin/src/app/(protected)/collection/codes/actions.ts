'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import {
  checkCodeWord,
  checkCutReason,
  codeWordOf,
  codeWordProblem,
  createEpisodeCode,
  cutCode,
  loadEpisodeCode,
  setCodesEnabled,
  updateEpisodeCode,
  validateEpisodeCode,
  windowChange,
} from '@/lib/codes';
import { createMobileClient } from '@/lib/supabase/mobile';
import { loadSiteEpisode } from './episodes';

/**
 * Les gestes de l'onglet Codes, chantier 45 (§7). Le projet mobile s'écrit en
 * service-role, ici seulement ; chaque geste réussi va au journal. La
 * validation fine vit dans `lib/codes.ts`, testée ; la base revérifie tout.
 */

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_CONFIGURED = { ok: false, error: 'Supabase mobile non configuré.' } as const;

const idSchema = z.string().uuid();

const formSchema = z.object({
  episodeId: z.string(),
  word: z.string().max(64),
  vignetteId: z.string(),
  opening: z.string().max(32),
  lastDay: z.string().max(32),
});

const changeSchema = z.object({
  word: z.string().max(64).optional(),
  vignetteId: z.string().optional(),
  opening: z.string().max(32),
  lastDay: z.string().max(32),
});

function refresh(codeId?: string) {
  revalidatePath('/collection/codes');
  revalidatePath('/emissions');
  if (codeId) revalidatePath(`/collection/codes/${codeId}`);
}

/**
 * L'interrupteur des codes, chantier 45 (D17) : allumé par défaut, il ne
 * compte que la collection allumée. Éteint, aucun code ne marche ; ce qui est
 * mis de côté arrive quand même.
 */
export async function setCodesSwitchAction(enabled: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.boolean().safeParse(enabled);
  if (!parsed.success) return { ok: false, error: 'Valeur invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const res = await setCodesEnabled(mobile, parsed.data);
  if (!res.ok) return res;
  refresh();
  revalidatePath('/config/mobile');
  await logAdminAction(admin, {
    action: 'reglages.app',
    details: { cles: ['codes_enabled'], valeur: parsed.data },
  });
  return { ok: true, value: undefined };
}

/** Où en est un mot tapé : ce qui ne va pas, ou s'il a déjà servi (§7.2). Rien n'est écrit. */
export async function checkCodeWordAction(
  word: string,
): Promise<ActionResult<{ word: string; problem: string | null; taken: boolean }>> {
  await requireAdmin();
  const parsed = z.string().max(64).safeParse(word);
  if (!parsed.success) return { ok: false, error: 'Mot invalide.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;
  try {
    return { ok: true, value: await checkCodeWord(mobile, parsed.data) };
  } catch {
    return { ok: false, error: 'La base ne répond pas : le mot sera vérifié à l’enregistrement.' };
  }
}

/**
 * Crée le code d'un épisode (§7.2) : l'épisode relu sur le site, son numéro
 * et son titre recopiés (D5). Rend l'identifiant du code.
 */
export async function createEpisodeCodeAction(
  form: z.infer<typeof formSchema>,
): Promise<ActionResult<string>> {
  const admin = await requireAdmin();
  const parsed = formSchema.safeParse(form);
  if (!parsed.success) return { ok: false, error: 'Champs invalides.' };
  const checked = validateEpisodeCode(parsed.data, new Date());
  if (!checked.ok) return checked;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const episode = await loadSiteEpisode(checked.value.episodeId);
  if (!episode) return { ok: false, error: 'Cet épisode n’existe plus sur le site.' };
  const res = await createEpisodeCode(
    mobile,
    checked.value,
    { id: episode.id, season: episode.season, number: episode.number, title: episode.title },
    admin.email,
  );
  if (!res.ok) return res;
  refresh(res.value);
  await logAdminAction(admin, {
    action: 'collection.code_cree',
    target: checked.value.word,
    details: {
      code: res.value,
      episode: episode.id,
      saison: episode.season,
      numero: episode.number,
      vignette: checked.value.vignetteId,
      ouverture: checked.value.opensAt.toISOString(),
      fin: checked.value.endsAt.toISOString(),
    },
  });
  return res;
}

/**
 * Change un code d'épisode (§7.2) : la fenêtre tant qu'il n'est pas fini ;
 * le mot, la vignette et l'ouverture tant qu'il n'est pas ouvert. Rend le
 * nombre de champs changés.
 */
export async function updateEpisodeCodeAction(
  id: string,
  change: z.infer<typeof changeSchema>,
): Promise<ActionResult<number>> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsed = changeSchema.safeParse(change);
  if (!parsedId.success || !parsed.success) return { ok: false, error: 'Champs invalides.' };
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const now = new Date();
  const code = await loadEpisodeCode(mobile, parsedId.data, now);
  if (!code) return { ok: false, error: 'Ce code n’existe plus.' };
  if (code.state === 'cut') return { ok: false, error: 'Un code coupé ne change plus.' };
  if (code.state === 'ended') return { ok: false, error: 'Un code fini ne change plus.' };

  if (parsed.data.word !== undefined) {
    const problem = codeWordProblem(parsed.data.word);
    if (problem) return { ok: false, error: problem };
  }
  if (parsed.data.vignetteId !== undefined && !idSchema.safeParse(parsed.data.vignetteId).success) {
    return { ok: false, error: 'Choisis la vignette.' };
  }
  const window = windowChange(code, parsed.data, now);
  if (!window.ok) return window;

  const res = await updateEpisodeCode(mobile, code, {
    word: parsed.data.word,
    vignetteId: parsed.data.vignetteId,
    ...window.value,
  });
  if (!res.ok) return res;
  refresh(code.id);
  if (res.value.length > 0) {
    const word = parsed.data.word !== undefined ? codeWordOf(parsed.data.word) : code.word;
    const opensAt = window.value.opensAt?.toISOString();
    const endsAt = window.value.endsAt?.toISOString();
    await logAdminAction(admin, {
      action: 'collection.code_modifie',
      target: word,
      details: {
        code: code.id,
        champs: res.value,
        ancien_mot: word !== code.word ? code.word : undefined,
        ouverture: opensAt,
        fin: endsAt,
      },
    });
  }
  return { ok: true, value: res.value.length };
}

/** Coupe un code qui a fui, avec son motif (D18) : ce qui est donné ou mis de côté reste. */
export async function cutCodeAction(id: string, reason: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsedReason = z.string().max(400).safeParse(reason);
  if (!parsedId.success || !parsedReason.success) return { ok: false, error: 'Geste invalide.' };
  const motif = checkCutReason(parsedReason.data);
  if (!motif.ok) return motif;
  const mobile = createMobileClient();
  if (!mobile) return NOT_CONFIGURED;

  const code = await loadEpisodeCode(mobile, parsedId.data);
  if (!code) return { ok: false, error: 'Ce code n’existe plus.' };
  const res = await cutCode(mobile, code.id, motif.value);
  if (!res.ok) return res;
  refresh(code.id);
  await logAdminAction(admin, {
    action: 'collection.code_coupe',
    target: code.word,
    details: { code: code.id, motif: motif.value, comptes: code.used, mis_de_cote: code.waiting },
  });
  return { ok: true, value: undefined };
}
