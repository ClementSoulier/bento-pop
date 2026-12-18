/**
 * Types Supabase générés manuellement pour le MVP.
 *
 * À régénérer automatiquement plus tard avec :
 *   supabase gen types typescript --linked > apps/mobile/src/supabase/types.ts
 *
 * (depuis `/supabase-mobile/` une fois le projet linké)
 */

export type CategoryKey = 'film' | 'series' | 'artist' | 'track' | 'creator' | 'place';

export type ExternalSource =
  | 'tmdb'
  | 'musicbrainz'
  | 'wikidata'
  | 'osm'
  | 'igdb'
  | 'manual'
  | 'user' // soumis par un utilisateur via le nouveau flow (1.1.0+)
  | 'admin'; // créé directement par l'équipe via le BO

export type ItemStatus = 'draft' | 'pending' | 'validated' | 'rejected' | 'merged';

export type ImageSuggestionStatus = 'pending' | 'accepted' | 'dismissed';

/** Nature d'un profil, cf. la migration `20260913000000_admin_users.sql`. */
export type UserKind = 'member' | 'editorial';

/** Les six motifs d'un signalement, chantier 22 (D10). */
export type ReportReason = 'hate' | 'harassment' | 'sexual' | 'violence' | 'spam' | 'other';

/**
 * Ce qu'on signale. `pseudo` ne vient plus que des signalements d'avant le
 * chantier 16 ; `comment` et `account` du chantier 22 ; `why` du 12.
 */
export type ReportTargetKind = 'bento' | 'pseudo' | 'comment' | 'account' | 'why';

/**
 * Le pourquoi d'une case tel que `set_bento_why` et `my_bento_whys` le
 * rendent à son propriétaire, chantier 12. `hidden_reason` n'est rendu qu'à
 * lui (D8).
 */
export type BentoWhyRow = {
  /** La clé de la case : `film`, ou `ed3_2` pour une édition. */
  case_key: string;
  body: string;
  status: 'visible' | 'hidden';
  hidden_reason: string | null;
  updated_at: string;
};

/** L'état d'un abonnement, chantier 23 : accepté, ou en attente de l'accord du compte suivi (D3). */
export type FollowStatus = 'accepted' | 'pending';

/**
 * Chantier 35 : les refus attendus de l'aperçu et de la réclamation d'un
 * profil invité. **Rendus, pas levés** : lever annulerait l'enregistrement de
 * l'essai raté, et le plafond ne compterait rien (§6.4 de la spécification).
 */
export type GuestClaimError =
  | 'guest_code_invalid'
  | 'guest_claim_rate_limited'
  | 'guest_claims_disabled'
  | 'guest_claim_needs_kept_account'
  | 'guest_claim_needs_terms'
  | 'guest_claim_edition_conflict'
  /** Chantier 50 : le code ouvre le compte même qui le saisit. */
  | 'guest_claim_own_profile';

/** Chantier 35 : ce que `preview_guest_claim` rend, sans rien consommer. */
export type GuestClaimPreview =
  | { error: GuestClaimError }
  | {
      error?: undefined;
      pseudo: string;
      display_name: string | null;
      avatar: string | null;
      guest_badge: boolean;
      /** Le bento principal du profil invité, à défaut le plus récent. */
      bento_id: string | null;
      bento_slug: string | null;
      /**
       * Le compte qui regarde a déjà un profil, et l'invité s'y fondra.
       * Toujours faux pour une récupération : lire `merge_pseudo`.
       */
      has_profile: boolean;
      /**
       * Chantier 50 : le code ouvre un compte perdu, pas un profil invité.
       * Absent d'une base d'avant la migration.
       */
      recovery?: boolean;
      /** Chantier 50 : le pseudo du profil refait, qui se fondra dans l'ancien. */
      merge_pseudo?: string | null;
    };

/** Chantier 35 : ce que `claim_guest_profile` rend. */
export type GuestClaimResult =
  | { error: GuestClaimError }
  | { error?: undefined; pseudo: string; merged: boolean };

/**
 * Les nombres d'un compte tels que `follow_summary` les rend, chantier 23.
 * `requests` n'est rendu qu'à son titulaire (D9) ; `my_status` est le lien de
 * qui lit vers ce compte, `null` s'il ne le suit pas.
 */
export type FollowSummaryRow = {
  followers: number;
  following: number;
  requests: number | null;
  my_status: FollowStatus | null;
  approval: boolean;
};

/** Ce que `follow_list` liste, chantier 23 (D8). */
export type FollowListKind = 'followers' | 'following' | 'requests';

/** Une page de `bento_likers` (chantier 54) : le nombre du cœur, et ceux qui ont un nom. */
export type BentoLikersJson = {
  total: number;
  people: Array<{
    user_id: string;
    pseudo: string;
    display_name: string | null;
    avatar: string | null;
    liked_at: string;
  }>;
};

/** Une ligne de `follow_list` : le compte, l'état et la date du lien (D8). */
export type FollowListRow = {
  user_id: string;
  pseudo: string;
  display_name: string | null;
  avatar: string | null;
  kind: UserKind;
  status: FollowStatus;
  since: string;
};

/** Un abonnement dans l'export de ses données, chantier 23 (D15). */
export type FollowExportRow = {
  user_id: string;
  pseudo: string | null;
  status: FollowStatus;
  created_at: string;
  accepted_at: string | null;
};

/** Les deux réseaux d'un compte, chantier 25 (D1). */
export type SocialNetwork = 'instagram' | 'tiktok';

/**
 * Les liens d'un compte tels que `social_links` les rend, chantier 25 (D7) :
 * à tous s'il les montre, à son titulaire toujours ; `visible` est son
 * réglage, « Afficher mes réseaux ».
 */
export type SocialLinksRow = {
  instagram: string | null;
  tiktok: string | null;
  visible: boolean;
};

/** Les huit succès du lancement, chantier 27 (§2 de la spécification, D4). */
export type AchievementKey =
  | 'first_bento'
  | 'three_bentos'
  | 'same_item_ten'
  | 'first_item'
  | 'five_items'
  | 'ten_items'
  | 'first_follower'
  | 'ten_followers';

/**
 * Un succès tel que `account_achievements_of` le rend, chantier 27 (D2) :
 * daté de l'évènement qui l'a fait gagner (D9). Depuis le 42, la clé peut être
 * celle d'un succès créé au back-office : on la passe par `isAchievementKey`
 * ou par le catalogue avant de s'en servir.
 */
export type AchievementRow = {
  key: string;
  unlocked_at: string;
};

/**
 * Les compteurs des succès, chantier 42 (§6.2 de la spécification) : une
 * liste fermée, tenue par la base. Un nouveau compteur demande du code. Les
 * deux derniers sont ceux de la collection, chantier 43 (§6.6), muets tant
 * qu'elle est éteinte.
 */
export type AchievementCounter =
  | 'bentos_published'
  | 'edition_bentos_published'
  | 'items_validated'
  | 'same_item_bentos'
  | 'followers'
  | 'comments'
  | 'account_days'
  | 'distinct_vignettes'
  | 'complete_boxes'
  /** Chantier 47 (T12) : les échanges faits, à distance et en vrai. */
  | 'trades'
  /** Chantier 59 (D9) : la plus longue série, muette tant qu'elle est éteinte. */
  | 'streak_days';

/** Les neuf Popys d'une médaille, les fichiers de `packages/brand/assets/mascot`. */
export type AchievementPopy =
  | 'content'
  | 'intello'
  | 'fille'
  | 'gene'
  | 'nani'
  | 'diable'
  | 'enerve'
  | 'intello-enerve'
  | 'malade';

/** Les sept teintes d'une médaille, celles du design (D20 de la roadmap). */
export type AchievementTint = 'yolk' | 'ume' | 'thon' | 'sakura' | 'shiso' | 'ramune' | 'wasabi';

/**
 * Chantier 43 (§6.1) : le type d'une série. L'événement sert au 46, seul à
 * porter des légendaires.
 */
export type VignetteSeriesKind = 'permanent' | 'edition' | 'episode' | 'event';

/** Chantier 43 (§6.1, D7) : programmée, elle sort à son heure. */
export type VignetteSeriesStatus = 'draft' | 'scheduled' | 'published' | 'retired';

/**
 * Chantier 43 (§6.2) : une Popy, une photo détourée, une photo pleine (qui
 * remplit la fenêtre, lot 4 bis), une image 16:9, une réplique.
 */
export type VignetteContent = 'popy' | 'cutout' | 'full' | 'wide' | 'quote';

/** Chantier 43 (§6.2) : courante, rare, brillante, légendaire (événements). */
export type VignetteRarity = 'common' | 'rare' | 'shiny' | 'legendary';

/** Chantier 43 (§6.3) : d'où vient un exemplaire ; le don seul au 43. */
export type VignetteCopySource = 'gift' | 'capsule' | 'code' | 'event' | 'trade';

/**
 * Une ligne de `collection_catalogue`, chantier 43 (§6.4) : une vignette et
 * sa série, dans l'ordre de l'album. Vide collection éteinte. `image_url` est
 * l'adresse brute du Supabase du site, à lire par l'optimiseur (D8).
 *
 * Chantier 44 (D3, D20) : la vignette d'une édition pas encore sortie arrive
 * masquée par la base, `vignette_hidden` vrai ; son nom, son contenu, son
 * dos et sa provenance valent alors `null`, seuls restent sa case, sa teinte,
 * sa rareté et la date de son édition.
 *
 * Chantier 45 (D16) : la vignette d'une série d'épisode dont aucun code ne
 * s'est ouvert arrive masquée de même ; `code_*` dit le code d'épisode de la
 * case, sans jamais son mot.
 */
export type CollectionCatalogueRow = {
  series_id: string;
  series_name: string;
  series_intro: string | null;
  series_kind: VignetteSeriesKind;
  series_position: number;
  /** Retirée : montrée seulement à qui en possède un exemplaire. */
  series_retired: boolean;
  series_cover_url: string | null;
  /** La teinte du couvercle d'une boîte complète sans illustration. */
  series_tint: AchievementTint;
  /** Le nombre de cases de la boîte, de 1 à 9. */
  series_size: number;
  vignette_id: string;
  /** La case, de 1 à `series_size`. */
  number: number;
  /** `null` pour une silhouette (chantier 44). */
  name: string | null;
  /** `null` pour une silhouette (chantier 44). */
  content: VignetteContent | null;
  popy: AchievementPopy | null;
  image_url: string | null;
  quote_text: string | null;
  quote_episode: string | null;
  quote_date: string | null;
  tint: AchievementTint;
  rarity: VignetteRarity;
  provenance: string | null;
  back_text: string | null;
  /** Chantier 44 (§6.5) : la série entre dans les capsules. */
  series_in_capsules: boolean;
  /** Chantier 44 (§6.6) : l'édition dont c'est la vignette. */
  edition_id: number | null;
  /** Chantier 44 (D3) : la date de sortie de cette édition, pour la silhouette. */
  edition_released_at: string | null;
  /**
   * Chantier 44 (D20) : une édition pas encore sortie, masquée par la base.
   * Chantier 45 (D16) : aussi une case d'épisode dont aucun code ne s'est ouvert.
   */
  vignette_hidden: boolean;
  /** Chantier 45 (D25) : la saison de l'épisode, les numéros recommençant à chacune. */
  code_episode_season: number | null;
  /** Chantier 45 (§6.5) : le numéro de l'épisode du code de la case. */
  code_episode_number: number | null;
  /** Chantier 45 (§6.5) : l'ouverture du code de la case, la date d'une case à venir. */
  code_opens_at: string | null;
  /** Chantier 45 (§6.5) : sa fin, ou sa coupure si elle vient avant. */
  code_ends_at: string | null;
  /** Chantier 46 (§3.7) : le salon de la série, 18 signes au plus. */
  event_name: string | null;
  event_place: string | null;
  event_stand: string | null;
  /** Ses jours, `AAAA-MM-JJ`, à Paris. */
  event_starts_on: string | null;
  event_ends_on: string | null;
  event_logo_url: string | null;
  /** Chantier 46 : le jour de cette légendaire, et son tirage. */
  event_day: string | null;
  event_total: number | null;
};

/** Chantier 44 (§6.1) : d'où vient une capsule. */
export type CapsuleOrigin = 'week' | 'achievement' | 'edition' | 'gift' | 'streak';

/** Chantier 44 (D6) : le geste qui a donné la capsule de la semaine. */
export type CapsuleWeekTrigger = 'publish' | 'retouch' | 'comment' | 'item';

/**
 * Une capsule fermée du compte connecté, `my_capsules`, chantier 44 (§6.5) :
 * la plus ancienne d'abord, avec sa raison selon sa provenance.
 */
export type MyCapsuleRow = {
  capsule_id: string;
  origin: CapsuleOrigin;
  granted_at: string;
  /** Le lundi de la semaine, heure de Paris, pour `week`. */
  week_start: string | null;
  week_trigger: CapsuleWeekTrigger | null;
  achievement_key: string | null;
  achievement_title: string | null;
  edition_id: number | null;
  edition_title: string | null;
  edition_released_at: string | null;
  /** La vignette que donnera la capsule d'une édition, sans hasard. */
  edition_vignette_id: string | null;
  /** Chantier 59 : la boîte de la série qui l'a donnée ; 0 pour celle du 3e jour. */
  streak_box: number | null;
};

/** La capsule de la semaine en cours, `my_capsule_week`, chantier 44 (k09). */
export type MyCapsuleWeekRow = {
  /** Le lundi, heure de Paris. */
  week_start: string;
  /** `null` : pas encore reçue cette semaine. */
  received_at: string | null;
  opened_at: string | null;
};

/**
 * Ce que rend `open_capsule`, chantier 44 (§6.4) : le même résultat si on la
 * rappelle (D10).
 */
export type OpenCapsuleRow = {
  capsule_id: string;
  vignette_id: string;
  copy_id: string;
  opened_at: string;
  /** Le premier exemplaire vivant de cette vignette : « Nouvelle ». */
  is_new: boolean;
  /** Combien le compte en a, celui-ci compris : « ×4 ». */
  copies: number;
};

/** Chantier 45 (§6.1) : le code d'un épisode, ou la carte à usage unique du 46. */
export type VignetteCodeKind = 'episode' | 'card';

/**
 * Chantier 45 (§6.3) : les refus attendus d'un code. `unknown` couvre aussi
 * un code pas encore ouvert ou coupé, et compte comme un raté, comme
 * `rate_limited` après dix ratés en une heure ; les autres ne comptent pas.
 *
 * Chantier 46 (§3.4) : ceux du stand. `event_owned` vaut aussi pour une
 * carte, qui reste bonne pour quelqu'un d'autre.
 */
export type VignetteCodeError =
  | 'disabled'
  | 'rate_limited'
  | 'unknown'
  | 'already_yours'
  | 'expired'
  | 'card_used'
  | 'event_over'
  | 'stand_stale'
  | 'event_sold_out'
  | 'event_owned'
  | 'needs_account';

/** Chantier 45 : ce qu'une réponse dit d'un code, jamais son mot (D9). */
export type VignetteCodeAbout = {
  /** `event` : le QR du stand (chantier 46), qui n'est pas un code rangé. */
  kind: VignetteCodeKind | 'event';
  /** Sa saison sur le site, `null` pour une carte (D25). */
  episode_season: number | null;
  episode_number: number | null;
  episode_title: string | null;
  /** `null` pour un QR du stand. */
  opens_at: string | null;
  /** `null` pour une carte sans fin. */
  ends_at: string | null;
  /** Chantier 46 : le salon d'un QR ou d'une carte numérotée. */
  event_name: string | null;
  /** Chantier 46 : le numéro de l'exemplaire, et le tirage. */
  serial: number | null;
  total: number | null;
};

/** Chantier 45 : la vignette que donne un code, pour l'aperçu et la révélation. */
export type VignetteCodeVignette = {
  vignette_id: string;
  series_id: string;
  series_name: string;
  series_kind: VignetteSeriesKind;
  series_tint: AchievementTint;
  series_size: number;
  number: number;
  name: string;
  rarity: VignetteRarity;
  tint: AchievementTint;
  provenance: string | null;
};

/** Chantier 45 : un refus attendu, avec ce qui sert à sa suite (q03). */
export type VignetteCodeRefusal =
  | { error: 'disabled' | 'unknown' | 'card_used' }
  | { error: 'rate_limited'; retry_at: string | null }
  | {
      error: 'already_yours';
      code: VignetteCodeAbout;
      vignette: VignetteCodeVignette;
      /** Mis de côté, pas encore remis : le compte n'est pas gardé. */
      waiting: boolean;
    }
  | { error: 'expired'; code: VignetteCodeAbout; vignette: VignetteCodeVignette }
  /** Chantier 46 : le salon est fini, ou son QR a changé. */
  | { error: 'event_over' | 'stand_stale'; code: VignetteCodeAbout; series_id: string | null }
  /** Chantier 46 : plus un numéro pour le QR aujourd'hui. */
  | { error: 'event_sold_out'; code: VignetteCodeAbout; vignette: VignetteCodeVignette }
  | {
      /** Chantier 46 (D32) : ce compte a déjà reçu cette légendaire ; `code.serial`, son numéro s'il l'a toujours. */
      error: 'event_owned';
      code: VignetteCodeAbout;
      vignette: VignetteCodeVignette;
      /** Par une carte mise de côté : le compte n'est pas gardé. */
      waiting: boolean;
    }
  | {
      /** Chantier 46 (E4) : au stand, rien n'est mis de côté pour un compte pas gardé. */
      error: 'needs_account';
      code: VignetteCodeAbout;
      vignette: VignetteCodeVignette;
      has_profile: boolean;
    };

