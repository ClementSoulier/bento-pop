// Types générés à terme par `supabase gen types typescript --linked`.
// V1 — typés à la main pour les tables landing + BO en attendant la
// liaison du projet Supabase distant.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type VoteOptionRow = { id: string; label: string };

type LandingVoteWeekFields = {
  id: string;
  week_tag: string;
  question: string;
  options: VoteOptionRow[];
  starts_at: string;
  ends_at: string;
  is_current: boolean;
  created_at: string;
};

type LandingVoteResponseFields = {
  id: string;
  week_id: string;
  option_id: string;
  /** Le cookie `bp_anon_id` du site ; vide pour un vote de l'app (chantier 38). */
  anon_id: string | null;
  /** Le compte de l'app Mon Bento Pop ; vide pour un vote du site (chantier 38). */
  app_user_id: string | null;
  voted_at: string;
  /** Le dernier vote d'un compte de l'app ; vide pour un vote du site. */
  updated_at: string | null;
};

/** Un inscrit, ou une demande en attente de confirmation (docs/NEWSLETTER.md, D9). */
type LandingNewsletterSubscriberFields = {
  id: string;
  email: string;
  source: string;
  /** Date de la demande d'inscription. */
  consent_at: string;
  /** Vide tant que le lien du mail n'a pas été confirmé. */
  confirmed_at: string | null;
  /** SHA-256 hexadécimal du jeton du lien, effacé à la confirmation. */
  confirm_token_hash: string | null;
  /** Dernier mail de confirmation envoyé. */
  confirm_sent_at: string | null;
};

