import 'server-only';
import * as z from 'zod4';
import { updateSettings } from '@/app/(protected)/config/actions';
import { loadSettings } from '@/app/(protected)/config/load';
import { updateCta, updateHeroTiktok, updateLink } from '@/app/(protected)/links/actions';
import { loadLinks } from '@/app/(protected)/links/load';
import { logAdminAction } from '@/lib/audit';
import { list, patch, yesNo } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import type { Deletion } from './deletions';
import { needOne } from './input';
import { changes, loaded, webUrl } from './site-common';

/** Les liens, les boutons et la saison de bento-pop.com. */

const SLOTS = { principal: 'primary', secondaire: 'secondary' } as const;
const slotName = (slot: string) => (slot === 'primary' ? 'principal' : 'secondaire');

const reglagesSite = defineTool({
  name: 'reglages_site',
  title: 'Voir les réglages du site',
  description:
    'Les liens (réseaux, plateformes d’écoute, contact), les deux boutons de l’accueil, le TikTok mis en avant et le numéro de saison de bento-pop.com.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const [{ links, ctas, heroTiktok }, { settings }] = await Promise.all([
      loadLinks().then(loaded),
      loadSettings().then(loaded),
    ]);
    return [
      `Saison : ${settings.seasonNumber}`,
      '',
      'Liens',
      list(
        links,
        (l) =>
          `${l.kind} | ${l.name} | ${l.enabled ? 'affiché' : 'masqué'} | ${l.url || 'sans adresse'}`,
      ),
      '',
      'Boutons de l’accueil',
      list(ctas, (c) => `${slotName(c.slot)} | ${c.label} | ${c.url}`),
      '',
      `TikTok de l’accueil : ${heroTiktok.enabled ? 'affiché' : 'masqué'}, ${heroTiktok.tiktokUrl || 'sans adresse'}`,
      'Vidéo de l’accueil : toujours la dernière émission publiée.',
    ].join('\n');
  },
});

const modifierReglagesSite = defineTool({
  name: 'modifier_reglages_site',
  title: 'Modifier les réglages du site',
  description:
    'Change les liens, les boutons de l’accueil, le TikTok mis en avant ou le numéro de saison de bento-pop.com. Visible aussitôt.',
  level: 'write',
  input: z.strictObject({
    liens: z
      .array(
        z.strictObject({
          lien: z.enum([
            'youtube',
            'spotify',
            'instagram',
            'tiktok',
            'x',
            'discord',
            'mail',
            'deezer',
            'apple',
          ]),
          adresse: z
            .string()
            .trim()
            .max(500)
            .optional()
            .describe('https://… ; pour mail, l’adresse de contact'),
          affiche: z.boolean().optional(),
        }),
      )
      .min(1)
      .max(9)
      .optional(),
    boutons: z
      .array(
        z.strictObject({
          bouton: z.enum(['principal', 'secondaire']),
          texte: z.string().trim().min(1).max(80).optional(),
          adresse: webUrl.min(1).optional(),
        }),
      )
      .min(1)
      .max(2)
      .optional(),
    tiktok: z
      .strictObject({
        adresse: webUrl
          .optional()
          .describe(
            'Adresse complète, https://www.tiktok.com/@compte/video/123…, pas un lien court',
          ),
        affiche: z.boolean().optional(),
      })
      .optional(),
    saison: z.number().int().min(1).max(99).optional(),
  }),
  covers: [
    'links/actions.ts#updateLink',
    'links/actions.ts#updateCta',
    'links/actions.ts#updateHeroTiktok',
    'config/actions.ts#updateSettings',
  ],
  async run({ liens, boutons, tiktok, saison }, { admin }) {
    needOne({ liens, boutons, tiktok, saison });
    const [{ links, ctas, heroTiktok }, { settings }] = await Promise.all([
      loadLinks().then(loaded),
      loadSettings().then(loaded),
    ]);

    // Tout se vérifie avant la première écriture : l'action d'un lien ne contrôle pas son adresse.
    const newLinks = (liens ?? []).map(({ lien, adresse, affiche }) => {
      const before = links.find((l) => l.kind === lien);
      if (!before) throw new ToolError(`Lien absent du site : ${lien}.`);
      const after = patch(before, { url: adresse, enabled: affiche });
      const valid = lien === 'mail' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/ : /^https?:\/\/\S+$/;
      if (after.url ? !valid.test(after.url) : after.enabled) {
        throw new ToolError(
          after.url
            ? `Adresse illisible pour ${lien} : ${after.url}`
            : `Le lien ${lien} n’a pas d’adresse : donne-la pour l’afficher.`,
        );
      }
      return { before, after };
    });
    const newCtas = (boutons ?? []).map(({ bouton, texte, adresse }) => {
      const before = ctas.find((c) => c.slot === SLOTS[bouton]);
      if (!before) throw new ToolError(`Bouton absent du site : ${bouton}.`);
      return { before, after: patch(before, { label: texte, url: adresse }) };
    });
    const newTiktok = patch(heroTiktok, { tiktokUrl: tiktok?.adresse, enabled: tiktok?.affiche });

    const done: string[] = [];
    /** Ce qui va au journal : jamais une adresse mail, même celle du contact. */
    const noted: string[] = [];
    // Le TikTok en premier : c'est le seul que son action peut encore refuser.
    const tiktokDone = changes(heroTiktok, newTiktok, {
      tiktokUrl: 'TikTok, adresse',
      enabled: ['TikTok, affiché', yesNo],
    });
    if (tiktokDone.length) must(await updateHeroTiktok(newTiktok));
    done.push(...tiktokDone);
    noted.push(...tiktokDone);
    for (const { before, after } of newLinks) {
      const changed = changes(before, after, {
        url: `${before.name}, adresse`,
        enabled: [`${before.name}, affiché`, yesNo],
      });
      if (changed.length)
        must(await updateLink({ id: after.id, url: after.url, enabled: after.enabled }));
      done.push(...changed);
      noted.push(
        ...(before.kind === 'mail' && changed.length ? [`${before.name} : changé`] : changed),
      );
    }
    for (const { before, after } of newCtas) {
      const name = `bouton ${slotName(before.slot)}`;
      const changed = changes(before, after, { label: `${name}, texte`, url: `${name}, adresse` });
      if (changed.length) must(await updateCta(after));
      done.push(...changed);
      noted.push(...changed);
    }
    if (saison !== undefined && saison !== settings.seasonNumber) {
      // L'action de la saison écrit sa propre ligne au journal : sans celle-ci, les
      // autres changements du même appel n'y seraient pas.
      if (noted.length) {
        await logAdminAction(admin, {
          action: 'claude.modifier_reglages_site',
          details: { changements: noted },
        });
      }
      must(await updateSettings({ seasonNumber: saison }));
      done.push(`saison : ${settings.seasonNumber} → ${saison}`);
    }
    return {
      text: done.length
        ? `Réglages du site changés\n${list(done, (c) => c)}`
        : 'Rien n’a changé : le site avait déjà ces valeurs.',
      unchanged: done.length === 0,
      details: { changements: noted },
    };
  },
});

export const SITE_TOOLS: readonly ToolDef[] = [reglagesSite, modifierReglagesSite];

/** Rien à supprimer ici : un lien se masque. */
export const SITE_DELETIONS: Record<string, Deletion> = {};
