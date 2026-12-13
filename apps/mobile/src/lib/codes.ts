import {
  CODE_MAX_LENGTH,
  CODE_MIN_LENGTH,
  RARITY_LABELS,
  codeDisplay,
  codeFromLink,
  codeSpokenValue,
  isCodeReady,
  normalizeCodeInput,
  isAchievementTint,
  isVignetteRarity,
  isVignetteSeriesKind,
  type CatalogueVignette,
  type EpisodeCodeCase,
  type UpcomingEpisodeCase,
} from '@bento-pop/supabase-mobile/bento';
import type {
  AchievementPopy,
  MyCodeClaimRow,
  VignetteCodeAbout,
  VignetteCodePreview,
  VignetteCodeRefusal,
  VignetteCodeUse,
  VignetteCodeVignette,
} from '@bento-pop/supabase-mobile/types';
import { parisDayMonth, parisDayShortMonth, parisTimeLabel, parisWeekday } from './paris-time';

/**
 * Les codes dans l'app, chantier 45 (§8.1 de `docs/UX-45-CODES.md`), sans
 * React ni réseau : la saisie, son affichage, les phrases des refus (q03),
 * la révélation (q02) et ce que disent les cases d'épisode (v07).
 *
 * Le mot ne repart jamais de la base (D9) : l'app ne connaît que ce que la
 * personne a tapé.
 */

// ─── La saisie ─────────────────────────────────────────────────────────

/**
 * La règle d'un code, partagée avec le site depuis le chantier 48 (§7 de
 * `docs/UX-48-WEB.md`) : la page `bento-pop.com/vignette/<code>` lit un lien
 * comme l'app.
 */
export {
  CODE_MAX_LENGTH,
  CODE_MIN_LENGTH,
  codeDisplay,
  codeFromLink,
  codeSpokenValue,
  isCodeReady,
  normalizeCodeInput,
};

// ─── Les dates, à l'heure de Paris ─────────────────────────────────────

const instant = (at: string | null | undefined): number | null => {
  if (!at) return null;
  const ms = Date.parse(at);
  return Number.isNaN(ms) ? null : ms;
};

/** « mercredi 13 janvier ». */
export function longDayLabel(at: string): string | null {
  const ms = instant(at);
  return ms === null ? null : `${parisWeekday(ms)} ${parisDayMonth(ms)}`;
}

/** « 14 janvier ». */
export function dayLabel(at: string): string | null {
  const ms = instant(at);
  return ms === null ? null : parisDayMonth(ms);
}

/** « 14 janv. ». */
export function shortDayLabel(at: string): string | null {
  const ms = instant(at);
  return ms === null ? null : parisDayShortMonth(ms);
}

/** « 21 h 52 », l'heure de reprise après trop d'essais (q03). */
export function retryHourLabel(at: string): string | null {
  const ms = instant(at);
  return ms === null ? null : parisTimeLabel(ms);
}

// ─── Les refus (q03) ───────────────────────────────────────────────────

/** Ce qui vient sous la phrase d'un refus, à la place de « Valider » ou avec lui. */
export type CodeRefusalNext =
  /** Le champ reste ouvert, « Valider » aussi. */
  | 'retry'
  /** « Voir la vignette » : sa fiche, ou sa case vide qui dit comment l'obtenir autrement. */
  | 'see'
  /** « Un souci avec ta carte ? Écris-nous ». */
  | 'mail'
  /** Champ et bouton bloqués jusqu'à l'heure dite. */
  | 'locked'
  /** Mis de côté, pas encore remis : garder son compte (D14). */
  | 'keep'
  /** Chantier 46 (e03) : « Voir la série » du salon. */
  | 'series'
  /** Chantier 46 (e03) : « Compris », viser l'écran encore une fois. */
  | 'ok';

export type CodeRefusalView = {
  /** Chantier 46 (e03) : le titre de la feuille, « Ce code a déjà changé » ; « Ton code » sinon. */
  title?: string;
  /** Chantier 46 (e03) : la Popy au-dessus du titre ; la phrase n'est alors pas en rouge. */
  popy?: AchievementPopy;
  message: string;
  next: CodeRefusalNext;
  /** `series` : la série du salon. */
  seriesId?: string;
  /** `keep` : sans profil, « Composer mon bento » d'abord. */
  compose?: boolean;
  /** La vignette de « Voir la vignette ». */
  vignette?: { id: string; seriesId: string };
  /** `locked` : l'instant de la reprise. */
  lockedUntil?: number;
};