/** Un numéro de la newsletter (docs/NEWSLETTER-ENVOI.md). */
type NewsletterIssueFields = {
  id: string;
  subject: string;
  preheader: string;
  html: string;
  text: string;
  status: 'draft' | 'sending' | 'scheduled' | 'sent';
  scheduled_at: string | null;
  sent_at: string | null;
  recipients: number | null;
  delivered: number;
  bounces: number;
  complaints: number;
  resend_broadcast_id: string | null;
  last_error: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type NewsletterWebhookEventFields = {
  id: string;
  type: string;
  received_at: string;
};

type AdminUserFields = {
  user_id: string;
  role: 'admin' | 'editor';
  created_at: string;
};

/** Une action sensible du back-office (`admin_audit_log`) : écrite par le serveur, jamais modifiée. */
type AdminAuditLogFields = {
  id: number;
  created_at: string;
  actor_id: string | null;
  actor_email: string;
  action: string;
  target: string | null;
  details: Json;
};

type LandingEventFields = {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  place: string;
  stand: string;
  status: 'live' | 'soon' | 'done';
  status_label: string;
  replay_url: string | null;
  display_order: number;
  /** Le panier de la boutique propose le retrait sur cet événement (docs/BOUTIQUE.md, D9). */
  shop_pickup: boolean;
  created_at: string;
  updated_at: string;
};

type LandingTeamFields = {
  id: string;
  name: string;
  nick: string;
  bio: string;
  popy_path: string | null;
  photo_kind: 'gradient' | 'image';
  photo_from: string | null;
  photo_to: string | null;
  photo_url: string | null;
  initials: string;
  rotation: number;
  display_order: number;
  instagram_url: string | null;
  youtube_url: string | null;
  twitch_url: string | null;
  x_url: string | null;
  website_url: string | null;
  created_at: string;
  updated_at: string;
};

export type LinkKind =
  | 'youtube'
  | 'spotify'
  | 'instagram'
  | 'tiktok'
  | 'x'
  | 'discord'
  | 'mail'
  | 'deezer'
  | 'apple';

export type LinkSurface = 'social' | 'podcast' | 'contact';

type LandingLinkFields = {
  id: string;
  kind: LinkKind;
  name: string;
  url: string;
  enabled: boolean;
  surfaces: LinkSurface[];
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type CtaSlot = 'primary' | 'secondary';

type LandingCtaFields = {
  slot: CtaSlot;
  label: string;
  url: string;
  icon_key: string | null;
  updated_at: string;
};

type LandingHeroVideoFields = {
  id: 'singleton';
  youtube_id: string;
  title: string;
  episode_label: string;
  live: boolean;
  updated_at: string;
};

type LandingSettingsFields = {
  id: 'singleton';
  season_number: number;
  updated_at: string;
};

type LandingHeroTiktokFields = {
  id: 'singleton';
  tiktok_url: string | null;
  enabled: boolean;
  updated_at: string;
};

export type EpisodeStatus = 'draft' | 'published';

type EpisodeType = 'full' | 'trailer' | 'bonus';

export type EpisodeGuest = {
  name: string;
  role?: string;
  photo_url?: string;
};

export type EpisodeMentionType = 'game' | 'movie' | 'series' | 'book' | 'other';

export type EpisodeMention = {
  type: EpisodeMentionType;
  title: string;
  url?: string;
  cover_url?: string;
};

export type EpisodeChapter = {
  label: string;
  start_seconds: number;
};

type EpisodeCommonFields = {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  published_at: string | null;
  season: number;
  episode_number: number | null;
  status: EpisodeStatus;
  display_order: number;
  seo_title: string | null;
  seo_description: string | null;
  guests: EpisodeGuest[];
  mentions: EpisodeMention[];
  chapters: EpisodeChapter[];
  /** Adresse publique du fichier audio servi dans le flux RSS. */
  audio_url: string;
  /** Taille exacte en octets : la balise `<enclosure>` l'exige. */
  audio_bytes: number;
  audio_mime: string;
  /** Sortie audio (mardi), distincte de `published_at` qui est la sortie YouTube. */
  audio_published_at: string | null;
  /** Identifiant de l'épisode dans le flux. Immuable une fois publié. */
  feed_guid: string | null;
  /** Numérotation propre au flux, continue toutes rubriques confondues. */
  feed_season: number | null;
  feed_number: number | null;
  explicit: boolean;
  episode_type: EpisodeType;
  /** Titre sur les plateformes audio. Vide : le flux prend `title`. */
  audio_title: string;
  /** Description sur les plateformes audio, HTML simple ou texte. Vide : `description`. */
  audio_description: string;
  /** Image carrée de l'épisode dans les applis. Vide : la pochette du podcast. */
  audio_image_url: string;
  created_at: string;
  updated_at: string;
};

type LandingShowEpisodeFields = EpisodeCommonFields & {
  youtube_id: string;
};

type LandingPodcastEpisodeFields = EpisodeCommonFields & {
  /** Identifiant de l'épisode sur `audio_platform`. */
  spotify_episode_id: string;
  audio_platform: 'spotify' | 'deezer' | 'apple';
  /** Requis uniquement pour Apple Podcasts. */
  audio_show_id: string;
};

type LandingPodcastSettingsFields = {
  /** Toujours `true` : la table ne contient qu'une ligne. */
  id: boolean;
  title: string;
  description: string;
  author: string;
  owner_name: string;
  /** Visible dans le flux : elle prouve la propriété du podcast. */
  owner_email: string;
  language: string;
  category: string;
  subcategory: string;
  image_url: string;
  /** Identifiant du podcast, repris de RSS.com lors de la migration. */
  podcast_guid: string;
  copyright: string;
  explicit: boolean;
  podcast_type: 'episodic' | 'serial';
  link: string;
  locked: boolean;
  created_at: string;
  updated_at: string;
};

type LandingShowEpisodeHostFields = {
  episode_id: string;
  team_member_id: string;
  display_order: number;
  created_at: string;
};

type LandingPodcastEpisodeHostFields = {
  episode_id: string;
  team_member_id: string;
  display_order: number;
  created_at: string;
};

type LandingBlogCategoryFields = {
  id: string;
  slug: string;
  name: string;
  description: string;
  display_order: number;
  created_at: string;
  updated_at: string;
};

type LandingBlogPostFields = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  /** Document Tiptap (JSON ProseMirror), cf. docs/BLOG.md. */
  content: Json;
  cover_url: string | null;
  cover_alt: string;
  category_id: string | null;
  status: 'draft' | 'published';
  published_at: string | null;
  seo_title: string | null;
  seo_description: string | null;
  reading_minutes: number;
  word_count: number;
  created_at: string;
  updated_at: string;
};

type LandingBlogPostAuthorFields = {
  post_id: string;
  team_member_id: string;
  display_order: number;
  created_at: string;
};

type LandingBlogPostEpisodeFields = {
  id: string;
  post_id: string;
  show_episode_id: string | null;
  podcast_episode_id: string | null;
  display_order: number;
  created_at: string;
};

// ── Boutique (docs/BOUTIQUE.md) ──────────────────────────────────────

type ShopSettingsFields = {
  id: 'singleton';
  /** Fermée : les pages restent visibles, le paiement est refusé (D18). */
  is_open: boolean;
  /** Forfait d'envoi en France métropolitaine, TTC. */
  shipping_fee_cents: number;
  /** Envoi offert à partir de ce montant d'articles, TTC. `null` : jamais. */
  free_shipping_from_cents: number | null;
  shipping_delay_label: string;
  /** Le retrait se propose jusqu'à N jours avant l'événement. */
  pickup_cutoff_days: number;
  updated_at: string;
};

export type ShopProductStatus = 'draft' | 'published' | 'archived';

type ShopProductFields = {
  id: string;
  slug: string;
  name: string;
  /** Document Tiptap, mêmes règles que le blog en plus restreint (D6). */
  description: Json;
  /** Prix TTC, le même pour toutes les variantes. */
  price_cents: number;
  status: ShopProductStatus;
  display_order: number;
  seo_description: string | null;
  created_at: string;
  updated_at: string;
};

type ShopProductImageFields = {
  id: string;
  product_id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  display_order: number;
  created_at: string;
};

type ShopVariantFields = {
  id: string;
  product_id: string;
  /** « M », « Taille unique »… */
  label: string;
  stock: number;
  /** Masquée : une variante déjà commandée ne s'efface pas. */
  archived: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
};

/**
 * pending : stock réservé, paiement en cours ; expired : stock rendu ;
 * paid : à préparer ; shipped : envoyée ; ready : prête au retrait ;
 * handed : remise sur l'événement ; refunded : remboursée en entier.
 */
export type ShopOrderStatus =
  | 'pending'
  | 'expired'
  | 'paid'
  | 'shipped'
  | 'ready'
  | 'handed'
  | 'refunded';

export type ShopDelivery = 'shipping' | 'pickup';

/** Copie de l'événement de retrait au moment de la commande. */
export type ShopPickupSnapshot = {
  title: string;
  /** YYYY-MM-DD */
  date: string;
  place: string;
  stand: string;
};

type ShopOrderFields = {
  id: string;
  /** BP-0001 */
  number: string;
  status: ShopOrderStatus;
  delivery: ShopDelivery;
  pickup_event_id: string | null;
  pickup_snapshot: ShopPickupSnapshot | null;
  email: string | null;
  name: string | null;
  phone: string | null;
  /** Adresse donnée à Stripe, envoi seulement. */
  shipping_address: Json | null;
  /** Nom et adresse de facturation donnés à Stripe au paiement (D28). */
  billing_address: Json | null;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  /** TVA à 20 % comprise dans le total. */
  vat_cents: number;
  refunded_cents: number;
  stripe_session_id: string | null;
  stripe_payment_intent_id: string | null;
  terms_accepted_at: string | null;
  tracking_number: string | null;
  paid_at: string | null;
  shipped_at: string | null;
  ready_at: string | null;
  handed_at: string | null;
  /** Le mail de l'étape en cours : parti, ou l'erreur de Resend (D12). */
  mail_sent_at: string | null;
  mail_error: string | null;
  /** La facture (D25), posée au paiement : F-BENTO-2026-0001. */
  invoice_number: string | null;
  /** Le jeton de sa page publique, `/boutique/facture/<jeton>`. */
  invoice_token: string | null;
  invoiced_at: string | null;
  invoice_mail_sent_at: string | null;
  invoice_mail_error: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

type ShopOrderItemFields = {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_label: string;
  unit_price_cents: number;
  quantity: number;
  created_at: string;
};

/** Toute la commande, ou les articles décrits par l'acheteur. */
export type ShopWithdrawalScope = 'all' | 'partial';

/** Une rétractation envoyée depuis « Renoncer au contrat ici » (D21). */
export type ShopWithdrawalFields = {
  id: string;
  /** La commande trouvée par son numéro et son adresse, sinon `null`. */
  order_id: string | null;
  /** Le numéro saisi, remis en forme (« BP-0042 »). */
  order_number: string;
  name: string;
  email: string;
  scope: ShopWithdrawalScope;
  items: string | null;
  submitted_at: string;
  ack_sent_at: string | null;
  ack_error: string | null;
  handled_at: string | null;
};

export type ShopRecordWithdrawalResult = {
  id: string;
  order_number: string;
  order_id: string | null;
  matched: boolean;
  submitted_at: string;
};

/** Un avoir, posé à chaque remboursement reçu de Stripe (D25). */
export type ShopCreditNoteFields = {
  id: string;
  order_id: string;
  /** A-BENTO-2026-0001 */
  number: string;
  /** Le montant remboursé, TVA comprise. */
  amount_cents: number;
  vat_cents: number;
  created_at: string;
};

/** Une ligne de panier envoyée à `shop_reserve_order`. */
export type ShopCartLine = { variant_id: string; quantity: number };

/** Une ligne réservée, au prix de la base. */
export type ShopReservedLine = {
  variant_id: string;
  product_id: string;
  product_name: string;
  variant_label: string;
  unit_price_cents: number;
  quantity: number;
  /** Première photo de la fiche, `null` sans photo. */
  image_url: string | null;
};

export type ShopReserveResult =
  | {
      ok: true;
      order_id: string;
      number: string;
      expires_at: string;
      delivery: ShopDelivery;
      pickup_snapshot: ShopPickupSnapshot | null;
      subtotal_cents: number;
      shipping_cents: number;
      total_cents: number;
      vat_cents: number;
      lines: ShopReservedLine[];
    }
  | { ok: false; error: 'closed' }
  | { ok: false; error: 'pickup_unavailable' }
  | {
      ok: false;
      error: 'stock';
      problems: { variant_id: string; requested: number; available: number }[];
    };

export type ShopMarkPaidResult =
  | { changed: false }
  | {
      changed: true;
      number: string;
      delivery: ShopDelivery;
      pickup_snapshot: ShopPickupSnapshot | null;
      total_cents: number;
      /** Nombre d'articles. */
      items: number;
      /** Payée après la remise en stock du ménage : stock à vérifier. */
      shortage: boolean;
      order_id: string;
      invoice_number: string;
      invoice_token: string;
    };

export type ShopRecordRefundResult =
  | { changed: false }
  | {
      changed: true;
      number: string;
      refunded_cents: number;
      full: boolean;
      /** L'avoir posé pour le montant remboursé de plus. */
      credit_note_number: string;
      credit_note_cents: number;
    };

/** Fiche envoyée par le BO à `shop_admin_save_product` (sans id : création). */
export type ShopAdminProductInput = {
  id?: string;
  slug: string;
  name: string;
  description: Json;
  price_cents: number;
  status: ShopProductStatus;
  seo_description: string;
};

export type ShopAdminImageInput = { url: string; alt: string; width: number; height: number };

/**
 * Variante envoyée par le BO. `expected_stock` : le stock lu à l'ouverture du
 * formulaire. Le stock ne s'écrit que s'il a été changé, et refuse (BPST1) s'il
 * a bougé en base depuis.
 */
export type ShopAdminVariantInput = {
  id?: string;
  label: string;
  stock: number;
  expected_stock?: number | null;
  archived: boolean;
};

export type ShopAdminSaveResult = {
  id: string;
  /** Variantes retirées du formulaire mais déjà commandées : masquées. */
  archived: string[];
};

/** Chantier 66 : le back-office depuis Claude. Serveur du back-office seulement. */
type McpConnectionFields = {
  id: string;
  user_id: string;
  client_id: string;
  client_name: string;
  can_write: boolean;
  created_at: string;
  activated_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
};

type McpTokenFields = {
  hash: string;
  connection_id: string;
  kind: 'code' | 'access' | 'refresh' | 'upload';
  data: Json;
  created_at: string;
  expires_at: string;
};

type McpRequestFields = {
  id: string;
  connection_id: string;
  user_id: string;
  kind: 'oui' | 'clic';
  tool: string;
  args: Json;
  title: string;
  preview: Json;
  code_hash: string | null;
  status: 'pending' | 'running' | 'done' | 'refused' | 'failed';
  result: string | null;
  created_at: string;
  expires_at: string;
  settled_at: string | null;
};

type McpCallFields = {
  id: number;
  created_at: string;
  connection_id: string | null;
  tool: string;
  status: 'ok' | 'refused' | 'error' | 'asked';
  duration_ms: number;
};

type McpSettingsFields = { id: number; enabled: boolean; updated_at: string };

export type Database = {
  public: {
    Tables: {
      admin_users: {
        Row: AdminUserFields;
        Insert: Omit<AdminUserFields, 'created_at' | 'role'> &
          Partial<Pick<AdminUserFields, 'created_at' | 'role'>>;
        Update: Partial<AdminUserFields>;
        Relationships: [];
      };
      admin_audit_log: {
        Row: AdminAuditLogFields;
        Insert: Omit<AdminAuditLogFields, 'id' | 'created_at' | 'target' | 'details'> &
          Partial<Pick<AdminAuditLogFields, 'target' | 'details'>>;
        // Refusé par la base (`admin_audit_log_append_only`) : déclaré pour la forme.
        Update: Partial<AdminAuditLogFields>;
        Relationships: [];
      };
      mcp_settings: {
        Row: McpSettingsFields;
        Insert: Partial<McpSettingsFields>;
        Update: Partial<McpSettingsFields>;
        Relationships: [];
      };
      mcp_connections: {
        Row: McpConnectionFields;
        Insert: Pick<McpConnectionFields, 'user_id' | 'client_id' | 'client_name'> &
          Partial<McpConnectionFields>;
        Update: Partial<McpConnectionFields>;
        Relationships: [];
      };
      mcp_tokens: {
        Row: McpTokenFields;
        Insert: Omit<McpTokenFields, 'data' | 'created_at'> &
          Partial<Pick<McpTokenFields, 'data' | 'created_at'>>;
        Update: Partial<McpTokenFields>;
        Relationships: [];
      };
      mcp_requests: {
        Row: McpRequestFields;
        Insert: Pick<
          McpRequestFields,
          'connection_id' | 'user_id' | 'kind' | 'tool' | 'args' | 'title' | 'expires_at'
        > &
          Partial<McpRequestFields>;
        Update: Partial<McpRequestFields>;
        Relationships: [];
      };
      mcp_calls: {
        Row: McpCallFields;
        Insert: Pick<McpCallFields, 'tool' | 'status'> & Partial<McpCallFields>;
        Update: Partial<McpCallFields>;
        Relationships: [];
      };
      landing_vote_weeks: {
        Row: LandingVoteWeekFields;
        Insert: Omit<LandingVoteWeekFields, 'id' | 'starts_at' | 'is_current' | 'created_at'> &
          Partial<Pick<LandingVoteWeekFields, 'id' | 'starts_at' | 'is_current' | 'created_at'>>;
        Update: Partial<LandingVoteWeekFields>;
        Relationships: [];
      };
      landing_vote_responses: {
        Row: LandingVoteResponseFields;
        Insert: Omit<
          LandingVoteResponseFields,
          'id' | 'voted_at' | 'anon_id' | 'app_user_id' | 'updated_at'
        > &
          Partial<
            Pick<
              LandingVoteResponseFields,
              'id' | 'voted_at' | 'anon_id' | 'app_user_id' | 'updated_at'
            >
          >;
        Update: Partial<LandingVoteResponseFields>;
        Relationships: [];
      };
      landing_newsletter_subscribers: {
        Row: LandingNewsletterSubscriberFields;
        // `confirmed_at` reste obligatoire à l'écriture : son défaut `now()` ne
        // sert qu'au code d'avant la double validation, le nouveau l'envoie vide.
        Insert: Omit<
          LandingNewsletterSubscriberFields,
          'id' | 'source' | 'consent_at' | 'confirm_token_hash' | 'confirm_sent_at'
        > &
          Partial<
            Pick<
              LandingNewsletterSubscriberFields,
              'id' | 'source' | 'consent_at' | 'confirm_token_hash' | 'confirm_sent_at'
            >
          >;
        Update: Partial<LandingNewsletterSubscriberFields>;
        Relationships: [];
      };
      newsletter_issues: {
        Row: NewsletterIssueFields;
        Insert: Partial<NewsletterIssueFields>;
        Update: Partial<NewsletterIssueFields>;
        Relationships: [];
      };
      newsletter_webhook_events: {
        Row: NewsletterWebhookEventFields;
        Insert: Pick<NewsletterWebhookEventFields, 'id' | 'type'> &
          Partial<Pick<NewsletterWebhookEventFields, 'received_at'>>;
        Update: Partial<NewsletterWebhookEventFields>;
        Relationships: [];
      };
      landing_events: {
        Row: LandingEventFields;
        Insert: Omit<LandingEventFields, 'id' | 'created_at' | 'updated_at' | 'stand' | 'status' | 'status_label' | 'display_order' | 'replay_url' | 'shop_pickup'> &
          Partial<Pick<LandingEventFields, 'id' | 'created_at' | 'updated_at' | 'stand' | 'status' | 'status_label' | 'display_order' | 'replay_url' | 'shop_pickup'>>;
        Update: Partial<LandingEventFields>;
        Relationships: [];
      };
      landing_team: {
        Row: LandingTeamFields;
        Insert: Omit<LandingTeamFields, 'id' | 'created_at' | 'updated_at' | 'bio' | 'popy_path' | 'photo_kind' | 'photo_from' | 'photo_to' | 'photo_url' | 'rotation' | 'display_order'> &
          Partial<Pick<LandingTeamFields, 'id' | 'created_at' | 'updated_at' | 'bio' | 'popy_path' | 'photo_kind' | 'photo_from' | 'photo_to' | 'photo_url' | 'rotation' | 'display_order'>>;
        Update: Partial<LandingTeamFields>;
        Relationships: [];
      };
      landing_links: {
        Row: LandingLinkFields;
        Insert: Omit<LandingLinkFields, 'id' | 'created_at' | 'updated_at' | 'url' | 'enabled' | 'surfaces' | 'display_order'> &
          Partial<Pick<LandingLinkFields, 'id' | 'created_at' | 'updated_at' | 'url' | 'enabled' | 'surfaces' | 'display_order'>>;
        Update: Partial<LandingLinkFields>;
        Relationships: [];
      };
      landing_ctas: {
        Row: LandingCtaFields;
        Insert: Omit<LandingCtaFields, 'updated_at' | 'icon_key'> &
          Partial<Pick<LandingCtaFields, 'updated_at' | 'icon_key'>>;
        Update: Partial<LandingCtaFields>;
        Relationships: [];
      };
      landing_hero_video: {
        Row: LandingHeroVideoFields;
        Insert: Omit<LandingHeroVideoFields, 'id' | 'updated_at' | 'live'> &
          Partial<Pick<LandingHeroVideoFields, 'id' | 'updated_at' | 'live'>>;
        Update: Partial<LandingHeroVideoFields>;
        Relationships: [];
      };
      landing_settings: {
        Row: LandingSettingsFields;
        Insert: Omit<LandingSettingsFields, 'id' | 'updated_at' | 'season_number'> &
          Partial<Pick<LandingSettingsFields, 'id' | 'updated_at' | 'season_number'>>;
        Update: Partial<LandingSettingsFields>;
        Relationships: [];
      };
      landing_hero_tiktok: {
        Row: LandingHeroTiktokFields;
        Insert: Omit<LandingHeroTiktokFields, 'id' | 'updated_at' | 'enabled' | 'tiktok_url'> &
          Partial<Pick<LandingHeroTiktokFields, 'id' | 'updated_at' | 'enabled' | 'tiktok_url'>>;
        Update: Partial<LandingHeroTiktokFields>;
        Relationships: [];
      };
      landing_show_episodes: {
        Row: LandingShowEpisodeFields;
        Insert: Omit<
          LandingShowEpisodeFields,
          | 'id'
          | 'created_at'
          | 'updated_at'
          | 'description'
          | 'thumbnail_url'
          | 'duration_seconds'
          | 'published_at'
          | 'season'
          | 'episode_number'
          | 'status'
          | 'display_order'
          | 'seo_title'
          | 'seo_description'
          | 'guests'
          | 'mentions'
          | 'chapters'
          | 'audio_url'
          | 'audio_bytes'
          | 'audio_mime'
          | 'audio_published_at'
          | 'feed_guid'
          | 'feed_season'
          | 'feed_number'
          | 'explicit'
          | 'episode_type'
          | 'audio_title'
          | 'audio_description'
          | 'audio_image_url'
        > &
          Partial<
            Pick<
              LandingShowEpisodeFields,
              | 'id'
              | 'created_at'
              | 'updated_at'
              | 'description'
              | 'thumbnail_url'
              | 'duration_seconds'
              | 'published_at'
              | 'season'
              | 'episode_number'
              | 'status'
              | 'display_order'
              | 'seo_title'
              | 'seo_description'
              | 'guests'
              | 'mentions'
              | 'chapters'
              | 'audio_url'
              | 'audio_bytes'
              | 'audio_mime'
              | 'audio_published_at'
              | 'feed_guid'
              | 'feed_season'
              | 'feed_number'
              | 'explicit'
              | 'episode_type'
              | 'audio_title'
              | 'audio_description'
              | 'audio_image_url'
            >
          >;
        Update: Partial<LandingShowEpisodeFields>;
        Relationships: [];
      };
      landing_podcast_settings: {
        Row: LandingPodcastSettingsFields;
        Insert: Partial<LandingPodcastSettingsFields>;
        Update: Partial<LandingPodcastSettingsFields>;
        Relationships: [];
      };
      landing_podcast_episodes: {
        Row: LandingPodcastEpisodeFields;
        Insert: Omit<
          LandingPodcastEpisodeFields,
          | 'id'
          | 'created_at'
          | 'updated_at'
          | 'description'
          | 'thumbnail_url'
          | 'duration_seconds'
          | 'published_at'
          | 'season'
          | 'episode_number'
          | 'status'
          | 'display_order'
          | 'seo_title'
          | 'seo_description'
          | 'guests'
          | 'mentions'
          | 'chapters'
          | 'audio_url'
          | 'audio_bytes'
          | 'audio_mime'
          | 'audio_published_at'
          | 'feed_guid'
          | 'feed_season'
          | 'feed_number'
          | 'explicit'
          | 'episode_type'
          | 'audio_title'
          | 'audio_description'
          | 'audio_image_url'
        > &
          Partial<
            Pick<
              LandingPodcastEpisodeFields,
              | 'id'
              | 'created_at'
              | 'updated_at'
              | 'description'
              | 'thumbnail_url'
              | 'duration_seconds'
              | 'published_at'
              | 'season'
              | 'episode_number'
              | 'status'
              | 'display_order'
              | 'seo_title'
              | 'seo_description'
              | 'guests'
              | 'mentions'
              | 'chapters'
              | 'audio_url'
              | 'audio_bytes'
              | 'audio_mime'
              | 'audio_published_at'
              | 'feed_guid'
              | 'feed_season'
              | 'feed_number'
              | 'explicit'
              | 'episode_type'
              | 'audio_title'
              | 'audio_description'
              | 'audio_image_url'
            >
          >;
        Update: Partial<LandingPodcastEpisodeFields>;
        Relationships: [];
      };
      landing_show_episode_hosts: {
        Row: LandingShowEpisodeHostFields;
        Insert: Omit<LandingShowEpisodeHostFields, 'created_at' | 'display_order'> &
          Partial<Pick<LandingShowEpisodeHostFields, 'created_at' | 'display_order'>>;
        Update: Partial<LandingShowEpisodeHostFields>;
        Relationships: [];
      };
      landing_podcast_episode_hosts: {
        Row: LandingPodcastEpisodeHostFields;
        Insert: Omit<LandingPodcastEpisodeHostFields, 'created_at' | 'display_order'> &
          Partial<Pick<LandingPodcastEpisodeHostFields, 'created_at' | 'display_order'>>;
        Update: Partial<LandingPodcastEpisodeHostFields>;
        Relationships: [];
      };
      landing_blog_categories: {
        Row: LandingBlogCategoryFields;
        Insert: Omit<LandingBlogCategoryFields, 'id' | 'created_at' | 'updated_at' | 'description' | 'display_order'> &
          Partial<Pick<LandingBlogCategoryFields, 'id' | 'created_at' | 'updated_at' | 'description' | 'display_order'>>;
        Update: Partial<LandingBlogCategoryFields>;
        Relationships: [];
      };
      landing_blog_posts: {
        Row: LandingBlogPostFields;
        Insert: Pick<LandingBlogPostFields, 'slug' | 'title'> &
          Partial<Omit<LandingBlogPostFields, 'slug' | 'title'>>;
        Update: Partial<LandingBlogPostFields>;
        Relationships: [];
      };
      landing_blog_post_authors: {
        Row: LandingBlogPostAuthorFields;
        Insert: Omit<LandingBlogPostAuthorFields, 'created_at' | 'display_order'> &
          Partial<Pick<LandingBlogPostAuthorFields, 'created_at' | 'display_order'>>;
        Update: Partial<LandingBlogPostAuthorFields>;
        Relationships: [];
      };
      landing_blog_post_episodes: {
        Row: LandingBlogPostEpisodeFields;
        Insert: Pick<LandingBlogPostEpisodeFields, 'post_id'> &
          Partial<Omit<LandingBlogPostEpisodeFields, 'post_id'>>;
        Update: Partial<LandingBlogPostEpisodeFields>;
        Relationships: [];
      };
      shop_settings: {
        Row: ShopSettingsFields;
        Insert: Partial<ShopSettingsFields>;
        Update: Partial<ShopSettingsFields>;
        Relationships: [];
      };
      shop_products: {
        Row: ShopProductFields;
        Insert: Pick<ShopProductFields, 'slug' | 'name' | 'price_cents'> &
          Partial<Omit<ShopProductFields, 'slug' | 'name' | 'price_cents'>>;
        Update: Partial<ShopProductFields>;
        Relationships: [];
      };
      shop_product_images: {
        Row: ShopProductImageFields;
        Insert: Pick<ShopProductImageFields, 'product_id' | 'url' | 'width' | 'height'> &
          Partial<Omit<ShopProductImageFields, 'product_id' | 'url' | 'width' | 'height'>>;
        Update: Partial<ShopProductImageFields>;
        Relationships: [];
      };
      shop_variants: {
        Row: ShopVariantFields;
        Insert: Pick<ShopVariantFields, 'product_id' | 'label'> &
          Partial<Omit<ShopVariantFields, 'product_id' | 'label'>>;
        Update: Partial<ShopVariantFields>;
        Relationships: [];
      };
      shop_orders: {
        Row: ShopOrderFields;
        /** Jamais en direct : les commandes naissent par `shop_reserve_order`. */
        Insert: never;
        /**
         * Le BO ne change que le statut d'expédition, le suivi et l'état du mail ;
         * la landing (service-role) note aussi l'envoi du mail de la facture.
         */
        Update: Partial<
          Pick<
            ShopOrderFields,
            'status' | 'tracking_number' | 'mail_sent_at' | 'mail_error' | 'invoice_mail_sent_at' | 'invoice_mail_error'
          >
        >;
        Relationships: [];
      };
      shop_order_items: {
        Row: ShopOrderItemFields;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      shop_credit_notes: {
        Row: ShopCreditNoteFields;
        /** Posés par `shop_record_refund`, jamais à la main. */
        Insert: never;
        Update: never;
        Relationships: [];
      };
      shop_withdrawals: {
        Row: ShopWithdrawalFields;
        /** Jamais en direct : par `shop_record_withdrawal`, en service-role. */
        Insert: never;
        /** Le BO ne fait que la marquer traitée ; la landing note l'accusé. */
        Update: Partial<Pick<ShopWithdrawalFields, 'handled_at' | 'ack_sent_at' | 'ack_error'>>;
        Relationships: [];
      };
    };
    Views: {
      landing_vote_results: {
        Row: { week_id: string; option_id: string; votes: number };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: {
        Args: { uid?: string };
        Returns: boolean;
      };
      // Chantier 66 : service-role seulement (back-office).
      mcp_cleanup: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      newsletter_record_event: {
        Args: {
          p_event_id: string;
          p_type: string;
          p_broadcast_id?: string | null;
          p_at?: string;
        };
        Returns: boolean;
      };
      // Boutique : service-role seulement (landing).
      shop_reserve_order: {
        Args: { p_lines: ShopCartLine[]; p_delivery: ShopDelivery; p_pickup_event_id?: string | null };
        Returns: ShopReserveResult;
      };
      shop_attach_session: {
        Args: { p_order_id: string; p_session_id: string };
        Returns: boolean;
      };
      shop_release_order: {
        Args: { p_order_id: string; p_session_id?: string | null };
        Returns: boolean;
      };
      shop_mark_paid: {
        Args: {
          p_order_id: string;
          p_session_id: string;
          p_payment_intent_id: string;
          p_email: string;
          p_name?: string | null;
          p_phone?: string | null;
          p_shipping_address?: Json | null;
          p_terms_accepted?: boolean;
          p_billing_address?: Json | null;
        };
        Returns: ShopMarkPaidResult;
      };
      shop_record_refund: {
        Args: { p_payment_intent_id: string; p_amount_refunded: number };
        Returns: ShopRecordRefundResult;
      };
      shop_record_withdrawal: {
        Args: {
          p_order_number: string;
          p_name: string;
          p_email: string;
          p_scope: ShopWithdrawalScope;
          p_items?: string | null;
        };
        Returns: ShopRecordWithdrawalResult;
      };
      // Boutique : admins connectés (BO).
      shop_admin_save_product: {
        Args: {
          p_product: ShopAdminProductInput;
          p_images: ShopAdminImageInput[];
          p_variants: ShopAdminVariantInput[];
        };
        Returns: ShopAdminSaveResult;
      };
      shop_admin_reorder_products: {
        Args: { p_ids: string[] };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
