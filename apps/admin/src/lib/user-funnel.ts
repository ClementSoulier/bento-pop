/**
 * L'entonnoir d'usage de l'app mobile, et le modèle de ligne de la liste.
 *
 * Fonctions pures, sans accès réseau : c'est ce qui permet de les tester, et
 * elles portent la seule logique de ce chantier qui puisse se tromper en
 * silence. Un compteur faux ne lève aucune erreur, il oriente juste mal les
 * décisions.
 */

import { latestWithDay, type MemberStreakRow } from './frequentation';
import type { GuestCodeState } from './guest-claim';

export type UserKind = 'member' | 'editorial';

/** Ce que l'admin sait d'un compte d'authentification. */
/**
 * Un compte d'authentification. `email`, l'adresse qui garde le compte depuis
 * le chantier 28, ou `null` pour un compte anonyme.
 */
export type AuthAccount = { id: string; createdAt: string; email?: string | null };

/** Une ligne de `public.users`, telle que lue par le service-role. */
export type ProfileRow = {
  id: string;
  pseudo: string;
  display_name: string | null;
  kind: UserKind;
  created_at: string;
  last_seen_at: string | null;
  platform: 'ios' | 'android' | null;
  app_version: string | null;
  /**
   * Chantier 35 : le tampon d'invité et la date de réclamation. Absents tant
   * que la migration `20261202100000_guest_claims.sql` n'est pas appliquée :
   * la page lit alors sans eux, et la liste reste utilisable.
   */
  guest_badge_at?: string | null;
  claimed_at?: string | null;
  /** Chantier 51 : la dernière visite depuis un navigateur, cf. `TelemetryRow`. */
  web_seen_at?: string | null;
};

/** Une ligne de `user_telemetry`, telle que lue par le service-role. */
export type TelemetryRow = {
  user_id: string;
  /** Le dernier lancement de l'app, sur un téléphone. */
  last_seen_at: string | null;
  platform: 'ios' | 'android' | null;
  app_version: string | null;
  /**
   * Chantier 51 : la dernière visite depuis un navigateur. Absente tant que la
   * migration `20261214200000_version_web.sql` n'est pas appliquée.
   */
  web_seen_at?: string | null;
};

/**
 * Un bento. Une personne peut en avoir plusieurs depuis le chantier 16.
 *
 * `id`, `slug` et `is_primary` ne sont pas décoratifs : sans eux, deux bentos
 * d'un même compte étaient indiscernables une fois chargés, et le `Map` qui
 * les rangeait par `user_id` en perdait un en silence.
 */
export type BentoRow = {
  id: string;
  user_id: string;
  slug: string;
  is_primary: boolean;
  published_at: string | null;
  is_featured: boolean;
  slots: number;
};

export type UserListRow = {
  id: string;
  pseudo: string;
  displayName: string | null;
  kind: UserKind;
  createdAt: string;
  /**
   * La plus récente des visites connues : téléphone, navigateur, ou dernier
   * jour relevé (chantier 56, D18).
   */
  lastSeenAt: string | null;
  /** Chantier 56 (D15) : ses jours d'affilée en cours, zéro sans suite. */
  streakDays: number;
  /** Chantier 56 (D10) : `false` quand l'équipe l'a sorti de la fréquentation. */
  counted: boolean;
  /** La dernière visite depuis un navigateur, ou `null` : jamais venu par le web. */
  webSeenAt: string | null;
  platform: 'ios' | 'android' | null;
  appVersion: string | null;
  /** `true` si un compte d'authentification existe pour cet identifiant. */
  hasAuthAccount: boolean;
  /**
   * L'adresse qui garde ce compte, ou `null`. Chantier 28, D13 : en entier
   * ici, pour retrouver le compte d'une demande de suppression écrite depuis
   * cette adresse ; masquée dans l'app.
   */
  keptEmail: string | null;
  /** Le bento principal : c'est lui que `/u/<pseudo>` met en avant. */
  slots: number;
  publishedAt: string | null;
  isFeatured: boolean;
  /** Tous ses bentos, principal compris. Chantier 16. */
  bentoCount: number;
  /** Combien sont en ligne. */
  publishedCount: number;
  /** Chantier 35 (D7) : le tampon d'invité, sur tout compte. */
  guestBadge: boolean;
  /** Chantier 35 (D16) : la date à laquelle l'invité a réclamé ce profil. */
  claimedAt: string | null;
  /**
   * L'état du dernier code de récupération, d'un profil invité (chantier 35,
   * D9) ou d'un membre sans adresse (chantier 50) ; `null` pour un compte
   * gardé, qui n'en a pas besoin.
   */
  guestCode: GuestCodeState | null;
  /** Chantier 50 : la date à laquelle un membre a récupéré ce compte perdu. */
  recoveredAt: string | null;
};

