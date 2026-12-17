import 'server-only';
import * as z from 'zod4';
import { deleteMember, saveMember, type MemberFormPayload } from '@/app/(protected)/team/actions';
import type { MemberRow } from '@/app/(protected)/team/TeamClient';
import { loadTeam } from '@/app/(protected)/team/load';
import { createServerClient } from '@/lib/supabase/server';
import { count, fields, list, patch, quoted } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import type { Deletion } from './deletions';
import { id, image, needOne } from './input';
import { changes, imageUrl, loaded, webUrl } from './site-common';

/** L'équipe affichée sur bento-pop.com. Rien à voir avec les comptes du back-office. */

async function memberOf(memberId: string): Promise<MemberRow> {
  const member = loaded(await loadTeam()).members.find((m) => m.id === memberId);
  if (!member) throw new ToolError(`Membre de l’équipe introuvable : ${memberId}`);
  return member;
}

/** Les valeurs du formulaire vide, celles de l'écran. */
const BLANK = {
  bio: '',
  photo_kind: 'gradient',
  photo_from: '#2a3142',
  photo_to: '#4a5266',
  rotation: 0,
  display_order: 0,
} as const;

const payloadOf = ({ photo_from, photo_to, ...m }: MemberRow): MemberFormPayload => ({
  ...m,
  photo_from: photo_from ?? undefined,
  photo_to: photo_to ?? undefined,
  photo_url: m.photo_url ?? '',
  instagram_url: m.instagram_url ?? '',
  youtube_url: m.youtube_url ?? '',
  twitch_url: m.twitch_url ?? '',
  x_url: m.x_url ?? '',
  website_url: m.website_url ?? '',
});

const equipeSite = defineTool({
  name: 'equipe_site',
  title: 'Voir l’équipe du site',
  description:
    'Les membres de la bande affichés sur bento-pop.com : pseudo, rôle, bio, photo, réseaux.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const { members } = loaded(await loadTeam());
    return members
      .map((m) =>
        fields([
          ['Pseudo', m.name],
          ['Rôle', m.nick],
          ['Bio', m.bio && quoted(m.bio, 500)],
          [
            'Photo',
            m.photo_kind === 'image' && m.photo_url
              ? m.photo_url
              : `initiales ${m.initials} sur un dégradé`,
          ],
          [
            'Réseaux',
            [m.instagram_url, m.youtube_url, m.twitch_url, m.x_url, m.website_url]
              .filter(Boolean)
              .join(', '),
          ],
          ['Ordre', m.display_order],
          ['Identifiant', m.id],
        ]),
      )
      .join('\n\n');
  },
});

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Couleur attendue, #2a3142');