/**
 * La phrase d'un refus et sa suite (q03 ; le refus n° 6 ne paraît plus, D14).
 * `hasProfile` : sans bento, on ne garde pas encore son compte ; une vignette
 * qui attend invite donc d'abord à composer.
 */
export function codeRefusalView(refusal: VignetteCodeRefusal, hasProfile = true): CodeRefusalView {
  switch (refusal.error) {
    case 'unknown':
      return { message: 'Ce code ne correspond à rien. Vérifie les lettres.', next: 'retry' };
    case 'expired': {
      const until = refusal.code.ends_at ? longDayLabel(refusal.code.ends_at) : null;
      return {
        message: until ? `Ce code a expiré : il marchait jusqu’au ${until}.` : 'Ce code a expiré.',
        next: 'see',
        vignette: { id: refusal.vignette.vignette_id, seriesId: refusal.vignette.series_id },
      };
    }
    case 'already_yours':
      return refusal.waiting
        ? {
            message: `Tu as déjà utilisé ce code : ta vignette t’attend. ${
              hasProfile ? 'Garde ton compte' : 'Compose ton bento et garde ton compte'
            } pour la recevoir.`,
            next: 'keep',
            compose: !hasProfile,
          }
        : {
            message: 'Tu as déjà utilisé ce code : sa vignette est dans ta collection.',
            next: 'see',
            vignette: { id: refusal.vignette.vignette_id, seriesId: refusal.vignette.series_id },
          };
    case 'card_used':
      return {
        message: 'Cette carte a déjà servi. Chaque carte ne marche qu’une fois.',
        next: 'mail',
      };
    case 'rate_limited': {
      const hour = refusal.retry_at ? retryHourLabel(refusal.retry_at) : null;
      const at = instant(refusal.retry_at);
      return hour && at !== null
        ? {
            message: `Trop d’essais ratés en une heure. Réessaie à ${hour}.`,
            next: 'locked',
            lockedUntil: at,
          }
        : { message: 'Trop d’essais ratés en une heure. Réessaie plus tard.', next: 'retry' };
    }
    case 'disabled':
      return {
        message: 'Les codes ne marchent pas pour le moment. Réessaie plus tard.',
        next: 'retry',
      };
    // Chantier 46 (e03) : les refus du stand. Le design y parle d'un échange
    // (47), qui n'est pas encore là, et compte « les 200 exemplaires » : ceux
    // des cartes peuvent rester, la phrase ne les compte pas.
    case 'stand_stale':
      return {
        title: 'Ce code a déjà changé',
        popy: 'intello',
        message:
          'Le QR de l’écran change toutes les 30 secondes. Vise l’écran du stand encore une fois.',
        next: 'ok',
      };
    case 'event_over':
      return {
        title: `${refusal.code.event_name ?? 'L’événement'} est terminé`,
        popy: 'malade',
        message: 'Les vignettes de l’événement ne se donnent plus. Merci d’être passé !',
        next: refusal.series_id ? 'series' : 'ok',
        ...(refusal.series_id ? { seriesId: refusal.series_id } : {}),
      };
    case 'event_sold_out':
      return {
        title: 'Toutes sont parties',
        popy: 'nani',
        message: `Les exemplaires de ${refusal.vignette.name} ont trouvé preneur. Merci d’être passé !`,
        next: 'series',
        seriesId: refusal.vignette.series_id,
      };
    case 'event_owned':
      return eventOwnedView(refusal, hasProfile);
    case 'needs_account':
      return {
        title: 'Garde ton compte d’abord',
        popy: 'content',
        message: `${refusal.vignette.name} est réservée aux comptes gardés. ${
          refusal.has_profile ? 'Garde le tien' : 'Compose ton bento et garde ton compte'
        }, puis vise l’écran du stand encore une fois.`,
        next: 'keep',
        compose: !refusal.has_profile,
      };
  }
}

