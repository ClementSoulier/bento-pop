import 'server-only';
import type { ToolDef } from '../tool';
import { AGENDA_TOOLS } from './agenda';
import { APP_TOOLS } from './app';
import { BLOG_TOOLS } from './blog';
import { BOUTIQUE_TOOLS } from './boutique';
import { CATALOGUE_TOOLS } from './catalogue';
import { CODES_TOOLS } from './codes';
import { COLLECTION_TOOLS } from './collection';
import { COMPTES_TOOLS } from './comptes';
import { ECHANGES_TOOLS } from './echanges';
import { EDITIONS_TOOLS } from './editions';
import { EPISODES_TOOLS } from './episodes';
import { EQUIPE_TOOLS } from './equipe';
import { GENERAL_TOOLS } from './general';
import { MEMBRES_TOOLS } from './membres';
import { MODERATION_TOOLS } from './moderation';
import { NEWSLETTER_TOOLS } from './newsletter';
import { QUIZ_TOOLS } from './quiz';
import { SALONS_TOOLS } from './salons';
import { SITE_TOOLS } from './site';
import { SONDAGES_TOOLS } from './sondages';

/** Tous les outils proposés à Claude, dans l'ordre du menu du back-office. */
export const TOOLS: readonly ToolDef[] = [
  ...GENERAL_TOOLS,
  ...MEMBRES_TOOLS,
  ...MODERATION_TOOLS,
  ...CATALOGUE_TOOLS,
  ...AGENDA_TOOLS,
  ...EPISODES_TOOLS,
  ...BLOG_TOOLS,
  ...SONDAGES_TOOLS,
  ...EQUIPE_TOOLS,
  ...SITE_TOOLS,
  ...NEWSLETTER_TOOLS,
  ...BOUTIQUE_TOOLS,
  ...COLLECTION_TOOLS,
  ...CODES_TOOLS,
  ...SALONS_TOOLS,
  ...ECHANGES_TOOLS,
  ...EDITIONS_TOOLS,
  ...QUIZ_TOOLS,
  ...APP_TOOLS,
  ...COMPTES_TOOLS,
];