const enregistrerMembre = defineTool({
  name: 'enregistrer_membre_equipe',
  title: 'Ajouter ou modifier un membre de l’équipe du site',
  description:
    'Ajoute une personne à la team de bento-pop.com, ou change les champs donnés si id est fourni. Visible sur le site aussitôt. Ne donne aucun accès au back-office.',
  level: 'write',
  input: z.strictObject({
    id: id('du membre à modifier').optional(),
    pseudo: z.string().trim().min(1).max(80).optional(),
    role: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .optional()
      .describe('Le surnom affiché dessous, « Le Captain »'),
    bio: z.string().trim().max(500).optional(),
    initiales: z
      .string()
      .trim()
      .min(1)
      .max(4)
      .optional()
      .describe('Montrées quand il n’y a pas de photo'),
    photo: image
      .optional()
      .describe('Image déposée (usage photo_equipe). Vide pour revenir aux initiales'),
    couleurs: z
      .tuple([color, color])
      .optional()
      .describe('Début et fin du dégradé derrière les initiales'),
    rotation: z.number().min(-15).max(15).optional().describe('Inclinaison du polaroid, en degrés'),
    ordre: z.number().int().min(0).max(9999).optional().describe('0 en premier (par défaut)'),
    instagram: webUrl.optional(),
    youtube: webUrl.optional(),
    twitch: webUrl.optional(),
    x: webUrl.optional(),
    site_web: webUrl.optional(),
  }),
  covers: ['team/actions.ts#saveMember'],
  async run({ id: memberId, photo, couleurs, ...args }) {
    const given = {
      name: args.pseudo,
      nick: args.role,
      bio: args.bio,
      initials: args.initiales?.toUpperCase(),
      photo_from: couleurs?.[0],
      photo_to: couleurs?.[1],
      rotation: args.rotation,
      display_order: args.ordre,
      instagram_url: args.instagram,
      youtube_url: args.youtube,
      twitch_url: args.twitch,
      x_url: args.x,
      website_url: args.site_web,
    };
    if (memberId) needOne({ ...given, photo });
    const member = memberId ? payloadOf(await memberOf(memberId)) : null;
    const url = await imageUrl(photo, 'photo_equipe', [member?.photo_url]);
    const look =
      url === undefined
        ? {}
        : { photo_url: url, photo_kind: url ? ('image' as const) : ('gradient' as const) };

    if (!member) {
      const { name, nick, initials } = given;
      if (!name || !nick || !initials)
        throw new ToolError('Un nouveau membre demande au moins pseudo, role et initiales.');
      const res = must(
        await saveMember({
          ...patch<MemberFormPayload>({ ...BLANK, name, nick, initials }, given),
          ...look,
        }),
      );
      return {
        text: `Ajouté à l’équipe du site : ${name}, ${nick}. Identifiant : ${res.id}`,
        target: name,
        details: { membre: res.id, cree: true },
      };
    }
    const next = { ...patch(member, given), ...look };
    const done = changes(member, next, {
      name: 'pseudo',
      nick: 'rôle',
      bio: 'bio',
      initials: 'initiales',
      photo_kind: ['visuel', (k) => (k === 'image' ? 'photo' : 'initiales')],
      photo_url: 'photo',
      photo_from: 'couleur de début',
      photo_to: 'couleur de fin',
      rotation: 'inclinaison',
      display_order: 'ordre',
      instagram_url: 'Instagram',
      youtube_url: 'YouTube',
      twitch_url: 'Twitch',
      x_url: 'X',
      website_url: 'site web',
    });
    if (done.length === 0)
      return { text: 'Rien n’a changé : la fiche avait déjà ces valeurs.', unchanged: true };
    must(await saveMember(next));
    return {
      text: `Équipe du site, ${next.name}\n${list(done, (c) => c)}`,
      target: next.name,
      details: { membre: memberId, changements: done },
    };
  },
});

export const EQUIPE_TOOLS: readonly ToolDef[] = [equipeSite, enregistrerMembre];

export const EQUIPE_DELETIONS: Record<string, Deletion> = {
  membre_equipe: {
    label: 'une personne de l’équipe affichée sur le site',
    covers: ['team/actions.ts#deleteMember'],
    async preview(memberId) {
      const member = await memberOf(memberId);
      const supabase = await createServerClient();
      const used = await Promise.all(
        (
          [
            'landing_show_episode_hosts',
            'landing_podcast_episode_hosts',
            'landing_blog_post_authors',
          ] as const
        ).map(async (table) => {
          const { count: n, error } = await supabase
            .from(table)
            .select('team_member_id', { count: 'exact', head: true })
            .eq('team_member_id', memberId);
          if (error) throw new Error(`[mcp] ${table} : ${error.message}`);
          return n ?? 0;
        }),
      );
      const [shows = 0, podcasts = 0, posts = 0] = used;
      return {
        title: `Retirer ${member.name} de l’équipe du site`,
        lines: [
          ['Rôle', member.nick],
          [
            'Disparaît aussi des animateurs de',
            `${count(shows, 'émission')} et ${count(podcasts, 'podcast')}`,
          ],
          ['Sa signature quitte', count(posts, 'article')],
        ],
        warning:
          'La suppression ne se défait pas. Son compte au back-office, s’il en a un, ne change pas.',
      };
    },
    async run(memberId) {
      const member = await memberOf(memberId);
      must(await deleteMember(memberId));
      return {
        text: `${member.name} ne fait plus partie de l’équipe du site.`,
        target: member.name,
      };
    },
  },
};