/**
 * « Tu as déjà celle-ci » (e03) : une par personne, par le QR ou par une
 * carte (D32). Une carte n'a alors pas servi : elle est bonne à offrir. Celle
 * qui attend un compte gardé le dit.
 */
function eventOwnedView(
  refusal: Extract<VignetteCodeRefusal, { error: 'event_owned' }>,
  hasProfile: boolean,
): CodeRefusalView {
  const { code, vignette, waiting } = refusal;
  const gift = code.kind === 'card' ? ' Cette carte n’a pas servi : offre-la !' : '';
  if (waiting) {
    return {
      title: 'Tu as déjà celle-ci',
      popy: 'content',
      message: `${vignette.name} t’attend : ${
        hasProfile ? 'garde' : 'compose ton bento et garde'
      } ton compte pour la recevoir. Une par personne.${gift}`,
      next: 'keep',
      compose: !hasProfile,
    };
  }
  const which =
    code.serial !== null && code.total !== null
      ? `${vignette.name} est dans ta collection, exemplaire ${code.serial} sur ${code.total}.`
      : `Tu as déjà reçu ${vignette.name}.`;
  return {
    title: 'Tu as déjà celle-ci',
    popy: 'content',
    message: `${which} Une par personne.${gift}`,
    next: 'see',
    vignette: { id: vignette.vignette_id, seriesId: vignette.series_id },
  };
}

/** Le code n'a pas pu être vérifié : la base n'a pas répondu. */
export const CODE_NETWORK_ERROR =
  'La vérification n’a pas marché. Vérifie ta connexion et réessaie.';

// ─── L'album (v01, v02) ─────────────────────────────────────────────────

/** Le libellé de l'album et de la case d'épisode (v01, v07), le titre de q01. */
export const HAVE_A_CODE = 'J’ai un code';

/** Les codes parmi les façons de gagner ses premières vignettes (v02). */
export const CODES_SOURCE = {
  origin: 'code',
  title: 'Les codes de l’émission',
  detail: 'Un code dit à l’antenne ? Touche « J’ai un code ».',
} as const;

/** « Un souci avec ta carte ? Écris-nous » : l'adresse publique du site (§8.2). */
export const CARD_HELP_LABEL = 'Un souci avec ta carte ? Écris-nous';
export const CARD_HELP_MAIL = 'mailto:contact@bento-pop.com?subject=Ma%20carte%20Bento%20Pop';

// ─── Ce que rend la base ────────────────────────────────────────────────

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const whole = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) ? value : null;

function parseAbout(value: unknown): VignetteCodeAbout | null {
  if (!isRecord(value)) return null;
  const kind = value.kind;
  if (kind !== 'episode' && kind !== 'card' && kind !== 'event') return null;
  if (kind !== 'event' && !isText(value.opens_at)) return null;
  return {
    kind,
    episode_season: whole(value.episode_season),
    episode_number: whole(value.episode_number),
    episode_title: isText(value.episode_title) ? value.episode_title : null,
    opens_at: isText(value.opens_at) ? value.opens_at : null,
    ends_at: isText(value.ends_at) ? value.ends_at : null,
    event_name: isText(value.event_name) ? value.event_name : null,
    serial: whole(value.serial),
    total: whole(value.total),
  };
}

function parseCodeVignette(value: unknown): VignetteCodeVignette | null {
  if (!isRecord(value)) return null;
  const number = whole(value.number);
  const size = whole(value.series_size);
  if (
    !isText(value.vignette_id) ||
    !isText(value.series_id) ||
    !isText(value.name) ||
    !isText(value.series_name) ||
    number === null ||
    size === null ||
    !isVignetteRarity(value.rarity)
  ) {
    return null;
  }
  return {
    vignette_id: value.vignette_id,
    series_id: value.series_id,
    series_name: value.series_name,
    series_kind: isVignetteSeriesKind(value.series_kind) ? value.series_kind : 'permanent',
    series_tint: isAchievementTint(value.series_tint) ? value.series_tint : 'yolk',
    series_size: size,
    number,
    name: value.name,
    rarity: value.rarity,
    tint: isAchievementTint(value.tint) ? value.tint : 'yolk',
    provenance: isText(value.provenance) ? value.provenance : null,
  };
}