/** Ce que rend `preview_vignette_code`, chantier 45 (§6.2) : sans rien consommer. */
export type VignetteCodePreview =
  | VignetteCodeRefusal
  | {
      error?: undefined;
      code: VignetteCodeAbout;
      vignette: VignetteCodeVignette;
      /** Un membre gardé : le code donnera la vignette tout de suite. */
      kept: boolean;
      has_profile: boolean;
    };

/** Ce que rend `use_vignette_code`, chantier 45 (§6.2, §6.4). */
export type VignetteCodeUse =
  | VignetteCodeRefusal
  | {
      error?: undefined;
      result: 'added';
      code: VignetteCodeAbout;
      vignette: VignetteCodeVignette;
      copy_id: string;
      /** Le premier exemplaire vivant de cette vignette : « Nouvelle ». */
      is_new: boolean;
      /** Combien le compte en a, celui-ci compris : « ×2 » (D23). */
      copies: number;
    }
  | {
      error?: undefined;
      /** Un compte pas encore gardé : la vignette arrivera quand il le sera (D3). */
      result: 'set_aside';
      code: VignetteCodeAbout;
      vignette: VignetteCodeVignette;
      has_profile: boolean;
    };

/** Un code mis de côté que `my_code_claims` vient de remettre, chantier 45 (D15). */
export type MyCodeClaimRow = {
  claim_id: string;
  code_kind: VignetteCodeKind;
  episode_season: number | null;
  episode_number: number | null;
  episode_title: string | null;
  vignette_id: string;
  copy_id: string;
  delivered_at: string;
  is_new: boolean;
  copies: number;
};

/** Le suivi d'un code d'épisode, `admin_code_stats`, chantier 45 (§6.7). */
export type AdminCodeStatsRow = {
  code_id: string;
  word: string;
  vignette_id: string;
  episode_id: string;
  episode_season: number | null;
  episode_number: number | null;
  episode_title: string;
  opens_at: string;
  ends_at: string;
  cut_at: string | null;
  cut_reason: string | null;
  created_at: string;
  created_by: string;
  /** Les comptes qui l'ont reçu, mises de côté remises comprises. */
  used: number;
  /** Les mises de côté pas encore remises. */
  waiting: number;
  first_used_at: string | null;
  last_used_at: string | null;
};

/**
 * Les totaux de la fréquentation, `admin_frequentation`, chantier 56 (§6).
 * Des nombres seulement : ni pseudo ni identifiant. Les jours et les semaines
 * où personne n'est venu n'y sont pas.
 */
export type FrequentationJson = {
  /** Le jour de Paris, et le lundi d'où partent `days` et `weeks`. */
  today: string;
  since: string;
  /** Le jour de la mise en service, et l'heure du dernier relevé. */
  started_on: string;
  swept_at: string | null;
  days: Array<{ day: string; came: number; acted: number }>;
  weeks: Array<{
    /** Son lundi. */
    week: string;
    members: number;
    members_acted: number;
    newcomers: number;
    visits: number;
    visits_idle: number;
  }>;
  /** Les inscrits de chaque mois, le plus récent d'abord. `*_of` : ceux dont le délai est passé. */
  months: Array<{
    month: string;
    arrived: number;
    d1_of: number;
    d1_back: number;
    w1_of: number;
    w1_back: number;
    m2_of: number;
    m2_back: number;
  }>;
  /** Le premier retour de chaque membre, depuis l'ouverture de l'app. */
  firsts: {
    members: number;
    d1: number;
    d2_6: number;
    d7_13: number;
    d14_29: number;
    d30: number;
    none: number;
    /** Parmi `none`, les inscrits depuis moins d'une semaine. */
    none_recent: number;
  };
};

/** Les jours d'affilée d'un membre, `admin_member_streaks`, chantier 56 (D15). */
export type MemberStreakRow = {
  user_id: string;
  counted: boolean;
  last_day: string | null;
  /** La suite en cours, finie aujourd'hui ou hier ; zéro sinon. */
  current_days: number;
  best_days: number;
};

/** Les séries en totaux, `admin_streak_overview`, chantier 59 (§6). */
export type StreakOverview = {
  open: boolean;
  /** Aujourd'hui, heure de Paris. */
  today: string;
  /** Les membres qui ont au moins un jour joué. */
  players: number;
  running: number;
  three: number;
  seven: number;
  thirty: number;
  longest: number;
  best: number;
  /** Arrêtées à trois jours, faute de compte gardé (D1). */
  waiting: number;
  jokers_yesterday: number;
  played_today: number;
  played_yesterday: number;
  /** Les membres qui ont accepté le rappel. */
  reminders_on: number;
  /** Le dernier soir : combien de rappels, et combien ont fait jouer. */
  reminders: { day: string; sent: number; played: number } | null;
  /** Les douze dernières journées protégées ; `reason` nulle : l'interrupteur a bougé. */
  protected: Array<{ first_day: string; last_day: string | null; reason: string | null }>;
};

export type StreakProtectError =
  | 'streak_day_out_of_range'
  | 'streak_reason_needed'
  | 'streak_day_already_protected';

/** Où en est une question de la réserve, chantier 57 (D12). */
export type QuizStatus = 'to_check' | 'doubt' | 'ready' | 'discarded';

/** Pourquoi une question va à l'équipe, chantier 57 (D14). */
export type QuizDoubtReason =
  | 'two_answers'
  | 'not_found'
  | 'sources_disagree'
  | 'may_change'
  | 'sensitive'
  | 'reported';

export type QuizLevel = 1 | 2 | 3;

/**
 * Le contenu d'une question, `p_content` de `admin_quiz_save` : tout, d'un bloc.
 * Une clé absente vaut vide.
 */
export type QuizContentJson = {
  prompt: string;
  emojis?: string | null;
  good?: string | null;
  wrong?: string[];
  note?: string | null;
  level?: QuizLevel | null;
  sources?: string[];
  /** Les clés de `quiz_tags`. */
  tags?: string[];
  /** Les fiches du catalogue. */
  items?: string[];
  doubt_reason?: QuizDoubtReason | null;
  doubt_note?: string | null;
  proposal?: Record<string, unknown> | null;
  origin?: 'apc' | 'pass' | 'team';
  origin_ref?: string | null;
  /** Le compte du back-office qui l'enregistre prête : elle compte comme relue. */
  reviewed_by?: string | null;
};

/** Les totaux de la page « Quiz », `admin_quiz_figures`, chantier 57 (§4.1). */
export type QuizFiguresJson = {
  statuses: Record<QuizStatus, number>;
  /** Les questions prêtes que personne de l'équipe n'a encore relues. */
  to_review: number;
  /** Les questions prêtes de chaque niveau. */
  levels: Record<'1' | '2' | '3', number>;
  /** Les sept rayons dans l'ordre, puis les sept angles. */
  tags: Array<{
    key: string;
    kind: 'shelf' | 'angle';
    label: string;
    tint: AchievementTint | null;
    position: number;
    ready: number;
    waiting: number;
    to_review: number;
  }>;
  /** Les œuvres qui ont une question, et les plus mises dans les bentos. */
  works: Array<{
    id: string;
    title: string;
    subtitle: string | null;
    /** « Série », « Jeu vidéo ». */
    type_label: string;
    status: ItemStatus;
    /** Les membres qui l'ont dans un bento. */
    members: number;
    ready: number;
    waiting: number;
  }>;
};

/** Le quiz d'un jour, vu du back-office, `admin_quiz_days`, chantier 58 (§6). */
export type QuizDayJson = {
  /** « 2026-12-17 », un jour de Paris. */
  day: string;
  /** Qui l'a choisi au back-office ; `null` : composé tout seul. */
  composed_by: string | null;
  revision: number;
  is_today: boolean;
  questions: Array<{
    id: string;
    prompt: string;
    emojis: string | null;
    good: string;
    level: QuizLevel;
    status: QuizStatus;
    /** Le rayon sous lequel le quiz la montre. */
    shelf: string;
    /** La dernière fois qu'elle est sortie avant ce jour-là. */
    last_day: string | null;
  }>;
  started: number;
  finished: number;
  /** Sur huit ; `null` tant que personne n'a fini. */
  average: number | null;
};

/** De quoi remplacer une question d'un jour, `admin_quiz_day_search`, chantier 58. */
export type QuizDayChoicesJson = {
  total: number;
  /** Vingt au plus, celles que la composition prendrait d'abord. */
  questions: Array<{
    id: string;
    prompt: string;
    emojis: string | null;
    good: string;
    level: QuizLevel;
    last_day: string | null;
    next_day: string | null;
    /** Sortie ou prévue à moins de 60 jours de là. */
    recent: boolean;
    /** Même réponse ou même œuvre qu'une autre question de ce jour. */
    twin: boolean;
  }>;
};

/** Un thème tel que le back-office le nomme, chantier 65. */
export type QuizThemeTag = {
  key: string;
  kind: 'shelf' | 'angle';
  label: string;
  tint: AchievementTint | null;
};

/**
 * Où en est une étape : un brouillon ; programmée ; prête, mais son thème est
 * fermé ; en ligne.
 */
export type QuizStepState = 'draft' | 'planned' | 'opening' | 'online';

/** Tous les thèmes et ce qui arrive, `admin_quiz_board`, chantier 65. */
export type QuizBoardJson = {
  themes: Array<
    QuizThemeTag & {
      position: number;
      /** Vide : fermé. Passée : ouvert. À venir : programmé. */
      opens_at: string | null;
      open: boolean;
      online: number;
      planned: number;
      opening: number;
      drafts: number;
      /** Les étapes à huit questions prêtes, datées ou non. */
      complete: number;
      next_at: string | null;
      /** Les étapes datées à qui il manque une question. */
      missing: number;
    }
  >;
  /** Par date. Une étape, ou un thème qui s'ouvre avec `steps` étapes. */
  releases: Array<{
    theme: QuizThemeTag;
    at: string;
    id: string | null;
    level: QuizLevel | null;
    step: number | null;
    name: string | null;
    missing: number | null;
    steps: number | null;
  }>;
};

type QuizStepRow = {
  id: string;
  /** Son numéro, qui suit la date ; vide pour un brouillon. */
  step: number | null;
  name: string | null;
  state: QuizStepState;
  released_at: string | null;
  /** Quand on y joue pour la première fois ; vide si son thème est fermé. */
  at: string | null;
  /** Une question y a été remplacée toute seule depuis la dernière relecture. */
  repaired_at: string | null;
  /** Quelqu'un l'a commencée : elle garde sa place. */
  played: boolean;
  /** Combien l'ont finie, et leur premier score en moyenne, sur huit. */
  players: number;
  average: number | null;
};

/** Un thème et ses étapes, `admin_quiz_theme`, chantier 65. */
export type QuizThemeJson = QuizThemeTag & {
  opens_at: string | null;
  open: boolean;
  levels: Array<{
    level: QuizLevel;
    /** Les questions prêtes qui ne sont dans aucune étape. */
    free: number;
    steps: Array<QuizStepRow & { questions: number; ready: number }>;
  }>;
};

/** Une étape et ses questions, `admin_quiz_step`, chantier 65. */
export type QuizStepJson = QuizStepRow & {
  revision: number;
  level: QuizLevel;
  theme: QuizThemeTag & { opens_at: string | null; open: boolean };
  /** Les sorties des autres étapes du même niveau. */
  others: string[];
  questions: Array<{
    id: string;
    prompt: string;
    emojis: string | null;
    good: string;
    level: QuizLevel;
    status: QuizStatus;
    /** Faux : l'étiquette du thème lui a été retirée depuis. */
    on_theme: boolean;
  }>;
};

/** De quoi remplir une place d'une étape, `admin_quiz_step_search`, chantier 65. */
export type QuizStepChoicesJson = {
  total: number;
  /** Trente au plus : les libres, celles d'une étape à venir, puis celles déjà en ligne. */
  questions: Array<{
    id: string;
    prompt: string;
    emojis: string | null;
    good: string;
    level: QuizLevel;
    /** Le prochain quiz du jour où elle sort. */
    daily: string | null;
    /** Même réponse qu'une autre question de l'étape. */
    twin: boolean;
    /** L'étape où elle est déjà ; `null` : libre. */
    place: null | {
      theme: string;
      level: QuizLevel;
      step: number | null;
      name: string | null;
      state: QuizStepState;
      at: string | null;
      /**
       * Ce que la prendre y change : un échange, une question libre à sa place, un
       * retour en brouillon, ou rien. `null` : on ne peut pas la prendre.
       */
      effect: 'swap' | 'refill' | 'undate' | 'leave' | null;
    };
  }>;
};

/** Ce qu'un changement a bougé dans une autre étape, `admin_quiz_step_questions`. */
export type QuizStepMove = {
  id: string;
  theme: string;
  level: QuizLevel;
  step: number | null;
  name: string | null;
  /** Celle qui a pris la place ; `null` : la place est vide. */
  question: string | null;
  /** L'étape est redevenue un brouillon. */
  undated: boolean;
};

/** Une fiche du catalogue et ses questions, pour la ranger dans une œuvre, chantier 60. */
export type QuizWorkItemJson = {
  id: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  type: string | null;
  image: string | null;
  status: string;
  /** Les prêtes, sans celles que son titre trahit. */
  questions: number;
  /** Combien l'ont dans un bento. */
  members: number;
};

type QuizWorkFigures = {
  /** Quelqu'un a commencé une étape. */
  played: boolean;
  /** Combien en ont fini une, et leur premier score en moyenne, sur huit. */
  players: number;
  average: number | null;
};

/** Toutes les œuvres, `admin_quiz_works`, chantier 60. */
export type QuizWorksJson = {
  open: boolean;
  works: Array<
    QuizWorkFigures & {
      id: string;
      name: string;
      revision: number;
      hidden_at: string | null;
      image: string | null;
      items: number;
      questions: number;
      steps: number;
      members: number;
    }
  >;
  /** Quarante au plus : celles qui ont huit questions d'abord, puis les plus mises. */
  almost: QuizWorkItemJson[];
};

/** Une œuvre, ses fiches et ses étapes, `admin_quiz_work`, chantier 60. */
export type QuizWorkJson = QuizWorkFigures & {
  id: string;
  name: string;
  revision: number;
  hidden_at: string | null;
  /** La fiche qui prête son image. */
  cover: string | null;
  items: QuizWorkItemJson[];
  questions: number;
  /** Celles qui ne sont dans aucune étape : à huit, une étape de plus se fait. */
  free: number;
  steps: Array<
    QuizWorkFigures & {
      id: string;
      step: number;
      repaired_at: string | null;
      questions: Array<{
        id: string;
        prompt: string;
        emojis: string | null;
        good: string;
        level: QuizLevel;
        status: QuizStatus;
      }>;
    }
  >;
};

/** Pourquoi un membre signale une question, chantier 58 (D14). */
export type QuizReportReason = 'wrong_answer' | 'two_answers' | 'unclear' | 'other';

/** Les signalements d'une question qui attendent, sans aucun nom, `admin_quiz_reports`. */
export type QuizReportsJson = {
  question_id: string;
  /** Prête au premier signalement, à trancher au deuxième. */
  status: 'ready' | 'doubt';
  count: number;
  first_at: string;
  reasons: Partial<Record<QuizReportReason, number>>;
  notes: string[];
};

/** Une question dont le niveau ne colle pas aux réponses, `admin_quiz_levels`. */
export type QuizLevelGapJson = {
  id: string;
  revision: number;
  prompt: string;
  good: string;
  level: QuizLevel;
  /** Les premières réponses, et combien étaient justes. */
  asked: number;
  got_right: number;
  suggested: QuizLevel;
};

/** Un exemplaire vivant du compte connecté, `my_collection`, chantier 43. */
export type MyCollectionRow = {
  copy_id: string;
  vignette_id: string;
  source: VignetteCopySource;
  obtained_at: string;
  /** « Nouvelle » tant qu'il vaut `null` (D20). */
  seen_at: string | null;
  /** Le numéro d'une légendaire (46). */
  serial: number | null;
};

/** Ce que possède un compte, par vignette, `account_collection_of`, chantier 43. */
export type AccountCollectionRow = {
  vignette_id: string;
  copies: number;
  first_obtained_at: string;
  /** Chantier 46 : le numéro d'une légendaire ; `null` ailleurs. */
  serial: number | null;
};