/**
 * Une installation qui n'a jamais choisi de pseudo.
 *
 * On n'en connaît que l'identifiant et la date. C'est peu, mais les compter
 * est tout l'intérêt : ils représentent un tiers des installations, et
 * personne ne les voyait.
 */
export type OrphanRow = { id: string; createdAt: string };

/**
 * Trois nombres, et surtout trois noms.
 *
 * « Nombre d'utilisateurs » ne veut rien dire ici : 106 personnes ont
 * installé l'app, 70 ont choisi un pseudo, 26 ont publié. Les confondre fait
 * prendre de mauvaises décisions, donc l'écran les nomme séparément.
 *
 * Les profils éditoriaux ne comptent dans aucun des trois : ils n'ont pas
 * installé l'app, et leur bento a été composé par l'équipe.
 */
export type Funnel = {
  installs: number;
  members: number;
  started: number;
  published: number;
  editorial: number;
  /** Installations sans profil. */
  orphans: number;
};

export function computeFunnel(
  accounts: AuthAccount[],
  profiles: ProfileRow[],
  bentos: BentoRow[],
): Funnel {
  const members = profiles.filter((p) => p.kind === 'member');
  const memberIds = new Set(members.map((m) => m.id));
  const profileIds = new Set(profiles.map((p) => p.id));

  // Un bento ne compte que s'il appartient à un membre : ceux des profils
  // éditoriaux sont du contenu, pas de l'usage.
  const memberBentos = bentos.filter((b) => memberIds.has(b.user_id));

  // Des PERSONNES, et non des bentos. La documentation de cet écran lit ces
  // deux nombres comme « 70 ont choisi un pseudo, 26 ont publié » : compter
  // les bentos rendrait l'entonnoir non monotone dès qu'un compte en a deux,
  // et `funnelShare` pourrait dépasser 100 %. Chantier 16.
  const avecBento = new Set(memberBentos.map((b) => b.user_id));
  const avecPublie = new Set(
    memberBentos.filter((b) => b.published_at !== null).map((b) => b.user_id),
  );

  return {
    installs: accounts.length,
    members: members.length,
    started: avecBento.size,
    published: avecPublie.size,
    editorial: profiles.length - members.length,
    orphans: accounts.filter((a) => !profileIds.has(a.id)).length,
  };
}

/** Part d'une étape sur les installations, arrondie à l'entier. */
export function funnelShare(step: number, installs: number): number {
  if (installs <= 0) return 0;
  return Math.round((step / installs) * 100);
}

/**
 * Rattache sa télémétrie à chaque profil.
 *
 * Depuis la migration `20260915000000_close_privilege_gaps.sql`, elle ne vit
 * plus dans `users`, dont les trois colonnes restent vides : un trigger la
 * range dans `user_telemetry`, que les clients ne lisent pas. La table privée
 * l'emporte donc. La valeur du profil ne sert que tant que la migration n'est
 * pas appliquée, pour que le back-office puisse partir avant elle.
 */
export function attachTelemetry(profiles: ProfileRow[], telemetry: TelemetryRow[]): ProfileRow[] {
  const byUser = new Map(telemetry.map((t) => [t.user_id, t]));
  return profiles.map((p) => {
    const t = byUser.get(p.id);
    if (!t) return p;
    return {
      ...p,
      last_seen_at: t.last_seen_at,
      platform: t.platform,
      app_version: t.app_version,
      web_seen_at: t.web_seen_at ?? null,
    };
  });
}

/** La plus récente de deux dates, ou celle qui existe. */
export function latestVisit(
  phone: string | null | undefined,
  web: string | null | undefined,
): string | null {
  if (!phone || !web) return phone ?? web ?? null;
  return Date.parse(web) > Date.parse(phone) ? web : phone;
}

/** Combien de profils sont passés par un navigateur ces derniers jours. */
export const WEB_VISITS_DAYS = 30;
export function countRecentWebVisits(
  rows: readonly Pick<UserListRow, 'webSeenAt'>[],
  now: Date = new Date(),
): number {
  const since = now.getTime() - WEB_VISITS_DAYS * 86_400_000;
  return rows.filter((r) => r.webSeenAt !== null && Date.parse(r.webSeenAt) >= since).length;
}