/**
 * Un refus de `use_vignette_code` ou de `preview_vignette_code` : `undefined`
 * quand la réponse n'en est pas un, `null` pour un refus illisible (l'expiré
 * sans sa vignette, une erreur que cette version ne connaît pas).
 */
function parseRefusal(
  data: Record<string, unknown>,
  about: VignetteCodeAbout | null,
  vignette: VignetteCodeVignette | null,
): VignetteCodeRefusal | null | undefined {
  switch (data.error) {
    case undefined:
      return undefined;
    case 'disabled':
    case 'unknown':
    case 'card_used':
      return { error: data.error };
    case 'rate_limited':
      return { error: 'rate_limited', retry_at: isText(data.retry_at) ? data.retry_at : null };
    case 'expired':
      return about && vignette ? { error: 'expired', code: about, vignette } : null;
    case 'already_yours':
      return about && vignette
        ? { error: 'already_yours', code: about, vignette, waiting: data.waiting === true }
        : null;
    case 'event_over':
    case 'stand_stale': {
      const code = isRecord(data.code) ? data.code : {};
      return about
        ? {
            error: data.error,
            code: about,
            series_id: isText(code.series_id) ? code.series_id : null,
          }
        : null;
    }
    case 'event_sold_out':
      return about && vignette ? { error: 'event_sold_out', code: about, vignette } : null;
    case 'event_owned':
      return about && vignette
        ? { error: 'event_owned', code: about, vignette, waiting: data.waiting === true }
        : null;
    case 'needs_account':
      return about && vignette
        ? {
            error: 'needs_account',
            code: about,
            vignette,
            has_profile: data.has_profile === true,
          }
        : null;
    default:
      return null;
  }
}

/**
 * Ce que rend `use_vignette_code`, vérifié : `null` pour une réponse que
 * cette version ne sait pas lire. Un refus sans ce qui sert à sa suite
 * (l'expiré sans sa vignette) se lit comme un code inconnu de forme : `null`.
 */
export function parseCodeUse(data: unknown): VignetteCodeUse | null {
  if (!isRecord(data)) return null;
  const about = parseAbout(data.code);
  const vignette = parseCodeVignette(data.vignette);
  const refusal = parseRefusal(data, about, vignette);
  if (refusal !== undefined) return refusal;
  if (!about || !vignette) return null;
  if (data.result === 'set_aside') {
    return { result: 'set_aside', code: about, vignette, has_profile: data.has_profile === true };
  }
  if (data.result !== 'added' || !isText(data.copy_id)) return null;
  const copies = whole(data.copies);
  return {
    result: 'added',
    code: about,
    vignette,
    copy_id: data.copy_id,
    is_new: data.is_new === true,
    copies: copies !== null && copies > 0 ? copies : 1,
  };
}

/**
 * Ce que rend `preview_vignette_code` (la feuille du lien, q04), vérifié
 * comme `parseCodeUse` : un refus, ou ce que donnerait le code, sans rien
 * consommer.
 */
export function parseCodePreview(data: unknown): VignetteCodePreview | null {
  if (!isRecord(data)) return null;
  const about = parseAbout(data.code);
  const vignette = parseCodeVignette(data.vignette);
  const refusal = parseRefusal(data, about, vignette);
  if (refusal !== undefined) return refusal;
  if (!about || !vignette || data.result !== undefined) return null;
  return {
    code: about,
    vignette,
    kept: data.kept === true,
    has_profile: data.has_profile === true,
  };
}

/**
 * Ce que rend `open_vignette_link` (chantier 46, E8) : un usage pour un QR du
 * stand, un aperçu pour tout le reste. Un refus se lit des deux façons.
 */
export function parseCodeLink(
  data: unknown,
):
  | { kind: 'use'; use: VignetteCodeUse }
  | { kind: 'preview'; preview: VignetteCodePreview }
  | null {
  if (isRecord(data) && data.result !== undefined) {
    const use = parseCodeUse(data);
    return use ? { kind: 'use', use } : null;
  }
  const preview = parseCodePreview(data);
  return preview ? { kind: 'preview', preview } : null;
}