/** Chantier 46 (§3.5) : ce que montre l'écran du stand, `stand_screen`. */
export type StandScreenRow = {
  state: 'soon' | 'live' | 'paused' | 'sold_out' | 'over';
  event_name: string;
  logo_url: string | null;
  /** La légendaire du jour ; `null` un jour sans vignette. */
  vignette_name: string | null;
  popy: AchievementPopy | null;
  total: number | null;
  /** Ce qu'il reste au QR aujourd'hui. */
  remaining: number | null;
  /** Le dernier jour du salon, ou après. */
  last_day: boolean;
  /** Le jeton du QR ; `null` hors de `live`. */
  token: string | null;
  /** Les secondes avant le jeton suivant. */
  token_seconds_left: number | null;
};

/** Chantier 46 (§6) : le suivi d'une légendaire d'un salon, `admin_event_stats`. */
export type AdminEventStatsRow = {
  vignette_id: string;
  /** `AAAA-MM-JJ`, à Paris. */
  day: string;
  total: number;
  cards: number;
  qr_given: number;
  lot_id: string | null;
  lot_created_at: string | null;
  lot_created_by: string | null;
  lot_cut_at: string | null;
  cards_used: number;
  /** Mises de côté par un compte pas encore gardé. */
  cards_waiting: number;
  cards_cut: number;
  last_given_at: string | null;
};

/** Chantier 46 (§6) : l'état d'une carte d'un lot, `admin_card_lot`. */
export type AdminCardRow = {
  code_id: string;
  serial: number;
  used_at: string | null;
  delivered_at: string | null;
  user_id: string | null;
  pseudo: string | null;
  cut_at: string | null;
  cut_reason: string | null;
};

/**
 * Un succès du catalogue tel que `achievement_catalogue` le rend, chantier 42
 * (§6.1) : les actifs, plus les inactifs que quelqu'un possède ; sans les
 * textes du push. Vide interrupteur éteint.
 */
export type AchievementCatalogueRow = {
  key: string;
  counter: AchievementCounter;
  threshold: number;
  title: string;
  /** La règle, dans la feuille d'un succès à débloquer. */
  rule: string;
  /** Ce qu'il récompense, dans la feuille d'un obtenu. */
  reward: string;
  tip: string;
  popy: AchievementPopy;
  tint: AchievementTint;
  position: number;
  active: boolean;
};

/**
 * La valeur d'un compteur pour le compte connecté, `my_achievement_progress`,
 * chantier 42 (§6.2). Un compteur sans évènement n'a pas de ligne ;
 * `account_days` en a toujours une.
 */
export type AchievementProgressRow = {
  counter: AchievementCounter;
  value: number;
};

/** Chantier 47 (§3.1) : à distance entre abonnés mutuels, ou en vrai par QR. */
export type TradeMode = 'remote' | 'live';

/** Chantier 47 (§3.1) : `voided`, un échange fait que l'équipe a annulé. */
export type TradeStatus = 'open' | 'done' | 'refused' | 'cancelled' | 'expired' | 'voided';

/** Chantier 47 (x02-2) : un abonné mutuel, `trade_partners`. */
export type TradePartnerRow = {
  user_id: string;
  pseudo: string;
  display_name: string | null;
  avatar: string | null;
  /** Combien de vignettes différentes il possède. */
  vignettes: number;
  /** Combien de ses doubles libres me manquent. */
  offers: number;
  /** Il a déjà la vignette que je propose. */
  has_give: boolean;
};

/**
 * Chantier 47 (§3.2) : un échange vu par le compte connecté, `trade_row`. Ce
 * que je donne et ce que je reçois ont les colonnes de
 * `collection_catalogue`, à relire par `parseTrade`.
 */
export type TradeRow = {
  id: string;
  mode: TradeMode;
  status: TradeStatus;
  /** C'est moi qui ai proposé. */
  mine: boolean;
  /** `null` : pas encore là (en vrai), ou compte supprimé. */
  other: { id: string; pseudo: string; display_name: string | null; avatar: string | null } | null;
  give: CollectionCatalogueRow | null;
  get: CollectionCatalogueRow | null;
  /** Combien j'ai de celle que je donne, et de celle que je reçois. */
  give_copies: number;
  get_copies: number;
  /** L'autre a déjà celle que je donne. */
  other_has: boolean;
  /** En vrai : qui a confirmé. */
  me_ok: boolean;
  other_ok: boolean;
  created_at: string;
  expires_at: string;
  closed_at: string | null;
  /** L'heure de la base, pour compter les deux minutes d'un échange en vrai. */
  now: string;
};

/** Chantier 47 (§3.4) : pourquoi un échange ne se fait pas. */
export type TradeError =
  | 'disabled'
  | 'needs_account'
  | 'suspended'
  | 'impossible'
  | 'not_mutual'
  | 'daily_limit'
  | 'other_limit'
  | 'proposal_limit'
  | 'not_double'
  | 'in_play'
  | 'gone'
  | 'closed'
  | 'unknown'
  /** En vrai seulement : le QR lu, ou ce qu'il montre, ne va plus. */
  | 'own'
  | 'taken'
  | 'stale'
  | 'changed';

export type TradeRefusal = {
  error: TradeError;
  /** `closed`, `changed` : l'échange tel qu'il est maintenant. */
  trade?: TradeRow | null;
  /** `in_play` : la proposition qui tient ce double, et à qui. */
  trade_id?: string | null;
  pseudo?: string | null;
};

/** Chantier 47 (x02-3, x05-2) : un double libre, et combien son compte en a. */
export type TradeSpareRow = {
  vignette: CollectionCatalogueRow;
  copies: number;
  /** En vrai : l'autre l'a déjà. */
  other_has?: boolean;
};

/** Chantier 47 : ce que rendent les gestes d'un échange. */
export type TradeResult = {
  error?: undefined;
  result: 'proposed' | 'done' | 'refused' | 'cancelled' | 'started' | 'chosen' | 'confirmed';
  trade: TradeRow;
  /** `started` seulement : le jeton du QR, une seule fois. */
  token?: string;
};

/**
 * Chantier 47 (x07, D40) : l'histoire de l'exemplaire que montre la fiche
 * d'une vignette, `my_vignette_history`. Un pseudo `null` se lit « un autre
 * compte ».
 */
export type VignetteHistoryRow = {
  copy_id: string;
  serial: number | null;
  origin: {
    source: VignetteCopySource;
    at: string;
    me: boolean;
    pseudo: string | null;
    event_name: string | null;
    /** Le code d'épisode qui l'a donnée, s'il y en a un : sa saison (D25 du 45) et son numéro. */
    episode_season: number | null;
    episode_number: number | null;
  };
  moves: {
    at: string;
    mode: TradeMode;
    from_me: boolean;
    from: string | null;
    to_me: boolean;
    to: string | null;
  }[];
};

/** Les sortes de la zone de notifications, chantier 24 (§2 de la spécification). */
export type NotificationKind =
  | 'like'
  | 'comment'
  | 'follow'
  | 'follow_request'
  | 'followed_bento'
  | 'item_validated'
  | 'item_rejected'
  | 'bento_published'
  | 'comment_hidden'
  | 'why_hidden'
  /** Chantier 27 (D14) : un succès gagné, sa clé dans `detail`. */
  | 'achievement';

/**
 * Les sortes de Notifs de la 2.5, chantier 43 (D14) : celles de la 2.0.0,
 * plus la collection. À part, car la 2.0.0 planterait sur une sorte
 * inconnue : seules `list_notifications_v2` et `notification_badge_v2` les
 * rendent.
 */
export type NotificationKindV2 =
  | NotificationKind
  /** Chantier 62 (R2) : une réponse à un de ses commentaires, son texte dans `detail`. */
  | 'comment_reply'
  /** Chantier 43 (§6.5) : une vignette donnée par l'équipe, son id dans `detail`. */
  | 'vignette_gift'
  /**
   * Chantier 44 (D17) : une capsule reçue, `week|`, `edition|<titre>` ou
   * `gift|` en détail ; celle d'un succès se dit sur la ligne du succès.
   */
  | 'capsule'
  /**
   * Chantier 47 (§3.8) : les échanges, en détail `[échange, ce que je donne,
   * ce que je reçois]` en JSON. `trade_voided` : annulé par l'équipe (T10).
   */
  | 'trade_offer'
  | 'trade_accepted'
  | 'trade_refused'
  | 'trade_expired'
  | 'trade_voided';

/**
 * Une ligne de `list_notifications`, chantier 24 : un sujet et sa moitié,
 * nouvelle ou plus tôt (D6). Les champs du sujet sont ceux de son évènement
 * le plus récent ; `actor_pseudos` nomme les deux auteurs les plus récents,
 * jamais pour un like (D7).
 */
export type NotificationRow = {
  kind: NotificationKind;
  group_key: string;
  is_new: boolean;
  latest_at: string;
  events: number;
  actors: number;
  actor_pseudos: string[];
  actor_avatar: string | null;
  bento_id: string | null;
  bento_slug: string | null;
  bento_primary: boolean | null;
  edition_title: string | null;
  owner_pseudo: string | null;
  item_id: string | null;
  kept_item_id: string | null;
  item_status: 'validated' | 'merged' | 'rejected' | null;
  item_titles: string[];
  detail: string | null;
};

/** Une ligne de `list_notifications_v2`, chantier 43 (D14). */
export type NotificationRowV2 = Omit<NotificationRow, 'kind'> & { kind: NotificationKindV2 };

/**
 * Un commentaire tel que `list_bento_comments` le rend, chantier 22.
 * `hidden_reason` n'est rendu qu'à son auteur (D8).
 */
export type BentoCommentRow = {
  id: string;
  bento_id: string;
  body: string;
  status: 'visible' | 'hidden';
  hidden_reason: string | null;
  created_at: string;
  author_id: string;
  author_pseudo: string;
  author_avatar: string | null;
  is_mine: boolean;
  can_delete: boolean;
};

/**
 * Un commentaire ou une réponse, tels que `list_bento_threads` et
 * `post_comment` les rendent, chantier 62. `thread_id` est le commentaire en
 * tête du fil, `null` pour lui ; `reply_to` le commentaire visé et
 * `reply_to_pseudo` son auteur, `null` tous deux quand il ne se voit plus.
 */
export type BentoThreadRow = BentoCommentRow & {
  thread_id: string | null;
  thread_at: string | null;
  reply_to: string | null;
  reply_to_pseudo: string | null;
};

/**
 * Les cinq sortes de push sociaux, chantier 40 (§5.1), les quatre des échanges
 * (47), et la réponse à un commentaire (62).
 */
export type PushSocialSort =
  | 'follow'
  | 'follow_request'
  | 'like'
  | 'comment'
  | 'comment_reply'
  | 'followed_bento'
  | 'trade_offer'
  | 'trade_accepted'
  | 'trade_refused'
  | 'trade_expired';

/** Pourquoi un geste social n'est pas parti (`push_social_events.skipped`). */
export type PushSocialSkip =
  | 'missing'
  | 'disabled'
  | 'blocked'
  | 'undone'
  | 'hidden'
  | 'unpublished'
  | 'setting'
  | 'expired'
  | 'no_device';

/**
 * Un push social à écrire, tel que `push_social_take` et `push_social_due`
 * le rendent, chantier 40 (D21) : la base a relu le geste et marqué ses
 * lignes envoyées ; il reste à choisir les appareils et à écrire le texte.
 */
export type PushSocialMessage = {
  kind: PushSocialSort;
  /** Les lignes du journal portées par ce push : plusieurs pour des j'aime groupés. */
  event_ids: string[];
  recipient_id: string;
  actor_id: string;
  /** `null` pour un j'aime, qui ne nomme personne (D2). */
  actor_pseudo: string | null;
  bento_id: string | null;
  bento_slug: string | null;
  bento_owner_pseudo: string | null;
  /** Le titre de l'édition, pour un bento d'édition. */
  edition_title: string | null;
  /** Le nombre de cases du bento. */
  cases: number | null;
  comment_id: string | null;
  comment_body: string | null;
  /** Les auteurs distincts d'un push de j'aime, 1 pour un j'aime seul. */
  likes: number | null;
  /** Chantier 47 : l'échange, ce que le destinataire donne et ce qu'il reçoit. */
  trade_id: string | null;
  trade_give: string | null;
  trade_get: string | null;
};