/**
 * Assemble les trois sources en lignes affichables.
 *
 * Trié par dernière visite décroissante, en repli sur la date d'inscription.
 * Le repli n'est pas cosmétique : tant que l'app instrumentée n'est pas
 * déployée, `last_seen_at` est nul pour tout le monde, et un tri sur une
 * colonne vide rendrait une liste dans un ordre arbitraire.
 */
export function buildUserRows(
  profiles: ProfileRow[],
  bentos: BentoRow[],
  authIds: ReadonlySet<string>,
  keptEmails: ReadonlyMap<string, string> = new Map(),
  codeStates: ReadonlyMap<string, GuestCodeState> = new Map(),
  streaks: ReadonlyMap<string, MemberStreakRow> = new Map(),
): UserListRow[] {
  // Tous les bentos d'une personne, et non le dernier arrivé. Le `Map` que
  // ce groupement remplace écrasait silencieusement les précédents : une
  // personne à deux bentos n'en montrait qu'un, et lequel dépendait de
  // l'ordre dans lequel PostgREST les avait rendus, sans `order by`.
  const bentosByUser = new Map<string, BentoRow[]>();
  for (const b of bentos) {
    const liste = bentosByUser.get(b.user_id);
    if (liste) liste.push(b);
    else bentosByUser.set(b.user_id, [b]);
  }

  return profiles
    .map((p) => {
      const siens = bentosByUser.get(p.id) ?? [];
      // Le principal porte la cellule ; à défaut, le premier venu, pour ne
      // pas afficher « aucun » à quelqu'un qui en a.
      const bento = siens.find((b) => b.is_primary) ?? siens[0];
      const keptEmail = keptEmails.get(p.id) ?? null;
      const code = codeStates.get(p.id) ?? { kind: 'none' as const };
      const streak = streaks.get(p.id);
      return {
        id: p.id,
        pseudo: p.pseudo,
        displayName: p.display_name,
        kind: p.kind,
        createdAt: p.created_at,
        lastSeenAt: latestWithDay(
          latestVisit(p.last_seen_at, p.web_seen_at),
          streak?.last_day ?? null,
        ),
        streakDays: streak?.current_days ?? 0,
        counted: streak?.counted ?? true,
        webSeenAt: p.web_seen_at ?? null,
        platform: p.platform,
        appVersion: p.app_version,
        hasAuthAccount: authIds.has(p.id),
        keptEmail,
        slots: bento?.slots ?? 0,
        publishedAt: bento?.published_at ?? null,
        isFeatured: bento?.is_featured ?? false,
        bentoCount: siens.length,
        publishedCount: siens.filter((b) => b.published_at !== null).length,
        guestBadge: Boolean(p.guest_badge_at),
        claimedAt: p.claimed_at ?? null,
        guestCode: p.kind === 'editorial' || !keptEmail ? code : null,
        // Le code d'un invité qui a réclamé son profil le suit aussi : sa
        // date est déjà dans `claimedAt`.
        recoveredAt:
          p.kind === 'member' && !p.claimed_at && code.kind === 'used' ? code.usedAt : null,
      };
    })
    .sort((a, b) => {
      const left = a.lastSeenAt ?? a.createdAt;
      const right = b.lastSeenAt ?? b.createdAt;
      return right.localeCompare(left);
    });
}

/** Les comptes d'authentification sans profil, du plus récent au plus ancien. */
export function buildOrphanRows(
  accounts: AuthAccount[],
  profiles: ProfileRow[],
): OrphanRow[] {
  const known = new Set(profiles.map((p) => p.id));
  return accounts
    .filter((a) => !known.has(a.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Filtre de recherche, sur le pseudo, le nom affiché et l'adresse d'un compte
 * gardé (chantier 28).
 *
 * Insensible à la casse et aux accents : chercher « eleonore » doit trouver
 * « Éléonore ». `normalize('NFD')` sépare les accents de leur lettre, la
 * plage Unicode retirée étant celle des diacritiques combinants.
 */
export function filterUsers(rows: UserListRow[], query: string): UserListRow[] {
  const needle = fold(query);
  if (!needle) return rows;
  return rows.filter(
    (r) =>
      fold(r.pseudo).includes(needle) ||
      fold(r.displayName ?? '').includes(needle) ||
      fold(r.keptEmail ?? '').includes(needle),
  );
}

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