/**
 * Ce que `my_code_claims` vient de remettre (D15), le plus ancien d'abord ;
 * une ligne illisible est laissée de côté : la vignette est dans l'album, le
 * toast ne la dit pas.
 */
export function parseDeliveredClaims(data: unknown): MyCodeClaimRow[] {
  if (!Array.isArray(data)) return [];
  const rows: MyCodeClaimRow[] = [];
  for (const row of data) {
    if (!isRecord(row)) continue;
    const kind = row.code_kind;
    const copies = whole(row.copies);
    if (
      !isText(row.claim_id) ||
      (kind !== 'episode' && kind !== 'card') ||
      !isText(row.vignette_id) ||
      !isText(row.copy_id) ||
      !isText(row.delivered_at)
    ) {
      continue;
    }
    rows.push({
      claim_id: row.claim_id,
      code_kind: kind,
      episode_season: whole(row.episode_season),
      episode_number: whole(row.episode_number),
      episode_title: isText(row.episode_title) ? row.episode_title : null,
      vignette_id: row.vignette_id,
      copy_id: row.copy_id,
      delivered_at: row.delivered_at,
      is_new: row.is_new === true,
      copies: copies !== null && copies > 0 ? copies : 1,
    });
  }
  return rows;
}

/**
 * La vignette d'un code quand le catalogue ne la connaît pas encore (une
 * série toute neuve, l'album pas relu) : son cadre, son nom et sa rareté,
 * sans image.
 */
export function codeVignetteArt(v: VignetteCodeVignette): CatalogueVignette {
  return {
    id: v.vignette_id,
    number: v.number,
    name: v.name,
    content: 'full',
    popy: null,
    imageUrl: null,
    quoteText: null,
    quoteEpisode: null,
    quoteDate: null,
    tint: v.tint,
    rarity: v.rarity,
    provenance: v.provenance,
    backText: null,
  };
}

// ─── La révélation (q02) ───────────────────────────────────────────────

/** Ce que dit la révélation d'un code : la même forme que celle d'une capsule (D22). */
export type CodeReveal = {
  badge: string;
  badgeTone: 'ink' | 'rice';
  name: string;
  seriesLine: string;
  note: string | null;
  announcement: string;
  confetti: boolean;
};

/** Ce qu'il faut savoir d'un code pour dire d'où vient sa vignette. */
export type CodeOrigin = Pick<VignetteCodeAbout, 'kind' | 'episode_season' | 'episode_number'> &
  Partial<Pick<VignetteCodeAbout, 'event_name' | 'serial' | 'total'>>;

/**
 * Les numéros d'épisode recommencent à chaque saison : le numéro ne va jamais
 * sans elle (D25). « 11, saison 2 » dans un nom ou une étiquette, « 11 de la
 * saison 2 » dans une phrase. L'espace insécable garde « saison 2 » d'un bloc
 * en bout de ligne.
 */
const episodeInName = (season: number | null, number: number): string =>
  season === null ? `${number}` : `${number}, saison\u00a0${season}`;
export const episodeInSentence = (season: number | null, number: number): string =>
  season === null ? `${number}` : `${number} de la saison\u00a0${season}`;

/** « Code de l'épisode 11, saison 2 », l'étiquette au-dessus de la vignette (q02) ; « Japan Expo 2027 » au stand (e03). */
export function codeBadge(about: CodeOrigin): string {
  if (about.event_name) return about.event_name;
  if (about.kind === 'event') return 'Au stand';
  if (about.kind === 'card') return 'Code d’une carte';
  return about.episode_number === null
    ? 'Code d’un épisode'
    : `Code de l’épisode ${episodeInName(about.episode_season, about.episode_number)}`;
}

/**
 * La révélation d'un code (q02) : sans emballage ni hasard, l'étiquette dit
 * d'où elle vient ; « Ajoutée à ta collection. », ou un double, « ×2 »,
 * comme une capsule (D23). Les confettis pour une brillante nouvelle.
 *
 * Chantier 46 (e03) : une légendaire numérotée dit son exemplaire, « à ton
 * nom », avec les confettis.
 */
