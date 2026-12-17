import 'server-only';
import * as z from 'zod4';
import {
  createTeamAccount,
  issueAccessLink,
  restoreTeamAccount,
  revokeTeamAccount,
  type IssuedLink,
} from '@/app/(protected)/comptes/actions';
import type { AdminRole } from '@/lib/access';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  accountStatus,
  invitationMessage,
  revokeProblem,
  type AccountStatus,
} from '@/lib/team-accounts';
import { loadTeamAccounts } from '@/lib/team-accounts-data';
import { adminUrl } from '../config';
import { day, list, when } from '../format';
import {
  ToolError,
  defineTool,
  must,
  type ToolContext,
  type ToolDef,
  type ToolOutput,
} from '../tool';

/** Qui peut entrer dans le back-office. */

const ROLES: Record<AdminRole, string> = { admin: 'admin', editor: 'éditeur' };

const statusText = (s: AccountStatus) =>
  ({
    active: 'actif',
    invited: 'invité, lien pas encore ouvert',
    invitation_expired: 'invitation périmée',
    unfinished: 'sans double authentification, jamais entré',
    unknown: 'état illisible',
  })[s.kind];

async function load() {
  const client = createAdminClient();
  if (!client) throw new ToolError('Les comptes ne sont pas lisibles : clé du serveur manquante.');
  return loadTeamAccounts(client);
}

const comptesAdmin = defineTool({
  name: 'comptes_admin',
  title: 'Voir les comptes du back-office',
  description:
    'Qui a accès au back-office, avec quel rôle et depuis quand, et les comptes fermés. Ce ne sont ni les membres de l’app, ni l’équipe présentée sur le site.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const { open, closed } = await load();
    return [
      `Avec accès\n${list(open, (a) =>
        [
          a.email || 'adresse inconnue',
          ROLES[a.role],
          statusText(accountStatus(a)),
          `dernière connexion ${when(a.lastSignInAt)}`,
          a.lastAction && `dernière action ${a.lastAction.action}, ${when(a.lastAction.at)}`,
        ]
          .filter(Boolean)
          .join(' | '),
      )}`,
      `Sans accès\n${list(closed, (a) =>
        [
          a.email || 'adresse inconnue',
          a.revoked
            ? `accès retiré ${when(a.revoked.at)} par ${a.revoked.by}`
            : 'jamais eu d’accès',
          `créé ${day(a.createdAt)}`,
        ].join(' | '),
      )}`,
    ].join('\n\n');
  },
});

const accountInput = z.strictObject({
  geste: z.enum(['inviter', 'nouveau_lien', 'retirer', 'retablir']),
  email: z.email().trim().toLowerCase().max(254),
  role: z
    .enum(['admin', 'editor'])
    .optional()
    .describe('Pour inviter ou rétablir. editor : tout, sauf gérer les comptes.'),
});

type Args = z.output<typeof accountInput>;

async function plan({ geste, email, role }: Args, { admin }: ToolContext) {
  const { open, closed } = await load();
  const current = open.find((a) => a.email.toLowerCase() === email);
  const former = closed.find((a) => a.email.toLowerCase() === email);
  if ((geste === 'inviter' || geste === 'retablir') && !role)
    throw new ToolError('Dis quel rôle donner : admin ou editor.');
  if (geste === 'inviter') {
    if (current) throw new ToolError('Cette adresse a déjà accès au back-office.');
    if (former) throw new ToolError('Un compte fermé porte déjà cette adresse : rétablis-le.');
    return { userId: null, role: role! };
  }
  if (geste === 'retablir') {
    if (current) throw new ToolError('Ce compte a déjà accès au back-office.');
    if (!former) throw new ToolError('Aucun compte fermé à cette adresse : invite-la.');
    return { userId: former.id, role: role! };
  }
  if (!current) throw new ToolError('Aucun compte avec accès à cette adresse.');
  const problem = geste === 'retirer' ? revokeProblem(admin, current.id) : null;
  if (problem) throw new ToolError(problem);
  return { userId: current.id, role: current.role };
}

/** Le lien ouvre le back-office : il reste sur la page de validation, jamais chez Claude. */
const withLink = (text: string, target: string, link: IssuedLink): ToolOutput => ({
  text: `${text} Le message à envoyer, avec son lien, est affiché sur la page de validation.`,
  target,
  secret: {
    label: 'Message à envoyer',
    value: invitationMessage({ ...link, url: `${adminUrl()}${link.path}` }),
  },
});

const EFFECTS: Record<Args['geste'], string> = {
  inviter: 'Le compte est créé. Un lien à lui envoyer s’affiche ici après validation.',
  nouveau_lien:
    'Un nouveau lien pour choisir un mot de passe s’affiche ici après validation. Le précédent cesse de marcher.',
  retirer:
    'La personne est déconnectée tout de suite et ne peut plus entrer. Son Claude est coupé aussi.',
  retablir: 'L’accès revient. Un lien à lui envoyer s’affiche ici après validation.',
};
const TITLES: Record<Args['geste'], string> = {
  inviter: 'Donner accès au back-office à',
  nouveau_lien: 'Tirer un nouveau lien d’accès pour',
  retirer: 'Retirer l’accès au back-office de',
  retablir: 'Rendre l’accès au back-office à',
};

const gererCompteAdmin = defineTool({
  name: 'gerer_compte_admin',
  title: 'Gérer un compte du back-office',
  description:
    'Invite quelqu’un au back-office, tire un nouveau lien d’accès, retire ou rétablit un accès.',
  level: 'click',
  adminOnly: true,
  input: accountInput,
  covers: [
    'comptes/actions.ts#createTeamAccount',
    'comptes/actions.ts#issueAccessLink',
    'comptes/actions.ts#revokeTeamAccount',
    'comptes/actions.ts#restoreTeamAccount',
  ],
  async preview(args, ctx) {
    const { role } = await plan(args, ctx);
    return {
      title: `${TITLES[args.geste]} ${args.email}`,
      lines: [
        ['Rôle', ROLES[role]],
        ['Effet', EFFECTS[args.geste]],
      ],
    };
  },
  async run(args, ctx) {
    const { userId, role } = await plan(args, ctx);
    if (args.geste === 'inviter') {
      return withLink(
        'Compte créé.',
        ROLES[role],
        must(await createTeamAccount({ email: args.email, role })),
      );
    }
    if (!userId) throw new Error('Compte sans identifiant.');
    if (args.geste === 'retirer') {
      const { warning } = must(await revokeTeamAccount({ userId }));
      return { text: `Accès retiré.${warning ? ` ${warning}` : ''}`, target: userId };
    }
    return args.geste === 'retablir'
      ? withLink('Accès rendu.', userId, must(await restoreTeamAccount({ userId, role })))
      : withLink('Nouveau lien tiré.', userId, must(await issueAccessLink({ userId })));
  },
});

export const COMPTES_TOOLS: readonly ToolDef[] = [comptesAdmin, gererCompteAdmin];