export type Database = {
  public: {
    Tables: {
      /**
       * Les cases. Celles du bento principal ont `edition_id` nul ; les
       * autres décrivent une édition hebdomadaire. Le nom est historique :
       * depuis `20260915100000_item_types_and_cases.sql`, ce qu'est un item
       * vit dans `item_types`, et chaque case porte un type.
       *
       * ⚠️ `key` n'est plus une `CategoryKey` depuis le chantier 13 : les six
       * cases du bento principal en portent une, les cases d'édition portent
       * une clé construite, `ed<édition>_<rang>`. Le type s'élargit donc à
       * `string`, et les clients qui n'attendent que les six la retraduisent
       * par `CATEGORY_BY_ID`, qui saute déjà ce qu'il ne connaît pas.
       */
      bento_categories: {
        Row: {
          id: number;
          key: CategoryKey | (string & {});
          label_fr: string;
          display_order: number;
          api_source: ExternalSource | (string & {});
          is_active: boolean;
          created_at: string;
          /** Type des items qu'accepte la case. Artiste et Créateur : Personne. */
          type_id: number;
          /** L'édition décrite, ou nul pour une case du bento principal. */
          edition_id: number | null;
          /** Ce que lit l'utilisateur. Pour une édition, la question. */
          prompt: string;
          /** Tampon court de la tuile pleine, capitales. */
          stamp: string;
          /** Genre grammatical de `prompt`, pour accorder les phrases. */
          gender: 'm' | 'f';
        };
        Insert: {
          key: string;
          label_fr: string;
          display_order?: number;
          api_source: ExternalSource | (string & {});
          is_active?: boolean;
          type_id: number;
          edition_id?: number | null;
          prompt: string;
          stamp: string;
          gender: 'm' | 'f';
        };
        Update: Partial<Database['public']['Tables']['bento_categories']['Insert']>;
        Relationships: [
          {
            // Ce qui type `editions … bento_categories!inner ( id )` : l'app ne
            // liste que les éditions qui ont des cases (1er décembre 2026).
            foreignKeyName: 'bento_categories_edition_id_fkey';
            columns: ['edition_id'];
            referencedRelation: 'editions';
            referencedColumns: ['id'];
          },
        ];
      };
      /**
       * Les éditions hebdomadaires, modèles de bento.
       *
       * `released_at` porte à la fois la date de sortie et le fait d'être
       * sortie : nul, l'édition est un brouillon que personne ne voit. La
       * lecture publique filtre `released_at <= now()`, donc la visibilité se
       * lit et ne se déclenche pas.
       */
      editions: {
        Row: {
          id: number;
          slug: string;
          title: string;
          released_at: string | null;
          /** Réservé au chantier 19, aucun client ne le lit. */
          show_id: string | null;
          /**
           * Posé par le back-office une fois l'édition annoncée par
           * notification : une édition ne s'annonce qu'une fois. Chantier 17.
           */
          announced_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          slug: string;
          title: string;
          released_at?: string | null;
          show_id?: string | null;
          announced_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['editions']['Insert']>;
        Relationships: [];
      };
      users: {
        Row: {
          id: string;
          pseudo: string;
          display_name: string | null;
          terms_accepted_at: string | null;
          created_at: string;
          updated_at: string;
          /**
           * `member` : compte réel, `id` vaut son `auth.uid()`.
           * `editorial` : profil créé par l'équipe pour un créateur invité,
           * sans compte d'authentification. Ne compte pas comme utilisateur.
           */
          kind: UserKind;
          /**
           * Dernier démarrage de l'app, écrit par le client.
           *
           * **Toujours `null` à la lecture** depuis la migration
           * `20260915000000_close_privilege_gaps.sql` : un trigger détourne
           * les trois colonnes de télémétrie vers `user_telemetry`, que les
           * clients ne lisent pas. Elles restent écrivables parce que la 1.2.0
           * les écrit. Ne pas confondre avec `auth.users.last_sign_in_at`,
           * qui vaut la date de création : la session anonyme persiste.
           */
          last_seen_at: string | null;
          platform: 'ios' | 'android' | null;
          app_version: string | null;
          /**
           * « Afficher mes visites », allumé par défaut. Éteint, seul le
           * propriétaire lit le compteur de ses bentos ; les visites se
           * comptent toujours. Chantier 8, D9.
           */
          show_visits: boolean;
          /**
           * « Apparaître dans la recherche », allumé par défaut. Éteint, le
           * compte sort de « Trouver » et des matchs des autres ; sa page reste
           * ouverte par son lien. Chantier 20, D5.
           */
          searchable: boolean;
          /**
           * Le Popy choisi, une des clés de `POPY_KEYS`, ou `null` pour celui
           * du pseudo, cf. `popyKeyFor`. Écrit par `set_avatar` et
           * `change_pseudo` seulement. Chantier 21, D7.
           */
          avatar: string | null;
          /**
           * La date du dernier changement de pseudo, `null` tant qu'il n'a pas
           * changé depuis la publication. Le suivant attend 30 jours.
           * Chantier 21, D5.
           */
          pseudo_changed_at: string | null;
          /**
           * « Accepter les commentaires », allumé par défaut. Éteint, rien ne
           * s'écrit sur ses bentos, et ce qui existe est masqué, rendu au
           * rallumage. Chantier 22, D14.
           */
          accept_comments: boolean;
          /** « Afficher les j'aime », allumé par défaut. Chantier 22, D14. */
          accept_likes: boolean;
          /**
           * « Valider mes abonnés », éteint par défaut. Allumé, chaque nouvel
           * abonnement est une demande ; éteint, les demandes en attente sont
           * acceptées. Chantier 23, D3 et D11.
           */
          follow_approval: boolean;
          /** Chantier 25 (D3, D8) : « Afficher mes réseaux », allumé par défaut. */
          social_visible: boolean;
          /** Chantier 59 (R11) : « Afficher ma série », allumé par défaut. */
          streak_visible: boolean;
          /**
           * Le tampon d'invité, posé depuis cette date ; `null`, pas de tampon.
           * Posé par la base à la naissance d'un profil invité, gardé à la
           * réclamation, posé ou retiré par le back-office sur tout compte.
           * Écrit par le rôle de service seul. Chantier 35, D15.
           */
          guest_badge_at: string | null;
          /** La date à laquelle un invité a réclamé ce profil. Chantier 35, D16. */
          claimed_at: string | null;
        };
        Insert: {
          /** Pour un membre, doit valoir `auth.uid()`. Généré pour un éditorial. */
          id?: string;
          pseudo: string;
          display_name?: string | null;
          terms_accepted_at?: string | null;
          kind?: UserKind;
          last_seen_at?: string | null;
          platform?: 'ios' | 'android' | null;
          app_version?: string | null;
          /**
           * Accordé en mise à jour seulement (`grant update (show_visits)`) : à
           * l'insertion, un client garde la valeur par défaut.
           */
          show_visits?: boolean;
          /** Même règle (`grant update (searchable)`), chantier 20. */
          searchable?: boolean;
          /** Même règle, chantier 22 (D14). */
          accept_comments?: boolean;
          accept_likes?: boolean;
          /** Même règle, chantier 23 (D3). */
          follow_approval?: boolean;
          social_visible?: boolean;
          /** Même règle, chantier 59 (R11). */
          streak_visible?: boolean;
          /** Chantier 35 : au rôle de service seul, aucun droit des clients. */
          guest_badge_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['users']['Insert']>;
        Relationships: [];
      };
      items: {
        Row: {
          id: string;
          /** Case d'origine, facultative : un livre n'a pas de case dans le bento principal. */
          category_id: number | null;
          /** Ce qu'est l'item, déduit de sa case quand il en a une. */
          type_id: number;
          external_source: ExternalSource;
          external_id: string | null;
          title: string;
          subtitle: string | null;
          year: number | null;
          image_url: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
          status: ItemStatus;
          submitted_by: string | null;
          submitted_at: string | null;
          validated_by: string | null;
          validated_at: string | null;
          rejected_by: string | null;
          rejected_at: string | null;
          rejected_reason: string | null;
          merged_into_id: string | null;
          /** Chantier 24 (D15) : posée à la fusion ; vide pour celles d'avant. */
          merged_at: string | null;
          image_credit: string | null;
          /** Chantier 53 : deux phrases qui présentent l'item, ou `null`. */
          about: string | null;
          /** Dernière passe qui a cherché sans rien trouver de sûr. */
          about_checked_at: string | null;
        };
        Insert: {
          /** Posée, elle impose le type. Sinon, `type_id` est requis. */
          category_id?: number | null;
          type_id?: number;
          external_source: ExternalSource;
          external_id?: string | null;
          title: string;
          subtitle?: string | null;
          year?: number | null;
          image_url?: string | null;
          metadata?: Record<string, unknown>;
          // Tous les champs lifecycle sont remplis par triggers, mais on
          // les expose en Insert pour permettre à l'admin (service-role)
          // de bypasser quand il crée un draft ou valide à la main.
          status?: ItemStatus;
          submitted_by?: string | null;
          submitted_at?: string | null;
          validated_by?: string | null;
          validated_at?: string | null;
          rejected_by?: string | null;
          rejected_at?: string | null;
          rejected_reason?: string | null;
          merged_into_id?: string | null;
          merged_at?: string | null;
          image_credit?: string | null;
          about?: string | null;
          about_checked_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['items']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'items_category_id_fkey';
            columns: ['category_id'];
            referencedRelation: 'bento_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'items_submitted_by_fkey';
            columns: ['submitted_by'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'items_merged_into_id_fkey';
            columns: ['merged_into_id'];
            referencedRelation: 'items';
            referencedColumns: ['id'];
          },
        ];
      };
      item_aliases: {
        Row: {
          id: string;
          item_id: string;
          alias: string;
          created_at: string;
        };
        Insert: {
          item_id: string;
          alias: string;
        };
        Update: Partial<Database['public']['Tables']['item_aliases']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'item_aliases_item_id_fkey';
            columns: ['item_id'];
            referencedRelation: 'items';
            referencedColumns: ['id'];
          },
        ];
      };
      item_image_suggestions: {
        Row: {
          id: string;
          item_id: string;
          source_url: string;
          thumbnail_url: string | null;
          attribution: string | null;
          license_code: string | null;
          wikipedia_page_url: string | null;
          fetched_at: string;
          status: ImageSuggestionStatus;
        };
        Insert: {
          item_id: string;
          source_url: string;
          thumbnail_url?: string | null;
          attribution?: string | null;
          license_code?: string | null;
          wikipedia_page_url?: string | null;
          status?: ImageSuggestionStatus;
        };
        Update: Partial<Database['public']['Tables']['item_image_suggestions']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'item_image_suggestions_item_id_fkey';
            columns: ['item_id'];
            referencedRelation: 'items';
            referencedColumns: ['id'];
          },
        ];
      };
      bentos: {
        Row: {
          id: string;
          user_id: string;
          /**
           * Adresse publique du bento : `/u/<pseudo>/<slug>`. Chantier 16.
           *
           * Absente d'`Insert` et d'`Update` **volontairement** : les droits
           * colonne n'accordent au client que `insert (user_id)` et
           * `update (published_at)`. Un secondaire se crée par
           * `create_bento()`, et le compilateur le rappelle ici plutôt que
           * de laisser découvrir un 403 à l'exécution.
           *
           * Le back-office, lui, écrit avec la clé service-role, qui n'est
           * pas soumise à ces grants : il assume la conversion à un seul
           * endroit, `apps/admin/src/app/(protected)/bentos/actions.ts`.
           */
          slug: string;
          /** Le bento que `/u/<pseudo>` met en avant. Un seul par compte. */
          is_primary: boolean;
          /**
           * L'édition que ce bento compose, ou nul pour un bento libre.
           *
           * Absente d'`Insert` pour la même raison que `slug` : seule
           * `create_edition_bento()` l'écrit côté client. Chantier 13.
           */
          edition_id: number | null;
          is_featured: boolean;
          featured_order: number | null;
          published_at: string | null;
          /**
           * La marque « publié dès la validation » : posée par
           * `mark_publish_on_validation()` sur un bento complet dont un item
           * attend, levée par la base quand elle le publie ou quand plus rien
           * n'attend. Chantier 18.
           *
           * Absente d'`Insert` et d'`Update`, comme la suivante : aucun client
           * ne l'écrit, les droits colonne n'accordant que `published_at`.
           */
          publish_on_validation_at: string | null;
          /**
           * La date à laquelle la base a publié ce bento à la validation de
           * son dernier item, gardée ensuite : elle compte les publications
           * automatiques. Chantier 18.
           */
          auto_published_at: string | null;
          /**
           * La première date de publication, gardée quand le bento est
           * dépublié : nulle, le bento n'a jamais été publié. Posée par un
           * déclencheur, absente d'`Insert` et d'`Update` comme les deux
           * précédentes. Chantier 8, D16.
           */
          first_published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          is_featured?: boolean;
          featured_order?: number | null;
          published_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['bentos']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'bentos_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            // Chantier 13 : ce qui type `select('…, editions ( title )')`,
            // la jointure qui nomme un bento d'édition.
            foreignKeyName: 'bentos_edition_id_fkey';
            columns: ['edition_id'];
            referencedRelation: 'editions';
            referencedColumns: ['id'];
          },
        ];
      };
      bento_items: {
        Row: {
          bento_id: string;
          category_id: number;
          item_id: string;
          added_at: string;
        };
        Insert: {
          bento_id: string;
          category_id: number;
          item_id: string;
        };
        Update: Partial<Database['public']['Tables']['bento_items']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'bento_items_bento_id_fkey';
            columns: ['bento_id'];
            referencedRelation: 'bentos';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bento_items_item_id_fkey';
            columns: ['item_id'];
            referencedRelation: 'items';
            referencedColumns: ['id'];
          },
        ];
      };
      reports: {
        Row: {
          id: string;
          /** Le compte d'authentification, anonyme compris, depuis le chantier 22. */
          reporter_id: string | null;
          target_kind: ReportTargetKind;
          target_pseudo: string;
          target_bento_id: string | null;
          /** Texte libre des versions publiées, jamais rempli. */
          reason: string | null;
          status: 'pending' | 'reviewed' | 'dismissed';
          created_at: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          /** Chantier 22 (D10) : le commentaire visé, nul s'il a été supprimé. */
          target_comment_id: string | null;
          /** Le compte visé, sans clé étrangère : la trace survit au compte. */
          target_user_id: string | null;
          reason_code: ReportReason | null;
          details: string | null;
          /** Chantier 12 (D8) : le pourquoi visé, nul s'il a été effacé. */
          target_why_id: string | null;
          /** Le commentaire ou le pourquoi tel qu'il était au signalement. */
          target_text: string | null;
          /** Posé par le back-office quand un mail a prévenu l'équipe (D11). */
          alerted_at: string | null;
        };
        Insert: {
          reporter_id?: string | null;
          target_kind: 'bento' | 'pseudo';
          target_pseudo: string;
          target_bento_id?: string | null;
          reason?: string | null;
        };
        Update: Partial<Database['public']['Tables']['reports']['Row']>;
        Relationships: [];
      };
      blocked_pseudo_patterns: {
        Row: {
          id: number;
          pattern: string;
          label: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          pattern: string;
          label: string;
          is_active?: boolean;
        };
        Update: Partial<Database['public']['Tables']['blocked_pseudo_patterns']['Insert']>;
        Relationships: [];
      };
      app_config: {
        Row: {
          id: number;
          maintenance_mode: boolean;
          maintenance_title: string;
          maintenance_message: string;
          ios_min_version: string;
          ios_latest_version: string;
          android_min_version: string | null;
          android_latest_version: string | null;
          /**
           * Éteint, l'app cache tout ce qui touche aux commentaires et la base
           * refuse d'en écrire, sans nouvelle version. Chantier 22, D15.
           */
          comments_enabled: boolean;
          /**
           * Éteint, l'app cache les pourquoi, la base refuse d'en écrire et
           * n'en rend plus aucun, web compris. Chantier 12, D10.
           */
          whys_enabled: boolean;
          /**
           * Éteint, l'app cache le bouton, les nombres, les listes et le
           * filtre, et la base refuse tout abonnement ; ceux qui existent
           * restent. Chantier 23, D22.
           */
          follows_enabled: boolean;
          /**
           * Éteint, l'app retire l'onglet « Notifs » et la base ne rend plus
           * rien de la zone. Chantier 24, D13.
           */
          notifications_enabled: boolean;
          /**
           * Éteint, l'app cache les champs, le réglage et les glyphes, et la
           * base ne rend ni n'écrit plus aucun lien. Chantier 25, D9.
           */
          social_links_enabled: boolean;
          /**
           * Éteint, l'app et le web cachent les succès et la base n'en rend
           * plus aucun ; ils continuent de se poser. Chantier 27, D18.
           */
          achievements_enabled: boolean;
          /**
           * Éteint, l'aperçu et la réclamation d'un profil invité sont refusés
           * et l'app retire ses deux entrées ; le tampon reste. Chantier 35, D27.
           */
          guest_claims_enabled: boolean;
          /**
           * Allumée, la 2.5 montre l'onglet Collection à la place de Notifs ;
           * éteinte, la barre de la 2.0.0, et la base ne rend rien de la
           * collection. Éteinte par défaut. Chantier 43, §6.7.
           */
          collection_enabled: boolean;
          /**
           * Les capsules, allumées par défaut ; ne comptent que la collection
           * allumée. Éteintes, aucune n'arrive ni ne s'ouvre, celles reçues
           * attendent. Chantier 44, §6.7.
           */
          capsules_enabled: boolean;
          /**
           * Les codes, allumés par défaut ; ne comptent que la collection
           * allumée. Éteints, aucun code ne marche ni ne se met de côté ;
           * ceux déjà mis de côté arrivent quand même. Chantier 45, §6.6.
           */
          codes_enabled: boolean;
          /** Les échanges de vignettes, éteints par défaut (T4). Chantier 47. */
          trades_enabled: boolean;
          /**
           * Voir qui a aimé son bento. Éteinte par défaut : personne ne lit la
           * liste. Chantier 54, D13.
           */
          likers_enabled: boolean;
          /**
           * Les quiz, éteints par défaut : la barre et La table restent celles
           * d'avant, et la base refuse de jouer. Chantier 58, D19.
           */
          quiz_enabled: boolean;
          /**
           * La série, éteinte par défaut ; ne compte que les quiz allumés. Éteinte,
           * aucune journée ne se perd. Chantier 59, D4.
           */
          streak_enabled: boolean;
          /**
           * Le quiz d'une œuvre et celui d'un bento, éteints par défaut ; ne comptent
           * que les quiz allumés. Chantier 60, D10.
           */
          quiz_works_enabled: boolean;
          updated_at: string;
        };
        Insert: {
          id?: number;
          maintenance_mode?: boolean;
          maintenance_title?: string;
          maintenance_message?: string;
          ios_min_version?: string;
          ios_latest_version?: string;
          android_min_version?: string | null;
          android_latest_version?: string | null;
          comments_enabled?: boolean;
          whys_enabled?: boolean;
          follows_enabled?: boolean;
          notifications_enabled?: boolean;
          social_links_enabled?: boolean;
          achievements_enabled?: boolean;
          guest_claims_enabled?: boolean;
          collection_enabled?: boolean;
          capsules_enabled?: boolean;
          codes_enabled?: boolean;
          trades_enabled?: boolean;
          likers_enabled?: boolean;
          quiz_enabled?: boolean;
          streak_enabled?: boolean;
          quiz_works_enabled?: boolean;
        };
        Update: Partial<Database['public']['Tables']['app_config']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 22 : les quatre tables des likes, des commentaires, du
       * blocage et du filtre. Aucun droit des clients : l'app passe par les
       * fonctions, le back-office par la clé de service.
       */
      bento_likes: {
        Row: { bento_id: string; user_id: string; created_at: string };
        Insert: { bento_id: string; user_id: string; created_at?: string };
        Update: Partial<Database['public']['Tables']['bento_likes']['Insert']>;
        Relationships: [];
      };
      bento_comments: {
        Row: {
          id: string;
          bento_id: string;
          author_id: string;
          body: string;
          status: 'visible' | 'hidden';
          hidden_reason: string | null;
          hidden_at: string | null;
          hidden_by: string | null;
          created_at: string;
          /** Chantier 62 : le fil d'une réponse, sa date, et le commentaire visé. */
          thread_id: string | null;
          thread_at: string | null;
          reply_to: string | null;
        };
        Insert: {
          id?: string;
          bento_id: string;
          author_id: string;
          body: string;
          status?: 'visible' | 'hidden';
          hidden_reason?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          created_at?: string;
          thread_id?: string | null;
          thread_at?: string | null;
          reply_to?: string | null;
        };
        Update: Partial<Database['public']['Tables']['bento_comments']['Insert']>;
        Relationships: [];
      };
      account_blocks: {
        Row: { blocker_id: string; blocked_id: string; created_at: string };
        Insert: { blocker_id: string; blocked_id: string; created_at?: string };
        Update: Partial<Database['public']['Tables']['account_blocks']['Insert']>;
        Relationships: [];
      };
      blocked_terms: {
        Row: {
          id: number;
          term: string;
          kind: 'word' | 'stem';
          label: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: { term: string; kind?: 'word' | 'stem'; label: string; is_active?: boolean };
        Update: Partial<Database['public']['Tables']['blocked_terms']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 12 : le pourquoi d'une case. Les clients en lisent quelques
       * colonnes, des pourquoi visibles seulement, et n'y écrivent que par
       * `set_bento_why` ; le back-office masque par la clé de service.
       */
      bento_whys: {
        Row: {
          id: string;
          bento_id: string;
          category_id: number;
          body: string;
          status: 'visible' | 'hidden';
          hidden_reason: string | null;
          hidden_at: string | null;
          hidden_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          bento_id: string;
          category_id: number;
          body: string;
          status?: 'visible' | 'hidden';
          hidden_reason?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['bento_whys']['Insert']>;
        Relationships: [];
      };
      /** Chantier 12 (D18) : le journal du rythme, sans accès client. */
      bento_why_writes: {
        Row: { user_id: string; written_at: string };
        Insert: { user_id: string; written_at?: string };
        Update: Partial<Database['public']['Tables']['bento_why_writes']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 23 : qui suit qui, accepté ou en attente. Aucun droit des
       * clients : l'app passe par les fonctions, les contrôles par la clé de
       * service.
       */
      account_follows: {
        Row: {
          follower_id: string;
          followed_id: string;
          status: FollowStatus;
          created_at: string;
          accepted_at: string | null;
        };
        Insert: {
          follower_id: string;
          followed_id: string;
          status?: FollowStatus;
          created_at?: string;
          accepted_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['account_follows']['Insert']>;
        Relationships: [];
      };
      /** Chantier 23 (D12) : le journal du rythme, sans accès client. */
      account_follow_writes: {
        Row: { user_id: string; written_at: string };
        Insert: { user_id: string; written_at?: string };
        Update: Partial<Database['public']['Tables']['account_follow_writes']['Insert']>;
        Relationships: [];
      };
      /** Chantier 25 (D7) : les pseudos Instagram et TikTok, sans accès client. */
      account_links: {
        Row: {
          user_id: string;
          instagram: string | null;
          tiktok: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          instagram?: string | null;
          tiktok?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['account_links']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 27 (D3, D8) : les succès gagnés, acquis pour toujours, sans
       * accès client. Seuls les déclencheurs de la base y écrivent.
       */
      account_achievements: {
        /** Chantier 42 : `key` pointe vers `achievements`, sans suppression possible. */
        Row: { user_id: string; key: string; unlocked_at: string };
        Insert: { user_id: string; key: string; unlocked_at: string };
        Update: Partial<Database['public']['Tables']['account_achievements']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 42 (§6.1) : le catalogue des succès, sans accès client. Le
       * back-office l'écrit en service-role ; l'app et le site le lisent par
       * `achievement_catalogue`. La clé ne change jamais ; le compteur et le
       * seuil se figent dès qu'un compte a le succès.
       */
      achievements: {
        Row: {
          key: string;
          counter: AchievementCounter;
          threshold: number;
          /** 24 signes au plus. */
          title: string;
          rule: string;
          reward: string;
          tip: string;
          /** 60 signes au plus. */
          push_title: string;
          /** 140 signes au plus. */
          push_body: string;
          popy: AchievementPopy;
          tint: AchievementTint;
          position: number;
          /** Né inactif ; l'activer l'accorde à ceux qui le méritent déjà. */
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          counter: AchievementCounter;
          threshold: number;
          title: string;
          rule: string;
          reward: string;
          tip: string;
          push_title: string;
          push_body: string;
          popy: AchievementPopy;
          tint: AchievementTint;
          position?: number;
          active?: boolean;
        };
        Update: Partial<Database['public']['Tables']['achievements']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 43 (§6.1) : les séries, une boîte de l'album chacune, sans
       * accès client. Le back-office l'écrit en service-role ; la base refuse
       * de publier une série incomplète.
       */
      vignette_series: {
        Row: {
          id: string;
          /** 40 signes au plus. */
          name: string;
          /** 280 signes au plus. */
          intro: string | null;
          kind: VignetteSeriesKind;
          position: number;
          status: VignetteSeriesStatus;
          /** Requise pour une série programmée ; l'heure de sortie d'une publiée. */
          publish_at: string | null;
          cover_url: string | null;
          /** Le couvercle d'une boîte complète sans illustration. */
          tint: AchievementTint;
          in_capsules: boolean;
          /** Chantier 44 (§6.9) : l'annonce par push, une seule fois. */
          announced_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          intro?: string | null;
          kind?: VignetteSeriesKind;
          position?: number;
          status?: VignetteSeriesStatus;
          publish_at?: string | null;
          cover_url?: string | null;
          tint?: AchievementTint;
          in_capsules?: boolean;
          announced_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['vignette_series']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 43 (§6.2) : les vignettes, une case de leur série chacune,
       * sans accès client. Rareté figée au premier exemplaire ; composition
       * figée hors brouillon.
       */
      vignettes: {
        Row: {
          id: string;
          series_id: string;
          /** La case, de 1 à 9. */
          number: number;
          /** 40 signes au plus, deux lignes dans l'étiquette (D9). */
          name: string;
          content: VignetteContent;
          popy: AchievementPopy | null;
          image_url: string | null;
          /** 120 signes au plus. */
          quote_text: string | null;
          /** 40 signes au plus. */
          quote_episode: string | null;
          quote_date: string | null;
          tint: AchievementTint;
          rarity: VignetteRarity;
          /** 60 signes au plus. */
          provenance: string | null;
          /** 220 signes au plus (D30 de la roadmap). */
          back_text: string | null;
          is_guest: boolean;
          guest_consent_at: string | null;
          /** 200 signes au plus. */
          guest_consent_note: string | null;
          /**
           * Chantier 44 (§6.6) : l'édition dont c'est la vignette, une seule
           * par édition, dans une série d'édition.
           */
          edition_id: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          series_id: string;
          number: number;
          name: string;
          content?: VignetteContent;
          popy?: AchievementPopy | null;
          image_url?: string | null;
          quote_text?: string | null;
          quote_episode?: string | null;
          quote_date?: string | null;
          tint?: AchievementTint;
          rarity?: VignetteRarity;
          provenance?: string | null;
          back_text?: string | null;
          is_guest?: boolean;
          guest_consent_at?: string | null;
          guest_consent_note?: string | null;
          edition_id?: number | null;
        };
        Update: Partial<Database['public']['Tables']['vignettes']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 43 (§6.3) : les exemplaires des comptes gardés, sans accès
       * client. Un retrait garde la ligne (D10).
       */
      vignette_copies: {
        Row: {
          id: string;
          vignette_id: string;
          user_id: string;
          source: VignetteCopySource;
          obtained_at: string;
          seen_at: string | null;
          serial: number | null;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          vignette_id: string;
          user_id: string;
          source: VignetteCopySource;
          obtained_at?: string;
          seen_at?: string | null;
          serial?: number | null;
          revoked_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['vignette_copies']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 44 (§6.1) : les capsules des comptes gardés, une par semaine,
       * une par succès, une par édition, et celles offertes. Sans accès
       * client ; provenance figée, une capsule ouverte le reste.
       */
      capsules: {
        Row: {
          id: string;
          user_id: string;
          origin: CapsuleOrigin;
          week_start: string | null;
          week_trigger: CapsuleWeekTrigger | null;
          achievement_key: string | null;
          edition_id: number | null;
          /** Le motif d'une capsule offerte, 200 signes au plus ; jamais montré au compte. */
          gift_reason: string | null;
          /** Chantier 59 : la boîte de la série ; 0 pour celle du 3e jour. */
          streak_box: number | null;
          granted_at: string;
          opened_at: string | null;
          copy_id: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          origin: CapsuleOrigin;
          week_start?: string | null;
          week_trigger?: CapsuleWeekTrigger | null;
          achievement_key?: string | null;
          edition_id?: number | null;
          gift_reason?: string | null;
          streak_box?: number | null;
          granted_at?: string;
          opened_at?: string | null;
          copy_id?: string | null;
        };
        Update: Partial<Database['public']['Tables']['capsules']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 46 (§3.1) : le salon d'une série d'événement. Sans accès
       * client ; écrit par `admin_save_event`. Ce qui signe les jetons du QR
       * n'est pas décrit ici : le back-office n'a pas à le lire.
       */
      vignette_events: {
        Row: {
          series_id: string;
          agenda_id: string | null;
          name: string;
          place: string;
          stand: string | null;
          starts_on: string;
          ends_on: string;
          logo_url: string | null;
          stand_state: 'off' | 'live' | 'paused' | 'stopped';
          /** Le secret du lien de l'écran du stand. */
          stand_key: string;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      /**
       * Chantier 45 (§6.1) : les codes d'épisode et les cartes du 46. Sans
       * accès client ; une empreinte unique pour toujours (D8), le mot en
       * clair pour le back-office seulement (D9). Créés par les gestes
       * `admin_*`, pas par une écriture directe.
       */
      vignette_codes: {
        Row: {
          id: string;
          kind: VignetteCodeKind;
          /** L'empreinte `guest_code_hash`, en `bytea` (`\x…`). */
          code_hash: string;
          word: string | null;
          vignette_id: string;
          /** L'épisode dans la base du site, recopié (D5). */
          episode_id: string | null;
          /** Sa saison : les numéros recommencent à chacune (D25). */
          episode_season: number | null;
          episode_number: number | null;
          episode_title: string | null;
          opens_at: string;
          ends_at: string | null;
          cut_at: string | null;
          cut_reason: string | null;
          created_at: string;
          created_by: string;
          /** Chantier 46 : le lot d'une carte, et le numéro imprimé dessus. */
          lot_id: string | null;
          serial: number | null;
        };
        Insert: {
          id?: string;
          kind: VignetteCodeKind;
          code_hash: string;
          word?: string | null;
          vignette_id: string;
          episode_id?: string | null;
          episode_season?: number | null;
          episode_number?: number | null;
          episode_title?: string | null;
          opens_at?: string;
          ends_at?: string | null;
          cut_at?: string | null;
          cut_reason?: string | null;
          created_at?: string;
          created_by: string;
        };
        Update: Partial<Database['public']['Tables']['vignette_codes']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 45 (§6.1, §6.4) : les usages, un par compte et par code, un
       * seul par carte ; sans remise, un code mis de côté par un compte pas
       * encore gardé. Sans accès client.
       */
      vignette_code_claims: {
        Row: {
          id: string;
          code_id: string;
          code_kind: VignetteCodeKind;
          /** Le compte d'`auth.users`, avec ou sans profil. */
          user_id: string;
          claimed_at: string;
          copy_id: string | null;
          delivered_at: string | null;
        };
        Insert: {
          id?: string;
          code_id: string;
          code_kind: VignetteCodeKind;
          user_id: string;
          claimed_at?: string;
          copy_id?: string | null;
          delivered_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['vignette_code_claims']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 47 (§3.1) : les échanges de vignettes. Sans accès client :
       * l'app passe par ses fonctions, le back-office lit en service-role et
       * n'écrit que par `admin_void_trade` et `admin_set_trade_ban`.
       */
      vignette_trades: {
        Row: {
          id: string;
          mode: 'remote' | 'live';
          status: 'open' | 'done' | 'refused' | 'cancelled' | 'expired' | 'voided';
          /** `null` : le compte n'existe plus, ou personne n'a encore lu le QR. */
          from_user: string | null;
          to_user: string | null;
          give_vignette: string;
          get_vignette: string | null;
          give_copy: string | null;
          get_copy: string | null;
          token_hash: string | null;
          from_ok_at: string | null;
          to_ok_at: string | null;
          created_at: string;
          expires_at: string;
          closed_at: string | null;
          voided_at: string | null;
          voided_by: string | null;
          void_reason: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      /** Chantier 47 (§3.1) : les comptes dont l'équipe a coupé l'échange. */
      vignette_trade_bans: {
        Row: { user_id: string; reason: string; created_at: string; created_by: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      /** Chantier 24 (D8) : la date de lecture de sa zone, sans accès client. */
      notification_reads: {
        Row: { user_id: string; seen_at: string };
        Insert: { user_id: string; seen_at: string };
        Update: Partial<Database['public']['Tables']['notification_reads']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 35 (D9) : les codes de récupération des profils invités.
       * Seule l'empreinte est rangée. Sans accès client : le back-office lit
       * en service-role, et écrit par les fonctions.
       */
      guest_claim_codes: {
        Row: {
          id: number;
          user_id: string;
          /** Le pseudo au moment du tirage, pour l'historique. */
          pseudo: string;
          code_hash: string;
          created_at: string;
          /** Email de l'administrateur qui l'a tiré. */
          created_by: string;
          expires_at: string;
          revoked_at: string | null;
          used_at: string | null;
          used_by: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      user_deletions: {
        Row: {
          id: string;
          /**
           * Profil supprimé. Sans clé étrangère, et sans pouvoir en avoir :
           * la ligne qu'il désigne n'existe plus au moment de l'insertion.
           */
          deleted_user_id: string;
          kind: UserKind;
          reason: string;
          /** Email de l'administrateur. */
          deleted_by: string;
          deleted_at: string;
        };
        Insert: {
          deleted_user_id: string;
          kind: UserKind;
          reason: string;
          deleted_by: string;
        };
        Update: Partial<Database['public']['Tables']['user_deletions']['Insert']>;
        Relationships: [];
      };
      /**
       * Télémétrie des membres, lue en service-role uniquement : RLS active,
       * aucune policy, aucun privilège client. Remplie par le trigger
       * `users_divert_telemetry` à chaque écriture de télémétrie sur `users`.
       */
      user_telemetry: {
        Row: {
          user_id: string;
          last_seen_at: string | null;
          platform: 'ios' | 'android' | null;
          app_version: string | null;
          /** Chantier 51 : dernière visite depuis un navigateur. Absente avant sa migration. */
          web_seen_at: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          last_seen_at?: string | null;
          platform?: 'ios' | 'android' | null;
          app_version?: string | null;
          web_seen_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['user_telemetry']['Insert']>;
        Relationships: [];
      };
      /**
       * Un jeton Expo par appareil, chantier 17. Le client lit ses appareils et
       * règle ses deux interrupteurs ; il s'enregistre par
       * `register_push_token`, jamais par insertion. `user_id` est le compte,
       * pas le profil : un appareil s'enregistre avant la première publication.
       */
      push_tokens: {
        Row: {
          id: string;
          user_id: string;
          token: string;
          platform: 'ios' | 'android';
          /** Validations, fusions et refus de ses items. Actif par défaut. */
          transactional: boolean;
          /** Sorties d'édition. Éteint tant que la personne n'a pas accepté. */
          editorial: boolean;
          /** Chantier 40 (D3) : abonnés et demandes. Allumé par défaut. */
          social_followers: boolean;
          /** Chantier 40 (D3) : les j'aime, au plus un push par bento et par heure. */
          social_likes: boolean;
          /** Chantier 40 (D3) : les commentaires sur ses bentos. */
          social_comments: boolean;
          /** Chantier 40 (D3) : les publications des comptes suivis. */
          social_following: boolean;
          /** Chantier 42 (D2) : les succès débloqués. Allumé par défaut. */
          achievements: boolean;
          /** Chantier 47 (T9) : les échanges de vignettes. Allumé par défaut. */
          trades: boolean;
          /** Chantier 59 (D12) : le rappel du soir. Éteint tant qu'il n'est pas accepté. */
          streak: boolean;
          created_at: string;
          last_seen_at: string;
          revoked_at: string | null;
        };
        /** Pour le back-office : le client n'a aucun droit d'insertion. */
        Insert: {
          user_id: string;
          token: string;
          platform: 'ios' | 'android';
          transactional?: boolean;
          editorial?: boolean;
          social_followers?: boolean;
          social_likes?: boolean;
          social_comments?: boolean;
          social_following?: boolean;
          achievements?: boolean;
          trades?: boolean;
          streak?: boolean;
          last_seen_at?: string;
          revoked_at?: string | null;
        };
        /** Le client ne peut modifier que ses neuf interrupteurs. */
        Update: Partial<Database['public']['Tables']['push_tokens']['Insert']>;
        Relationships: [];
      };
      /**
       * Un ticket Expo par envoi, lu et écrit par le back-office seulement.
       * Gardé 30 jours après la lecture de son accusé (D18 du chantier 17).
       */
      push_tickets: {
        Row: {
          id: string;
          ticket_id: string;
          token_id: string;
          kind:
            | 'item_moderated'
            | 'edition_released'
            | 'social'
            | 'achievement'
            | 'collection_series'
            | 'streak_reminder';
          /** L'item proposé dont la modération a été notifiée. */
          item_id: string | null;
          /** L'édition annoncée. */
          edition_id: number | null;
          /** Chantier 40 : le geste social notifié, le premier d'un push groupé. */
          social_event_id: string | null;
          created_at: string;
          checked_at: string | null;
          /** `ok`, un code d'erreur d'Expo, ou `expired` sans accusé. */
          receipt_status: string | null;
        };
        Insert: {
          ticket_id: string;
          token_id: string;
          kind:
            | 'item_moderated'
            | 'edition_released'
            | 'social'
            | 'achievement'
            | 'collection_series'
            | 'streak_reminder';
          item_id?: string | null;
          edition_id?: number | null;
          social_event_id?: string | null;
          checked_at?: string | null;
          receipt_status?: string | null;
        };
        Update: Partial<Database['public']['Tables']['push_tickets']['Insert']>;
        Relationships: [];
      };
      /**
       * Une seule ligne : le contrôle de santé des notifications, tenu par les
       * routes d'envoi du back-office et lu par son tableau de bord (D19).
       */
      push_health: {
        Row: {
          id: boolean;
          /** Le dernier battement authentifié reçu de `pg_cron`. */
          last_tick_at: string | null;
          /** Le dernier envoi accepté par Expo, et ce qu'il portait. */
          last_sent_at: string | null;
          last_sent_kind:
            | 'item_moderated'
            | 'edition_released'
            | 'social'
            | 'achievement'
            | 'collection_series'
            | 'streak_reminder'
            | null;
          last_error_at: string | null;
          last_error: string | null;
        };
        Insert: {
          id?: boolean;
          last_tick_at?: string | null;
          last_sent_at?: string | null;
          last_sent_kind?:
            | 'item_moderated'
            | 'edition_released'
            | 'social'
            | 'achievement'
            | 'collection_series'
            | 'streak_reminder'
            | null;
          last_error_at?: string | null;
          last_error?: string | null;
        };
        Update: Partial<Database['public']['Tables']['push_health']['Insert']>;
        Relationships: [];
      };
      /**
       * Chantier 40 (D7) : une ligne par geste social et par destinataire,
       * écrite par les déclencheurs, prise par `push_social_take` et
       * `push_social_due`. Le back-office n'y écrit que `no_device`, ou rend
       * une ligne au battement quand Expo était injoignable. Aucun accès client.
       */
      push_social_events: {
        Row: {
          id: string;
          kind: PushSocialSort;
          recipient_id: string;
          /** Sans clé (D22) : un compte sans profil, ou un profil invité. */
          actor_id: string;
          bento_id: string | null;
          comment_id: string | null;
          /** Chantier 47 : l'échange, pour ses quatre sortes. */
          trade_id: string | null;
          created_at: string;
          sent_at: string | null;
          skipped: PushSocialSkip | null;
        };
        Insert: {
          kind: PushSocialSort;
          recipient_id: string;
          actor_id: string;
          bento_id?: string | null;
          comment_id?: string | null;
          trade_id?: string | null;
          sent_at?: string | null;
          skipped?: PushSocialSkip | null;
        };
        Update: Partial<Database['public']['Tables']['push_social_events']['Insert']>;
        Relationships: [];
      };
      /**
       * Ce qu'est un élément du catalogue, qui décide où l'on cherche.
       * Distinct de la case qui l'accueille : Artiste et Créateur de contenu
       * sont deux cases de type Personne. Lisible quand il est actif, écrit
       * par le seul back-office. Cf. `docs/UX-15-NOUVELLES-CATEGORIES.md`.
       */
      item_types: {
        Row: {
          id: number;
          /** Définitive : `film`, `person`, `video_game`… */
          key: string;
          label_fr: string;
          display_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          key: string;
          label_fr: string;
          display_order?: number;
          is_active?: boolean;
        };
        Update: Partial<Omit<Database['public']['Tables']['item_types']['Insert'], 'key'>>;
        Relationships: [];
      };
      /**
       * La réserve de questions des quiz, chantier 57. Fermée à l'app : la bonne
       * réponse y est en clair. S'écrit par `admin_quiz_save`, jamais ici.
       */
      quiz_questions: {
        Row: {
          id: string;
          prompt: string;
          emojis: string | null;
          good: string | null;
          wrong: string[];
          note: string | null;
          level: QuizLevel | null;
          status: QuizStatus;
          doubt_reason: QuizDoubtReason | null;
          doubt_note: string | null;
          /** La version que propose la vérification ; `null`, elle propose d'écarter. */
          proposal: Record<string, unknown> | null;
          sources: string[];
          checked_at: string | null;
          /** Quand et par quel compte du back-office elle a été relue. */
          reviewed_at: string | null;
          reviewed_by: string | null;
          origin: 'apc' | 'pass' | 'team';
          origin_ref: string | null;
          revision: number;
          created_at: string;
          updated_at: string;
          /** Question, bonne réponse et emojis, sans casse ni accents. */
          search: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: { [_: string]: never };
    Functions: {
      search_items: {
        Args: { q: string; category_key: string; lim?: number };
        Returns: Array<{
          id: string;
          title: string;
          subtitle: string | null;
          year: number | null;
          image_url: string | null;
          image_credit: string | null;
          score: number;
        }>;
      };
      find_similar_items: {
        Args: {
          q: string;
          category_key: string;
          threshold?: number;
          lim?: number;
        };
        Returns: Array<{
          id: string;
          title: string;
          subtitle: string | null;
          year: number | null;
          image_url: string | null;
          score: number;
        }>;
      };
      popular_items: {
        Args: {
          category_key: string;
          lim?: number;
          /**
           * Retire un item du résultat. Sert à ne pas reproposer celui qui
           * occupe déjà la case ouverte.
           */
          exclude_item?: string | null;
        };
        Returns: Array<{
          id: string;
          title: string;
          subtitle: string | null;
          year: number | null;
          image_url: string | null;
          image_credit: string | null;
          /** Nombre de bentos **publiés** qui contiennent cet item. */
          picks: number;
        }>;
      };
      /**
       * Recherche de l'onglet « Trouver » : pseudos et items, en un appel.
       *
       * Ne renvoie **que** des bentos publiés, ce qui est le coeur du
       * chantier 6 : au 13 septembre 2026, 46 des 72 comptes n'en avaient
       * aucun et menaient tous à « Bento introuvable ».
       */
      /**
       * Crée un bento secondaire pour `auth.uid()`, toujours non principal.
       *
       * Seule voie d'écriture du `slug` côté client : les droits colonne ne
       * l'accordent pas. Lève sur un slug mal formé, réservé, déjà pris, ou
       * au-delà du plafond par compte. Cf. chantier 16.
       */
      create_bento: {
        Args: { p_slug: string };
        Returns: string;
      };
      /**
       * Le bento d'une édition sortie, pour le compte connecté. Chantier 13.
       *
       * Refuse une édition non sortie et un doublon. L'adresse est celle de
       * l'édition, suffixée si un bento libre l'occupait déjà.
       */
      create_edition_bento: {
        Args: { p_edition: number };
        Returns: string;
      };
      /**
       * Premier bento d'un compte : profil, bento, cases et publication en
       * **une transaction**. Chantier 9.
       *
       * Une suite d'appels PostgREST laisserait un profil orphelin si les
       * cases échouent, ou des cases orphelines si la publication échoue.
       * Refuse un compte qui a déjà un profil, un bento incomplet, un pseudo
       * pris ou mal formé, et l'absence d'acceptation des règles.
       */
      /**
       * Enregistre ou rafraîchit l'appareil du compte connecté, chantier 17.
       * Reprend un jeton qu'un autre compte détenait, réglages remis à défaut.
       * Refuse sans session (`42501`), et un jeton qui n'est pas un jeton Expo
       * ou une plateforme inconnue (`22023`).
       */
      register_push_token: {
        Args: { p_token: string; p_platform: 'ios' | 'android' };
        Returns: Database['public']['Tables']['push_tokens']['Row'];
      };
      publish_first_bento: {
        Args: {
          p_pseudo: string;
          p_terms_accepted_at: string | null;
          /** `[{ category_id, item_id }, …]`, les six cases du brouillon. */
          p_items: { category_id: number; item_id: string }[];
        };
        /**
         * L'identifiant du bento. Publié si tout est validé, marqué pour la
         * validation si un item attend (chantier 18, D3) : lire
         * `published_at` pour savoir lequel.
         */
        Returns: string;
      };
      mark_publish_on_validation: {
        /**
         * Chantier 18 : marque un bento complet, non publié, dont un item
         * attend, pour que la base le publie à la validation de son dernier
         * item. Rend vrai si le bento est marqué au retour. Idempotente.
         */
        Args: { p_bento: string };
        Returns: boolean;
      };
      /**
       * Chantier 8 : une page de bento ouverte dans l'app. Compte une visite
       * par compte, par jour et par bento publié, jamais pour son
       * propriétaire. Refuse sans session (`42501`).
       */
      record_bento_visit_app: {
        Args: { p_bento: string };
        /** Le compteur que l'appelant a le droit de voir, ou nul (masqué, non publié, inconnu). */
        Returns: number | null;
      };
      /**
       * Chantier 8 : une page de bento ouverte dans un navigateur, pour la
       * seule landing. L'empreinte est l'adresse IP et le navigateur ; le
       * secret est celui du coffre, `bento_visit_secret`. Refuse un secret
       * faux (`42501`), une empreinte vide ou de plus de 1024 caractères
       * (`22023`), et attend sa mise en service tant que le coffre n'a pas le
       * secret (`55000`).
       */
      record_bento_visit_web: {
        Args: { p_bento: string; p_fingerprint: string; p_secret: string };
        Returns: number | null;
      };
      /** Chantier 8 : le compteur de visites, nul si l'appelant n'a pas le droit de le voir. */
      bento_visit_count: {
        Args: { p_bento: string };
        Returns: number | null;
      };
      /**
       * Chantier 20 : les bentos publiés d'autres comptes qui partagent des
       * items avec `p_bento`, du plus ressemblant au moins. Vide si `p_bento`
       * n'est pas publié. `lim` plafonné à 50.
       */
      bento_matches: {
        Args: { p_bento: string; lim?: number };
        Returns: Array<{
          bento_id: string;
          slug: string;
          is_primary: boolean;
          pseudo: string;
          display_name: string | null;
          /** Le titre de l'édition, pour un bento d'édition. */
          edition_title: string | null;
          /** Le nombre d'items communs. */
          shared: number;
          /** La somme des `1 / n` des items communs, `n` les comptes qui l'ont choisi. */
          score: number;
          /** Les items communs, du plus rare au plus commun. */
          items: Array<{ id: string; title: string; category_id: number | null }>;
          /** Le compte du bento, pour le blocage par compte. Chantier 21, D14. */
          user_id: string;
          /** Son Popy choisi, ou `null`. Chantier 21, D14. */
          avatar: string | null;
        }>;
      };
      search_bentos: {
        Args: { q: string; lim?: number };
        Returns: Array<{
          bento_id: string;
          /** Adresse du bento trouvé, chantier 16 : `/u/<pseudo>/<slug>`. */
          slug: string;
          /** Vrai pour le bento que `/u/<pseudo>` met en avant. */
          is_primary: boolean;
          pseudo: string;
          display_name: string | null;
          is_featured: boolean;
          /** `'pseudo'` ou `'item'`. Typé `string` : le SQL ne contraint pas. */
          match_kind: string;
          /** Renseignés uniquement quand `match_kind` vaut `'item'`. */
          item_id: string | null;
          item_title: string | null;
          category_id: number | null;
          score: number;
          /** Le compte du bento, pour le blocage par compte. Chantier 21, D14. */
          user_id: string;
          /** Son Popy choisi, ou `null`. Chantier 21, D14. */
          avatar: string | null;
        }>;
      };
      /**
       * Les écritures du profil, chantier 21, pour son propre compte. Chacune
       * lève avec un code lisible, cf. `src/lib/profile-edit.ts` : `22001`
       * trop long, `22023` invalide, `23505` pris, `23514` non autorisé,
       * `P0001` trop tôt, la date du prochain changement en `hint`.
       */
      set_display_name: {
        Args: { p_display_name: string | null };
        /** Le nom enregistré, débarrassé de ses blancs, ou `null`. */
        Returns: string | null;
      };
      set_avatar: {
        Args: { p_avatar: string | null };
        Returns: string | null;
      };
      change_pseudo: {
        /** `p_keep_avatar` : le Popy affiché, figé s'il n'a jamais été choisi. */
        Args: { p_pseudo: string; p_keep_avatar?: string | null };
        /** Le pseudo enregistré. */
        Returns: string;
      };
      /** Ce que l'écran peut dire d'un pseudo pendant la saisie. Chantier 21. */
      pseudo_status: {
        Args: { p_pseudo: string };
        Returns: 'invalid' | 'reserved' | 'forbidden' | 'taken' | 'current' | 'available';
      };
      /** Le pseudo actuel du compte qui a porté celui-ci, ou `null`. Chantier 21, D6. */
      resolve_pseudo: {
        Args: { p_pseudo: string };
        Returns: string | null;
      };
      /** Le compte derrière chaque pseudo, actuel ou ancien. Chantier 21, D8. */
      resolve_accounts: {
        Args: { p_pseudos: string[] };
        Returns: Array<{ pseudo: string; user_id: string; current_pseudo: string }>;
      };
      /** Ses propres anciens pseudos, pour l'export de ses données. Chantier 21, D16. */
      my_pseudo_history: {
        Args: Record<string, never>;
        Returns: Array<{ pseudo: string; changed_at: string }>;
      };
      /**
       * Supprime le compte appelant : registre et profil s'il en a un, puis la
       * ligne d'`auth.users`, adresse et identités comprises. Chantier 28, D8.
       */
      delete_own_account: {
        Args: Record<string, never>;
        Returns: void;
      };
      /** Chantier 22 (D5) : aimer ou ne plus aimer. */
      set_like: {
        Args: { p_bento: string; p_liked: boolean };
        Returns: Array<{ likes: number; liked: boolean }>;
      };
      /**
       * Chantier 54 (D1, D2, D9) : qui a aimé son bento, par pages de 50 ;
       * `null` pour qui n'en est pas le propriétaire, entre autres refus muets.
       */
      bento_likers: {
        Args: {
          p_bento: string;
          p_before?: string | null;
          p_before_id?: string | null;
          p_limit?: number;
        };
        Returns: BentoLikersJson | null;
      };
      /** Chantier 22 (D3, D6, D7) : un commentaire, nettoyé et filtré. */
      post_comment: {
        /** Chantier 62 : `p_reply_to`, le commentaire auquel on répond. */
        Args: { p_bento: string; p_body: string; p_reply_to?: string | null };
        Returns: BentoThreadRow[];
      };
      /** Chantier 22 (D8) : le sien, ou n'importe lequel de son bento. */
      delete_comment: {
        Args: { p_comment: string };
        Returns: boolean;
      };
      /** Chantier 22 : du plus récent au plus ancien, par pages. */
      list_bento_comments: {
        Args: { p_bento: string; p_before?: string | null; p_limit?: number };
        Returns: BentoCommentRow[];
      };
      /** Chantier 62 : les mêmes, par fils entiers, dans l'ordre d'affichage. */
      list_bento_threads: {
        Args: { p_bento: string; p_before?: string | null; p_limit?: number };
        Returns: BentoThreadRow[];
      };
      /** Chantier 51 (M1) : date la visite web du compte de la session. */
      record_web_visit: {
        Args: Record<string, never>;
        Returns: void;
      };
      /** Chantier 22 (D16) : les nombres de 100 bentos au plus. */
      bento_social: {
        Args: { p_bentos: string[] };
        Returns: Array<{
          bento_id: string;
          /** `null` quand le propriétaire n'affiche pas les j'aime. */
          likes: number | null;
          /** `null` quand il refuse les commentaires, ou l'interrupteur éteint. */
          comments: number | null;
          liked: boolean;
          accepts_likes: boolean;
          accepts_comments: boolean;
        }>;
      };
      /** Chantier 22 (D10) : rend l'identifiant du signalement. */
      submit_report: {
        Args: {
          p_target_kind: ReportTargetKind;
          p_target: string;
          p_reason: ReportReason;
          p_details?: string | null;
        };
        Returns: string;
      };
      /** Chantier 22 (D9). */
      set_block: {
        Args: { p_blocked: string; p_on: boolean };
        Returns: boolean;
      };
      /** Chantier 22 (D9) : verse la liste locale, rend celle de la base. */
      sync_blocks: {
        Args: { p_blocked: string[] };
        Returns: Array<{ blocked_id: string; pseudo: string | null }>;
      };
      /** Chantiers 22 (D21), 12 (D13), 23 (D15), 24 (D17), 25 (D13) et 27 (D17). */
      my_social_export: {
        Args: Record<string, never>;
        Returns: {
          comments: Array<{ bento_id: string; body: string; status: string; created_at: string }>;
          likes: Array<{ bento_id: string; created_at: string }>;
          blocks: Array<{ blocked_id: string; created_at: string }>;
          whys: Array<{
            bento_id: string;
            /** La clé de la case : `film`, ou `ed3_2` pour une édition. */
            case: string;
            body: string;
            status: string;
            hidden_reason: string | null;
            updated_at: string;
          }>;
          /** Ses abonnements et ses abonnés, demandes envoyées et reçues comprises. */
          follows: {
            following: FollowExportRow[];
            followers: FollowExportRow[];
          };
          /** La date de lecture de sa zone, vide si elle n'a jamais été lue. */
          notifications: { seen_at: string | null };
          /** Ses pseudos Instagram et TikTok, et son réglage. */
          social_links: {
            instagram: string | null;
            tiktok: string | null;
            visible: boolean | null;
          };
          /** Ses succès, du plus ancien au plus récent. */
          achievements: AchievementRow[];
        };
      };
      /**
       * Chantier 23 (D3, D4, D5, D12) : suivre ou ne plus suivre. Rend
       * l'état de l'abonnement, `null` quand on ne suit plus.
       */
      set_follow: {
        Args: { p_user: string; p_on: boolean };
        Returns: FollowStatus | null;
      };
      /** Chantier 23 (D3) : vrai quand une demande a été traitée. */
      answer_follow: {
        Args: { p_follower: string; p_accept: boolean };
        Returns: boolean;
      };
      /** Chantier 23 (D8) : vrai quand un abonné, ou sa demande, a été retiré. */
      remove_follower: {
        Args: { p_follower: string };
        Returns: boolean;
      };
      /** Chantier 23 (D2, D9, D13, D16) : aucune ligne quand l'interrupteur est éteint. */
      follow_summary: {
        Args: { p_user: string };
        Returns: FollowSummaryRow[];
      };
      /** Chantier 23 (D8) : 50 lignes par page au plus. */
      follow_list: {
        Args: {
          p_user: string;
          p_kind: FollowListKind;
          p_before?: string | null;
          p_before_id?: string | null;
          p_limit?: number;
        };
        Returns: FollowListRow[];
      };
      /** Chantier 23 (D7) : les comptes que l'on suit, acceptés. */
      my_followed_ids: {
        Args: Record<string, never>;
        Returns: string[];
      };
      /**
       * Chantier 23 (D1, D7) : les bentos publiés des comptes suivis, sous la
       * règle de lecture de `bentos`. Appelée avec la sélection du fil.
       */
      following_bentos: {
        Args: Record<string, never>;
        Returns: Database['public']['Tables']['bentos']['Row'][];
      };
      /** Chantier 24 (D8) : le nombre de lignes nouvelles de sa zone. */
      notification_badge: {
        Args: Record<string, never>;
        Returns: number;
      };
      /** Chantier 24 (D6, D22) : sa zone, regroupée, 30 lignes par page. */
      list_notifications: {
        Args: { p_before?: string | null; p_before_key?: string | null; p_limit?: number };
        Returns: NotificationRow[];
      };
      /** Chantier 43 (D14) : le compteur de la cloche de la 2.5, collection comprise. */
      notification_badge_v2: {
        Args: Record<string, never>;
        Returns: number;
      };
      /** Chantier 43 (D14) : Notifs de la 2.5, collection comprise. */
      list_notifications_v2: {
        Args: { p_before?: string | null; p_before_key?: string | null; p_limit?: number };
        Returns: NotificationRowV2[];
      };
      /** Chantier 24 (D8) : rend la date posée, `null` sans profil. */
      mark_notifications_seen: {
        Args: { p_until: string };
        Returns: string | null;
      };
      /**
       * Chantier 25 (D4, D6) : écrit ses deux liens, normalisés et filtrés.
       * Rend ce qui est enregistré ; rien quand deux vides effacent la ligne.
       */
      set_social_links: {
        Args: { p_instagram: string | null; p_tiktok: string | null };
        Returns: { instagram: string | null; tiktok: string | null }[];
      };
      /** Chantier 25 (D3, D7, D15) : aucune ligne quand ils sont masqués, sauf pour soi. */
      social_links: {
        Args: { p_user: string };
        Returns: SocialLinksRow[];
      };
      /**
       * Chantier 27 (D2, D13) : les succès d'un compte, du plus ancien au
       * plus récent ; aucune ligne quand l'interrupteur est éteint.
       */
      account_achievements_of: {
        Args: { p_user: string };
        Returns: AchievementRow[];
      };
      /**
       * Chantier 42 (§6.1) : le catalogue des succès, dans l'ordre, ouvert à
       * tous ; vide interrupteur éteint.
       */
      achievement_catalogue: {
        Args: Record<string, never>;
        Returns: AchievementCatalogueRow[];
      };
      /**
       * Chantier 42 (§6.2) : la valeur de chaque compteur pour le compte
       * connecté ; vide sans session ou interrupteur éteint.
       */
      my_achievement_progress: {
        Args: Record<string, never>;
        Returns: AchievementProgressRow[];
      };
      /**
       * Chantier 42 (§6.4, D4) : pose un succès actif à chaque membre qui le
       * mérite déjà, daté de ses données, sans push ; rend le nombre de
       * comptes. Service-role seulement ; `22023` si la clé est inconnue ou
       * inactive.
       */
      award_achievement_to_all: {
        Args: { p_key: string };
        Returns: number;
      };
      /**
       * Chantier 43 (§6.4) : les séries sorties et leurs vignettes, plus les
       * séries retirées que possède `p_owner`, le compte connecté par défaut.
       * Ouvert à tous ; vide collection éteinte. Chantier 44 : la vignette
       * d'une édition à venir arrive masquée.
       */
      collection_catalogue: {
        Args: { p_owner?: string | null };
        Returns: CollectionCatalogueRow[];
      };
      /** Chantier 43 (§6.4) : ses exemplaires vivants ; vide collection éteinte. */
      my_collection: {
        Args: Record<string, never>;
        Returns: MyCollectionRow[];
      };
      /**
       * Chantier 43 (§6.4) : ce que possède un membre gardé, par vignette ;
       * public, comme ses succès. Vide pour un autre compte.
       */
      account_collection_of: {
        Args: { p_user: string };
        Returns: AccountCollectionRow[];
      };
      /** Chantier 43 (D20) : éteint « Nouvelle » sur une série ; rend le nombre. */
      mark_vignettes_seen: {
        Args: { p_series: string };
        Returns: number;
      };
      /**
       * Chantier 43 (§6.5) : donne une vignette à un membre gardé ; rend
       * l'exemplaire. Service-role seulement ; `22023` pour un compte non
       * gardé, une série pas sortie, une légendaire.
       */
      admin_give_vignette: {
        Args: { p_user: string; p_vignette: string };
        Returns: string;
      };
      /** Chantier 43 (D10) : retire un exemplaire, sans le supprimer. Service-role seulement. */
      admin_revoke_copy: {
        Args: { p_copy: string };
        Returns: void;
      };
      /**
       * Chantier 43 (§7.1) : réordonne les cases d'une série, quel que soit
       * son statut ; `p_order` nomme chaque vignette une fois. Rend le nombre
       * de cases qui changent de numéro. Service-role seulement.
       */
      admin_reorder_vignettes: {
        Args: { p_series: string; p_order: string[] };
        Returns: number;
      };
      /**
       * Chantier 44 (§6.5) : pose ce qui manque, puis rend ses capsules
       * fermées, la plus ancienne d'abord. Vide capsules fermées.
       */
      my_capsules: {
        Args: Record<string, never>;
        Returns: MyCapsuleRow[];
      };
      /** Chantier 44 (k09) : la capsule de la semaine en cours ; vide capsules fermées. */
      my_capsule_week: {
        Args: Record<string, never>;
        Returns: MyCapsuleWeekRow[];
      };
      /**
       * Chantier 44 (§6.4) : ouvre une de ses capsules ; la base tire (D19).
       * Rappelée, le même résultat (D10). `22023` pour une capsule
       * introuvable, des capsules fermées, aucune vignette en jeu.
       */
      open_capsule: {
        Args: { p_capsule: string };
        Returns: OpenCapsuleRow[];
      };
      /**
       * Chantier 44 (§6.10) : offre une capsule à un membre gardé ; rend son
       * identifiant. Service-role seulement ; `22023` pour un compte non gardé.
       */
      admin_give_capsule: {
        Args: { p_user: string; p_reason: string };
        Returns: string;
      };
      /**
       * Chantier 44 (§6.10) : choisit la vignette d'une édition (`null` pour
       * la retirer) et donne sa capsule à ceux qui l'ont publiée à temps ;
       * rend le nombre de capsules posées. Service-role seulement.
       */
      admin_set_edition_vignette: {
        Args: { p_edition: number; p_vignette: string | null };
        Returns: number;
      };
      /**
       * Chantier 45 (§6.2) : ce que donnerait un code, sans rien consommer
       * (la feuille du lien, q04). Un code inconnu compte comme un raté.
       */
      preview_vignette_code: {
        Args: { p_code: string };
        Returns: VignetteCodePreview;
      };
      /**
       * Chantier 45 (§6.2, §6.4) : utilise un code ; l'exemplaire pour un
       * compte gardé, la mise de côté sinon.
       */
      use_vignette_code: {
        Args: { p_code: string };
        Returns: VignetteCodeUse;
      };
      /**
       * Chantier 46 (E8) : le lien ouvert par l'appareil photo. Un QR du
       * stand sert tout de suite, comme `use_vignette_code` ; le reste
       * s'annonce, comme `preview_vignette_code`.
       */
      open_vignette_link: {
        Args: { p_code: string };
        Returns: VignetteCodeUse | VignetteCodePreview;
      };
      /** Chantier 47 (x02-2) : les abonnés mutuels, ceux qui ont quelque chose pour moi d'abord. */
      trade_partners: {
        Args: { p_give?: string | null };
        Returns: TradePartnerRow[];
      };
      /** Chantier 47 (x02-3) : les doubles d'un abonné mutuel qui me manquent. */
      trade_offers: {
        Args: { p_user: string };
        Returns: TradeRefusal | { error?: undefined; offers: TradeSpareRow[] };
      };
      /** Chantier 47 (§3.5) : un double contre un double, trois jours pour répondre (D37). */
      propose_trade: {
        Args: { p_to: string; p_give: string; p_get: string };
        Returns: TradeRefusal | TradeResult;
      };
      answer_trade: {
        Args: { p_trade: string; p_accept: boolean };
        Returns: TradeRefusal | TradeResult;
      };
      /** Chantier 47 : sa proposition, ou un échange en vrai des deux côtés. */
      cancel_trade: {
        Args: { p_trade: string };
        Returns: TradeRefusal | TradeResult;
      };
      /** Chantier 47 (x04) : ceux qui attendent, puis les 50 derniers finis. */
      my_trades: {
        Args: Record<string, never>;
        Returns: TradeRow[];
      };
      my_trade: {
        Args: { p_trade: string };
        Returns: TradeRow | null;
      };
      /** Chantier 47 (§3.6) : un QR de deux minutes (D39) ; le précédent s'annule. */
      start_live_trade: {
        Args: { p_give: string };
        Returns: TradeRefusal | TradeResult;
      };
      /** Chantier 47 (x05-2) : le QR lu, et mes doubles à donner en retour. */
      read_live_trade: {
        Args: { p_token: string };
        Returns: TradeRefusal | { error?: undefined; trade: TradeRow; choices: TradeSpareRow[] };
      };
      choose_live_trade: {
        Args: { p_token: string; p_give: string };
        Returns: TradeRefusal | TradeResult;
      };
      /** Chantier 47 (x05-3) : `p_get`, la vignette que montre l'écran. La seconde confirmation fait l'échange. */
      confirm_live_trade: {
        Args: { p_trade: string; p_get: string };
        Returns: TradeRefusal | TradeResult;
      };
      /** Chantier 47 (x07) : l'histoire de mon exemplaire ; `null` si je ne l'ai pas. */
      my_vignette_history: {
        Args: { p_vignette: string };
        Returns: VignetteHistoryRow | null;
      };
      /**
       * Chantier 47 : la collection du compte connecté, pour « Exporter mes
       * données ». Ni les motifs de l'équipe, ni les exemplaires retirés.
       */
      my_collection_export: {
        Args: Record<string, never>;
        Returns: {
          vignettes: Array<{
            series: string;
            number: number;
            name: string;
            rarity: VignetteRarity;
            serial: number | null;
            source: VignetteCopySource;
            obtained_at: string;
          }>;
          capsules: Array<{ origin: string; granted_at: string; opened_at: string | null }>;
          codes: Array<{
            kind: VignetteCodeKind;
            word: string | null;
            vignette: string;
            claimed_at: string;
            delivered_at: string | null;
          }>;
          trades: Array<{
            mode: string;
            status: string;
            with: string | null;
            gave: string;
            received: string;
            created_at: string;
            closed_at: string | null;
          }>;
        };
      };
      /** Chantier 47 (§6) : annule un échange fait, chacun retrouve le sien. Service-role seulement. */
      admin_void_trade: {
        Args: { p_trade: string; p_reason: string; p_admin: string };
        Returns: void;
      };
      /** Chantier 47 (§6) : coupe ou rend l'échange à un compte. Service-role seulement. */
      admin_set_trade_ban: {
        Args: { p_user: string; p_on: boolean; p_reason: string; p_admin: string };
        Returns: void;
      };
      /** Chantier 46 (§3.5) : l'écran du stand, par la clé de son lien ; vide sans elle. */
      stand_screen: {
        Args: { p_key: string };
        Returns: StandScreenRow[];
      };
      /** Chantier 46 (§6) : crée ou change le salon d'une série. Service-role seulement. */
      admin_save_event: {
        Args: {
          p_series: string;
          p_agenda: string | null;
          p_name: string;
          p_place: string;
          p_stand: string | null;
          p_starts_on: string;
          p_ends_on: string;
          p_logo_url: string | null;
          /** Tous les jours du salon ; absent, les jours ne changent pas. */
          p_days?: { vignette_id: string; day: string; total: number; cards: number }[];
        };
        Returns: void;
      };
      /** Chantier 46 (§6) : le jour et le tirage d'une légendaire, figés au premier départ (E6). Service-role seulement. */
      admin_set_event_day: {
        Args: { p_vignette: string; p_day: string; p_total: number; p_cards: number };
        Returns: void;
      };
      /** Chantier 46 (§6) : ouvre, met en pause ou arrête l'écran du stand. Service-role seulement. */
      admin_set_stand_state: {
        Args: { p_series: string; p_state: 'off' | 'live' | 'paused' | 'stopped' };
        Returns: void;
      };
      /** Chantier 46 (§6) : révoque le lien de l'écran. Service-role seulement. */
      admin_rotate_stand: {
        Args: { p_series: string };
        Returns: void;
      };
      /** Chantier 46 (§6) : tire le lot de cartes d'une légendaire ; rend son identifiant. Service-role seulement. */
      admin_create_card_lot: {
        Args: { p_vignette: string; p_codes: string[]; p_admin: string };
        Returns: string;
      };
      /** Chantier 46 (§6) : coupe les cartes pas encore utilisées d'un lot ; rend leur nombre. Service-role seulement. */
      admin_cut_card_lot: {
        Args: { p_lot: string; p_reason: string };
        Returns: number;
      };
      /** Chantier 46 (§6) : le suivi d'un salon, une ligne par légendaire. Service-role seulement. */
      admin_event_stats: {
        Args: { p_series: string };
        Returns: AdminEventStatsRow[];
      };
      /** Chantier 46 (§6) : l'état de chaque carte d'un lot. Service-role seulement. */
      admin_card_lot: {
        Args: { p_lot: string };
        Returns: AdminCardRow[];
      };
      /**
       * Chantier 45 (D15) : remet au compte gardé ses codes mis de côté, la
       * collection allumée, même codes éteints ; rend ce qui vient d'arriver.
       */
      my_code_claims: {
        Args: Record<string, never>;
        Returns: MyCodeClaimRow[];
      };
      /**
       * Chantier 45 (§6.7) : crée le code d'un épisode ; rend son
       * identifiant. Fenêtre par défaut : de maintenant au septième jour à
       * 23 h 59, heure de Paris (D21). Service-role seulement ; `22023` pour
       * un mot invalide ou déjà servi, une vignette ou un épisode qui ont
       * déjà leur code, une vignette hors série d'épisode.
       */
      admin_create_episode_code: {
        Args: {
          p_word: string;
          p_vignette: string;
          p_episode_id: string;
          p_episode_number: number | null;
          p_episode_title: string;
          p_admin: string;
          p_opens_at?: string | null;
          p_ends_at?: string | null;
          /** La saison de l'épisode (D25), en dernier et facultative. */
          p_episode_season?: number | null;
        };
        Returns: string;
      };
      /**
       * Chantier 45 (§6.7) : la fenêtre tant que le code n'est pas fini, le
       * mot ou la vignette tant qu'il n'est pas ouvert ; `null` garde la
       * valeur. Service-role seulement.
       */
      admin_update_episode_code: {
        Args: {
          p_code: string;
          p_word?: string | null;
          p_vignette?: string | null;
          p_opens_at?: string | null;
          p_ends_at?: string | null;
        };
        Returns: void;
      };
      /** Chantier 45 (§6.7, D18) : coupe un code, avec son motif. Service-role seulement. */
      admin_cut_code: {
        Args: { p_code: string; p_reason: string };
        Returns: void;
      };
      /** Chantier 45 (§6.7) : le suivi des codes d'épisode. Service-role seulement. */
      admin_code_stats: {
        Args: Record<string, never>;
        Returns: AdminCodeStatsRow[];
      };
      /**
       * Chantier 45 (§6.7) : les essais ratés de la journée et les comptes
       * bloqués, codes d'invité compris (D11). Service-role seulement.
       */
      admin_code_attempts: {
        Args: Record<string, never>;
        Returns: Array<{ failed_last_day: number; blocked_now: number }>;
      };
      /** Chantier 45 (D21) : la fin par défaut d'un code d'épisode. Service-role seulement. */
      episode_code_default_end: {
        Args: { p_opens_at: string };
        Returns: string;
      };
      /**
       * Chantier 45 (D10) : le mot en capitales, sans espace ni tiret ;
       * `null` s'il ne fait pas de 4 à 12 lettres sans accent ou chiffres.
       * Service-role seulement.
       */
      episode_code_word: {
        Args: { p_word: string };
        Returns: string | null;
      };
      /**
       * Chantier 12 (D2, D3, D5, D18) : écrit, remplace ou, vide, efface le
       * pourquoi d'une case de son bento. Rien rendu quand il s'efface.
       */
      set_bento_why: {
        Args: { p_bento: string; p_case: string; p_body: string };
        Returns: BentoWhyRow[];
      };
      /** Chantier 12 (D8) : les pourquoi de son bento, masqués compris. */
      my_bento_whys: {
        Args: { p_bento: string };
        Returns: BentoWhyRow[];
      };
      /**
       * Items présents dans **au moins deux** bentos publiés. Sert de bloc
       * de suggestions avant la frappe : ce sont exactement les recherches
       * qui ramènent plus d'une personne.
       *
       * Pas d'`image_url` dans la signature : le bloc n'affiche pas
       * d'images, et l'exposer inviterait à en afficher sans repasser par
       * la décision (cf. `docs/UX-06-TROUVER.md` §6.2).
       */
      shared_items: {
        Args: { lim?: number };
        Returns: Array<{
          id: string;
          title: string;
          category_id: number;
          /** Nombre de bentos publiés contenant cet item. Toujours >= 2. */
          picks: number;
        }>;
      };
      admin_delete_user: {
        Args: { target_id: string; reason: string; admin_email: string };
        /** Type du profil supprimé, pour savoir s'il faut aussi purger `auth`. */
        Returns: UserKind;
      };
      /** Chantier 56 (§6) : les totaux de la page « Fréquentation ». Service-role seulement. */
      admin_frequentation: {
        Args: { p_from?: string | null };
        Returns: FrequentationJson;
      };
      /** Chantier 56 (D15) : les jours d'affilée des comptes demandés. Service-role seulement. */
      admin_member_streaks: {
        Args: { p_users: string[] };
        Returns: MemberStreakRow[];
      };
      /**
       * Chantier 56 (D10) : compter ou non un membre. Éteindre efface ses
       * jours ; `false` si rien n'a changé. Lève `member_not_found`.
       */
      admin_set_member_counted: {
        Args: { p_user: string; p_counted: boolean };
        Returns: boolean;
      };
      /**
       * Chantier 58 (§5.2) : la page Quiz, le quiz du jour et les thèmes avec
       * son avancée. Répond même sans compte ; `{ open: false }` quiz éteints.
       * Depuis le 65 : le nom des étapes, la prochaine et son jour, ce qui vient
       * de sortir. Lue par `parseQuizHome` de l'app.
       */
      quiz_home: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      /**
       * Chantier 58 (§5.2) : une partie neuve, ou celle qu'on avait commencée.
       * `p_kind` : `daily`, ou `theme` avec le thème, le niveau et l'étape. Jamais une
       * bonne réponse. Rend un refus en clair, `{ error: 'quiz_…' }`. Lue par
       * `parseQuizRun` de l'app.
       */
      quiz_start: {
        Args: {
          p_kind: 'daily' | 'theme';
          p_theme?: string | null;
          p_level?: QuizLevel | null;
          p_step?: number | null;
        };
        Returns: unknown;
      };
      /**
       * Chantier 60 : les œuvres qui ont un quiz, son avancée, et le mélange de son
       * bento. Répond même sans compte ; `{ open: false }` éteint. Lue par
       * `parseQuizWorks` de l'app.
       */
      quiz_works_home: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      /** Chantier 60 : la carte « Le quiz de son bento » ; `null` sans de quoi en faire un. */
      quiz_bento: {
        Args: { p_bento: string };
        Returns: unknown;
      };
      /** Chantier 60 : une étape d'une œuvre, neuve ou à reprendre. Comme `quiz_start`. */
      quiz_work_start: {
        Args: { p_work: string; p_step: number };
        Returns: unknown;
      };
      /** Chantier 60 : huit questions tirées parmi les cases d'un bento. Comme `quiz_start`. */
      quiz_bento_start: {
        Args: { p_bento: string };
        Returns: unknown;
      };
      /**
       * Chantier 58 (D12) : corrige une réponse. La même envoyée deux fois rend le
       * même verdict et ne compte qu'une fois. `{ changed: true, run }` quand la
       * question a changé entre-temps. Lue par `parseQuizVerdict` de l'app.
       */
      quiz_answer: {
        Args: { p_run: string; p_question: string; p_answer: string };
        Returns: unknown;
      };
      /** Chantier 58 : une de ses parties, avec les réponses des questions déjà faites. */
      quiz_review: {
        Args: { p_run: string };
        Returns: unknown;
      };
      /** Chantier 58 (D14) : signale une question à laquelle on a répondu. */
      quiz_report: {
        Args: { p_question: string; p_reason: QuizReportReason; p_note?: string | null };
        Returns: unknown;
      };
      /**
       * Chantier 58 (§7) : les quiz du compte connecté, pour « Exporter mes données » :
       * ses parties, ses premières réponses, ses signalements. Jamais une bonne réponse.
       */
      my_quiz_export: {
        Args: Record<string, never>;
        Returns: {
          runs: Array<{
            kind: 'daily' | 'theme' | 'work' | 'bento';
            day: string | null;
            theme: string | null;
            level: QuizLevel | null;
            step: number | null;
            /** Chantier 60 : le nom de l'œuvre, pour une de ses étapes. */
            work?: string | null;
            started_at: string;
            finished_at: string | null;
            score: number | null;
            total: number;
            answers: Array<{ question: string; answer: string | null; right: boolean }>;
          }>;
          reports: Array<{
            question: string;
            reason: QuizReportReason;
            note: string | null;
            created_at: string;
          }>;
          /** Chantier 59 (§7) : les jours joués, et ce qu'ils donnent ; absent sans série. */
          streak?: {
            streak: number;
            best: number;
            jokers: number;
            boxes: number;
            reminded_on: string | null;
            days: Array<{ day: string; source: 'quiz' | 'edition' }>;
          };
        };
      };
      /**
       * Chantier 59 (§5.3) : la série du compte connecté. Rattrape d'abord un quiz
       * fini aujourd'hui et pas encore compté. `{ open: false }` éteinte,
       * `{ member: false }` sans pseudo. Lue par `parseStreak` de l'app.
       */
      my_streak: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      /** Chantier 59 (§4.4) : un mois de « Ma série ». Lu par `parseStreakMonth` de l'app. */
      my_streak_month: {
        Args: { p_month: string };
        Returns: unknown;
      };
      /**
       * Chantier 59 (D8) : la série et le record d'un profil. Aucune ligne : masqués,
       * trop courts, bloqués, ou série éteinte.
       */
      account_streak: {
        Args: { p_user: string };
        Returns: Array<{ streak: number; best: number }>;
      };
      /**
       * Chantier 59 (R12) : qui prévenir ce soir, entre 19 h et 21 h à Paris, et le
       * noter. Une seconde demande ne rend personne. Service-role seulement.
       */
      streak_reminders_take: {
        Args: { p_limit?: number };
        Returns: Array<{ user_id: string; streak: number }>;
      };
      /** Chantier 59 : les rappels pris et jamais partis, à reprendre plus tard. Service-role. */
      streak_reminders_release: {
        Args: { p_users: string[] };
        Returns: void;
      };
      /** Chantier 59 (§6) : des totaux, jamais une liste. Service-role seulement. */
      admin_streak_overview: {
        Args: Record<string, never>;
        Returns: StreakOverview;
      };
      /**
       * Chantier 59 (D4) : protège un jour passé, trente au plus. Rend un refus en
       * clair, `{ error: 'streak_…' }`. Service-role seulement.
       */
      admin_protect_day: {
        Args: { p_day: string; p_reason: string };
        Returns: { ok: true } | { error: StreakProtectError };
      };
      /**
       * Chantier 57 : créer, corriger, trancher ou écarter une question. Lève
       * `quiz_question_changed` si elle a bougé depuis `p_revision`, et les
       * contraintes `quiz_…` de la table. Service-role seulement.
       */
      admin_quiz_save: {
        Args: {
          p_id: string | null;
          p_revision: number | null;
          p_status: QuizStatus;
          /** `null` : l'état seul change. */
          p_content?: QuizContentJson | null;
        };
        Returns: { id: string; revision: number; status: QuizStatus };
      };
      /**
       * Chantier 57 : noter qui a relu une question prête, sans la changer.
       * Sans `p_reviewer`, elle redevient à relire. Service-role seulement.
       */
      admin_quiz_review: {
        Args: { p_id: string; p_revision: number; p_reviewer?: string | null };
        Returns: { id: string; revision: number; status: QuizStatus };
      };
      /** Chantier 57 : la reprise, rejouable. Rend le nombre de questions ajoutées. */
      admin_quiz_import: {
        Args: { p_questions: QuizContentJson[] };
        Returns: number;
      };
      /** Chantier 57 : les totaux de la page « Quiz ». Service-role seulement. */
      admin_quiz_figures: {
        Args: Record<string, never>;
        Returns: QuizFiguresJson;
      };
      /** Chantier 58 : aujourd'hui et les six jours suivants, composés au besoin. */
      admin_quiz_days: {
        Args: Record<string, never>;
        Returns: QuizDayJson[];
      };
      /**
       * Chantier 58 : choisir les huit questions d'un jour, ou le recomposer
       * (`p_questions` nul). Lève `quiz_day_started`, `quiz_day_changed` ou
       * `quiz_day_needs_eight`.
       */
      admin_quiz_day_save: {
        Args: {
          p_day: string;
          p_revision: number | null;
          p_questions: string[] | null;
          p_by: string;
        };
        Returns: QuizDayJson;
      };
      /** Chantier 58 : de quoi remplacer `p_out` dans le quiz d'un jour. */
      admin_quiz_day_search: {
        Args: {
          p_day: string;
          p_out: string;
          p_tag?: string | null;
          p_level?: QuizLevel | null;
          /** Déjà échappé pour `like`, contre `quiz_questions.search`. */
          p_pattern?: string | null;
        };
        Returns: QuizDayChoicesJson;
      };
      /** Chantier 65 : les quatorze thèmes dans leur ordre, et toutes les sorties. */
      admin_quiz_board: {
        Args: Record<string, never>;
        Returns: QuizBoardJson;
      };
      /** Chantier 65 : `null` si la clé n'existe pas. */
      admin_quiz_theme: {
        Args: { p_key: string };
        Returns: QuizThemeJson | null;
      };
      /**
       * Chantier 65 : ouvrir, programmer ou fermer. Lève `quiz_theme_too_short` sous
       * trois étapes sorties ce jour-là, `quiz_theme_past`.
       */
      admin_quiz_theme_open: {
        Args: { p_key: string; p_when: 'closed' | 'now' | 'date'; p_at: string | null };
        Returns: null;
      };
      /** Chantier 65 : `null` si elle n'existe plus. */
      admin_quiz_step: {
        Args: { p_id: string };
        Returns: QuizStepJson | null;
      };
      /** Chantier 65 : de quoi remplir une place, ou remplacer `p_out`. */
      admin_quiz_step_search: {
        Args: {
          p_id: string;
          p_out?: string | null;
          p_level?: QuizLevel | null;
          /** Déjà échappé pour `like` : énoncé, réponse ou œuvre. */
          p_pattern?: string | null;
        };
        Returns: QuizStepChoicesJson;
      };
      /** Chantier 65 : un brouillon vide. */
      admin_quiz_step_create: {
        Args: { p_theme: string; p_level: QuizLevel; p_by: string };
        Returns: QuizStepJson;
      };
      /**
       * Chantier 65 : les questions, dans leur ordre. Lève `quiz_step_changed`,
       * `quiz_step_needs_eight`, `quiz_step_question_off` ou `quiz_question_online`.
       */
      admin_quiz_step_questions: {
        Args: { p_id: string; p_revision: number; p_questions: string[]; p_by: string };
        Returns: { step: QuizStepJson; moved: QuizStepMove[] };
      };
      /** Chantier 65 : remplir les places vides. */
      admin_quiz_step_fill: {
        Args: { p_id: string; p_revision: number; p_by: string };
        Returns: { step: QuizStepJson; filled: number };
      };
      /** Chantier 65 : quarante signes au plus ; vide, elle n'a plus de nom. */
      admin_quiz_step_name: {
        Args: { p_id: string; p_revision: number; p_name: string; p_by: string };
        Returns: QuizStepJson;
      };
      /**
       * Chantier 65 : la sortie. Lève `quiz_step_needs_eight`, `quiz_step_past` ou
       * `quiz_step_played`.
       */
      admin_quiz_step_release: {
        Args: {
          p_id: string;
          p_revision: number;
          p_when: 'draft' | 'now' | 'date';
          p_at: string | null;
          p_by: string;
        };
        Returns: QuizStepJson;
      };
      /** Chantier 65 : lève `quiz_step_played`. */
      admin_quiz_step_delete: {
        Args: { p_id: string; p_revision: number; p_by: string };
        Returns: null;
      };
      /** Chantier 65 : décaler tout ce qui n'est pas sorti. Rend combien de sorties. */
      admin_quiz_releases_shift: {
        Args: { p_weeks: number; p_by: string };
        Returns: number;
      };
      /** Chantier 60 : les œuvres, et les fiches qui ont presque de quoi en faire une. */
      admin_quiz_works: {
        Args: Record<string, never>;
        Returns: QuizWorksJson;
      };
      /** Chantier 60 : `null` si elle n'existe pas. */
      admin_quiz_work: {
        Args: { p_id: string };
        Returns: QuizWorkJson | null;
      };
      /**
       * Chantier 60 : une œuvre neuve (`p_id` nul), ou la changer. Lève
       * `quiz_work_changed`, `quiz_work_empty`, `quiz_work_item_unknown`,
       * `quiz_work_item_taken` (l'autre œuvre dans `detail`), et les contraintes
       * `quiz_work_name` et `quiz_works_name`.
       */
      admin_quiz_work_save: {
        Args: {
          p_id: string | null;
          p_revision: number | null;
          p_name: string;
          p_items: string[];
          p_cover: string | null;
          p_by: string;
        };
        Returns: QuizWorkJson;
      };
      /** Chantier 60 : masquer ou remontrer. Lève `quiz_work_changed`. */
      admin_quiz_work_hide: {
        Args: { p_id: string; p_revision: number; p_hidden: boolean; p_by: string };
        Returns: QuizWorkJson;
      };
      /** Chantier 58 : toutes les clés, dans le nouvel ordre. */
      admin_quiz_themes_sort: {
        Args: { p_keys: string[] };
        Returns: null;
      };
      /** Chantier 58 : les questions signalées qui attendent une décision. */
      admin_quiz_reports: {
        Args: Record<string, never>;
        Returns: QuizReportsJson[];
      };
      /** Chantier 58 : « Annuler », les derniers signalements réglés attendent de nouveau. */
      admin_quiz_reports_reopen: {
        Args: { p_question: string };
        Returns: number;
      };
      /** Chantier 58 : les questions dont le niveau ne colle pas, après trente réponses. */
      admin_quiz_levels: {
        Args: Record<string, never>;
        Returns: QuizLevelGapJson[];
      };
      /** Chantier 58 : le niveau seul. Lève `quiz_question_changed`. */
      admin_quiz_set_level: {
        Args: { p_id: string; p_revision: number; p_level: QuizLevel };
        Returns: { id: string; revision: number; status: QuizStatus };
      };
      purge_user_deletions: {
        Args: Record<string, never>;
        /** Nombre de lignes retirées du registre. */
        Returns: number;
      };
      /**
       * Chantier 35 (D9) : tire un code pour un profil invité, révoque le
       * précédent, et le rend en clair une seule fois (`XXXX-XXXX`). Rôle de
       * service seul. Lève `guest_profile_not_found` ou
       * `guest_profile_not_editorial`.
       */
      admin_issue_guest_code: {
        Args: { p_user: string; p_admin: string };
        Returns: string;
      };
      /** Chantier 35 : révoque le code vivant d'un profil. Rend le nombre révoqué. */
      admin_revoke_guest_code: {
        Args: { p_user: string };
        Returns: number;
      };
      /** Chantier 35 (D12) : l'aperçu du profil qu'un code ouvre. */
      preview_guest_claim: {
        Args: { p_code: string };
        Returns: GuestClaimPreview;
      };
      /** Chantier 35 : réclame le profil invité, fusion comprise. */
      claim_guest_profile: {
        Args: { p_code: string; p_terms_accepted_at?: string | null };
        Returns: GuestClaimResult;
      };
      admin_merge_items: {
        Args: {
          canonical_id: string;
          loser_ids: string[];
        };
        Returns: void;
      };
      /**
       * Chantier 40 (D21), rôle de service seul : relit les gestes que le
       * déclencheur vient d'annoncer, applique les règles d'envoi et celle de
       * l'heure des j'aime, marque ce qui part et le rend.
       */
      push_social_take: {
        Args: { p_ids: string[] };
        Returns: PushSocialMessage[];
      };
      /**
       * Chantier 40 (D2, D8, D17), rôle de service seul, au battement : range
       * ce qui a plus de 24 heures, groupe les j'aime de l'heure, reprend les
       * gestes que le déclencheur n'a pas passés.
       */
      push_social_due: {
        Args: Record<string, never>;
        Returns: PushSocialMessage[];
      };
      /** Chantier 40 : `null` si le geste peut partir, sinon la raison. */
      push_social_verdict: {
        Args: { p_event: string };
        Returns: PushSocialSkip | null;
      };
    };
    Enums: { [_: string]: never };
    CompositeTypes: { [_: string]: never };
  };
};