export function codeReveal({
  vignette,
  series,
  isNew,
  copies,
  about,
}: {
  vignette: { name: string; number: number; rarity: CatalogueVignette['rarity'] };
  series: { name: string; size: number };
  isNew: boolean;
  copies: number;
  about: CodeOrigin;
}): CodeReveal {
  const count = Math.max(1, Math.floor(copies));
  const badge = codeBadge(about);
  const what = `${vignette.name}, ${series.name}, ${RARITY_LABELS[vignette.rarity].toLowerCase()}`;
  const numbered =
    about.serial && about.total
      ? `Exemplaire ${about.serial} sur ${about.total}, à ton nom.`
      : null;
  return {
    badge,
    badgeTone: 'rice',
    name: vignette.name,
    seriesLine: `${series.name} · n° ${vignette.number} sur ${series.size}`,
    note:
      numbered ??
      (isNew ? 'Ajoutée à ta collection.' : `Tu l’avais déjà : elle rejoint sa case, ×${count}.`),
    announcement: numbered
      ? `${badge}. Ajoutée à ta collection : ${what}. ${numbered}`
      : isNew
        ? `${badge}. Ajoutée à ta collection : ${what}`
        : `${badge}. Double : ${what}, ×${count}`,
    confetti: isNew && (vignette.rarity === 'shiny' || vignette.rarity === 'legendary'),
  };
}

// ─── Le lien (q04) et la remise (D14, D15) ─────────────────────────────

/** « La vignette de l'épisode 11 de la saison 2 », « La vignette de ta carte ». */
function whichVignette(about: CodeOrigin): string {
  if (about.kind === 'card') {
    return about.serial && about.total
      ? `L’exemplaire ${about.serial} sur ${about.total} de ta carte`
      : 'La vignette de ta carte';
  }
  return about.episode_number === null
    ? 'La vignette de cet épisode'
    : `La vignette de l’épisode ${episodeInSentence(about.episode_season, about.episode_number)}`;
}

/** Ce que dit une feuille de q04 : sur-titre, titre, phrase et ses deux boutons. */
export type CodeSheetView = {
  eyebrow: string | null;
  title: string;
  body: string;
  primary: string;
  secondary: string;
};

/**
 * « Une vignette pour toi » (q04) : la feuille d'un lien, compte gardé. Elle
 * demande avant d'utiliser le code (D13) : ce que la vignette rejoint, et
 * jusqu'à quand le code marche, au-dessus de son dos.
 */
export function codeOfferSheet(about: VignetteCodeAbout, seriesName: string): CodeSheetView {
  const until = about.ends_at ? longDayLabel(about.ends_at) : null;
  const rule =
    about.kind === 'card'
      ? 'Une carte ne marche qu’une fois.'
      : `Ce code marche une fois par compte${until ? `, jusqu’au ${until}` : ''}.`;
  return {
    eyebrow: codeBadge(about),
    title: 'Une vignette pour toi',
    body: `${whichVignette(about)} rejoint ta collection, dans ${seriesName}. ${rule}`,
    primary: 'L’ajouter à ma collection',
    secondary: 'Annuler',
  };
}

/**
 * « Une vignette t'attend » (q04, D14) : un compte pas encore gardé, son code
 * mis de côté, après un lien comme après la saisie. Sans profil, « Composer
 * mon bento » ; avec, « Garder mon compte ».
 */
export function codeWaitingSheet(about: CodeOrigin, hasProfile: boolean): CodeSheetView {
  const then = hasProfile ? 'Garde ton compte' : 'Compose ton bento et garde ton compte';
  return {
    eyebrow: codeBadge(about),
    title: 'Une vignette t’attend',
    body: `${whichVignette(about)} t’attend. ${then} : elle arrivera dans ta collection, même si tu le fais demain.`,
    primary: hasProfile ? 'Garder mon compte' : 'Composer mon bento',
    secondary: 'Plus tard',
  };
}

/**
 * Le même lien ouvert par une app d'avant la 2.5, qui a reçu ce code à
 * distance (chantier 49, D3) : elle ne sait pas montrer une collection. Le
 * code n'est ni lu ni consommé, la phrase le redonne pour après.
 */
export function codeTooOldSheet(code: string): CodeSheetView {
  return {
    eyebrow: null,
    title: 'Une vignette t’attend',
    body: `Mets l’app à jour pour l’ajouter à ta collection. Garde ton code : ${codeDisplay(code)}.`,
    primary: 'Mettre à jour',
    secondary: 'Plus tard',
  };
}

/** Le titre de la feuille d'un lien refusé : la phrase de q03 dessous. */
export const CODE_LINK_REFUSED_TITLE = 'Ton code';

/**
 * Le toast de la remise (§8.2) : « Ta vignette de l'épisode 11 de la saison
 * 2 est arrivée. » ; plusieurs, leur nombre.
 */
export function deliveredToast(
  rows: readonly Pick<MyCodeClaimRow, 'code_kind' | 'episode_season' | 'episode_number'>[],
): string | null {
  const first = rows[0];
  if (!first) return null;
  if (rows.length > 1) return `Tes ${rows.length} vignettes mises de côté sont arrivées.`;
  if (first.code_kind === 'card') return 'La vignette de ta carte est arrivée.';
  return first.episode_number === null
    ? 'Ta vignette mise de côté est arrivée.'
    : `Ta vignette de l’épisode ${episodeInSentence(first.episode_season, first.episode_number)} est arrivée.`;
}

// ─── Les cases d'épisode (§6.5, v07) ────────────────────────────────────

/** « Épisode 11, saison 2 » ; un épisode sans numéro, « Un épisode à venir ». */
export function episodeCaseName(season: number | null, episodeNumber: number | null): string {
  return episodeNumber === null
    ? 'Un épisode à venir'
    : `Épisode ${episodeInName(season, episodeNumber)}`;
}

/**
 * La case d'épisode masquée par la base (D4, D16) : « Épisode 11, saison 2 », et sur
 * son étiquette, « Son code s'ouvre le 14 janvier », que le lecteur d'écran
 * lit aussi (§8.4). Sans code encore, son nom seul.
 */
export function upcomingEpisodeCase(code: {
  episodeSeason: number | null;
  episodeNumber: number | null;
  opensAt: string | null;
}): UpcomingEpisodeCase {
  const day = code.opensAt ? dayLabel(code.opensAt) : null;
  return {
    name: episodeCaseName(code.episodeSeason, code.episodeNumber),
    provenance: day ? `Son code s’ouvre le ${day}` : null,
  };
}

/** « dès le 14 janv. », sous le numéro d'une case d'épisode à venir. */
export function upcomingEpisodeDate(opensAt: string): string | null {
  const day = shortDayLabel(opensAt);
  return day ? `dès le ${day}` : null;
}

/** Le code de la case marche à cet instant. */
export function episodeCodeLive(code: EpisodeCodeCase, now: number): boolean {
  const opens = instant(code.opensAt);
  const ends = instant(code.endsAt);
  return opens !== null && opens <= now && (ends === null || now < ends);
}

/** Le code de la case est fini, ou coupé. */
export function episodeCodeEnded(code: EpisodeCodeCase, now: number): boolean {
  const ends = instant(code.endsAt);
  return ends !== null && ends <= now;
}

/**
 * « Comment l'obtenir » d'une case d'épisode (v07) : « Avec le code de
 * l'épisode 11 de la saison 2, dit à l'antenne le 14 janvier. Il marche une
 * fois par compte, jusqu'au mercredi 20 janvier. » Au futur avant l'épisode ; au
 * passé une fois le code fini.
 */
export function episodeCaseHow(code: EpisodeCodeCase, now: number): string {
  const which =
    code.episodeNumber === null
      ? 'de son épisode'
      : `de l’épisode ${episodeInSentence(code.episodeSeason, code.episodeNumber)}`;
  const said = dayLabel(code.opensAt);
  const until = code.endsAt ? longDayLabel(code.endsAt) : null;
  if (episodeCodeEnded(code, now)) {
    return until
      ? `Le code ${which}, dit à l’antenne le ${said}, marchait jusqu’au ${until}.`
      : `Le code ${which} ne marche plus.`;
  }
  const verb = code.upcoming || !episodeCodeLive(code, now) ? 'marchera' : 'marche';
  return `Avec le code ${which}, dit à l’antenne le ${said}. Il ${verb} une fois par compte${
    until ? `, jusqu’au ${until}` : ''
  }.`;
}
