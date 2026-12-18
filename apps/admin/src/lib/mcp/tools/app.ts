import 'server-only';
import * as z from 'zod4';
import { saveShopSettings } from '@/app/(protected)/boutique/actions';
import { loadShopSettings } from '@/app/(protected)/boutique/reglages/load';
import {
  setCapsulesSwitchAction,
  setCollectionSwitchAction,
} from '@/app/(protected)/collection/actions';
import { setCodesSwitchAction } from '@/app/(protected)/collection/codes/actions';
import { setTradesSwitchAction } from '@/app/(protected)/collection/echanges/actions';
import { setAchievementsSwitchAction } from '@/app/(protected)/collection/succes/actions';
import {
  setQuizSwitchAction,
  setQuizWorksSwitchAction,
  setStreakSwitchAction,
  updateMobileConfig,
} from '@/app/(protected)/config/mobile/actions';
import { loadMobileConfig } from '@/app/(protected)/config/mobile/load';
import { loadAchievementsEnabled } from '@/lib/achievements';
import { loadCapsulesEnabled } from '@/lib/capsules';
import type { MobileClient } from '@/lib/catalogue-types';
import { loadCodesEnabled } from '@/lib/codes';
import { loadCollectionEnabled } from '@/lib/collection';
import { loadQuizEnabled, loadQuizWorksEnabled } from '@/lib/quiz-data';
import { loadStreakEnabled } from '@/lib/streaks';
import { createServerClient } from '@/lib/supabase/server';
import { loadTradesEnabled } from '@/lib/trades';
import { fields, list, patch, quoted } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import { mobileDb, needOne } from './input';

/** Les réglages généraux : ce qui est allumé, la maintenance et les versions de l'app. */

async function shopSettings() {
  const { settings } = await loadShopSettings(await createServerClient());
  if (!settings) throw new ToolError('Les réglages de la boutique n’ont pas pu être lus.');
  return settings;
}

type Switch = {
  label: string;
  /** `null` : la base ne l'a pas encore. */
  load(mobile: MobileClient): Promise<boolean | null>;
  set(on: boolean): Promise<{ ok: true } | { ok: false; error: string }>;
  on: string;
  off: string;
  /** Rien ne se voit tant que celui-ci est éteint. */
  needs?: 'collection' | 'quiz';
};

const SWITCHES = {
  collection: {
    label: 'La collection',
    load: loadCollectionEnabled,
    set: setCollectionSwitchAction,
    on: 'L’onglet Collection remplace Notifs dans la 2.5, avec les séries publiées. Qui a déjà une boîte complète reçoit Collectionneur, sans notification.',
    off: 'L’onglet Collection disparaît de tous les téléphones. Chacun retrouve son album si elle se rallume.',
  },
  capsules: {
    label: 'Les capsules',
    load: loadCapsulesEnabled,
    set: setCapsulesSwitchAction,
    on: 'Les capsules arrivent et s’ouvrent.',
    off: 'Plus aucune capsule n’arrive ni ne s’ouvre. Les semaines passées éteintes ne se rattrapent pas.',
    needs: 'collection',
  },
  codes: {
    label: 'Les codes',
    load: loadCodesEnabled,
    set: setCodesSwitchAction,
    on: 'Les codes dans leur fenêtre marchent tout de suite, et « J’ai un code » s’affiche.',
    off: 'Plus aucun code ne marche, ni d’épisode, ni de carte.',
    needs: 'collection',
  },
  echanges: {
    label: 'Les échanges',
    load: loadTradesEnabled,
    set: setTradesSwitchAction,
    on: 'Les comptes gardés échangent leurs doubles.',
    off: 'Plus personne ne peut échanger. Les échanges déjà faits restent.',
    needs: 'collection',
  },
  succes: {
    label: 'Les succès',
    load: loadAchievementsEnabled,
    set: setAchievementsSwitchAction,
    on: 'Les médailles s’affichent dans l’app et sur le site.',
    off: 'Les médailles disparaissent de l’app et du site, sans être perdues.',
  },
  quiz: {
    label: 'Les quiz',
    load: loadQuizEnabled,
    set: setQuizSwitchAction,
    on: 'Tous les membres voient l’onglet Quiz à leur prochaine ouverture.',
    off: 'L’onglet Quiz disparaît de tous les téléphones. Les parties ne sont pas perdues.',
  },
  oeuvres: {
    label: 'Les quiz des œuvres',
    load: loadQuizWorksEnabled,
    set: setQuizWorksSwitchAction,
    on: 'Le quiz de chaque œuvre et celui d’un bento se jouent depuis l’onglet Quiz, une case ou un bento.',
    off: 'Les quiz des œuvres et des bentos disparaissent de l’app. Les étapes finies ne sont pas perdues.',
    needs: 'quiz',
  },
  serie: {
    label: 'La série de jours',
    load: loadStreakEnabled,
    set: setStreakSwitchAction,
    on: 'Chaque membre voit sa boîte de sept jours dans l’onglet Quiz.',
    off: 'La boîte et le rappel du soir disparaissent. Les jours éteints sont protégés.',
    needs: 'quiz',
  },
  boutique: {
    label: 'La boutique du site',
    load: async () => (await shopSettings()).is_open,
    set: async (on) => saveShopSettings({ ...(await shopSettings()), is_open: on }),
    on: 'Les articles en ligne s’achètent sur le site.',
    off: 'Plus aucune commande n’est possible sur le site.',
  },
} satisfies Record<string, Switch>;
type SwitchId = keyof typeof SWITCHES;
const SWITCH_IDS = Object.keys(SWITCHES) as [SwitchId, ...SwitchId[]];
const switchOf = (id: SwitchId): Switch => SWITCHES[id];

const state = (on: boolean | null) =>
  on === null ? 'pas encore en service' : on ? 'allumé' : 'éteint';

const reglagesApp = defineTool({
  name: 'reglages_app',
  title: 'Voir les réglages de l’app et du site',
  description:
    'Ce qui est allumé ou éteint (collection, quiz, boutique…), la maintenance et les versions demandées par l’app.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const mobile = mobileDb();
    const [config, states] = await Promise.all([
      loadMobileConfig(mobile),
      Promise.all(SWITCH_IDS.map(async (s) => [s, await switchOf(s).load(mobile)] as const)),
    ]);
    const on = Object.fromEntries(states);
    return [
      `Interrupteurs\n${list(states, ([s, value]) => {
        const { label, needs } = switchOf(s);
        return `${s} | ${label} : ${state(value)}${value && needs && !on[needs] ? `, sans effet tant que ${needs} est éteint` : ''}`;
      })}`,
      `Maintenance : ${config.maintenanceMode ? 'EN COURS, l’app est bloquée' : 'non'}\n${fields([
        ['Titre', quoted(config.maintenanceTitle)],
        ['Message', quoted(config.maintenanceMessage)],
      ])}`,
      `Versions de l’app\n${fields([
        ['iPhone, minimale', config.iosMinVersion],
        ['iPhone, dernière', config.iosLatestVersion],
        ['Android, minimale', config.androidMinVersion ?? 'aucune'],
        ['Android, dernière', config.androidLatestVersion ?? 'aucune'],
      ])}`,
    ].join('\n\n');
  },
});

async function switchPlan(id: SwitchId, on: boolean) {
  const mobile = mobileDb();
  const target = switchOf(id);
  const current = await target.load(mobile);
  if (current === null)
    throw new ToolError(`${target.label} : pas encore en service, sa migration n’est pas jouée.`);
  if (current === on) throw new ToolError(`${target.label} : déjà ${state(on)}.`);
  const idle =
    on && target.needs && !(await switchOf(target.needs).load(mobile)) ? target.needs : null;
  return { target, idle };
}

const interrupteur = defineTool({
  name: 'interrupteur',
  title: 'Allumer ou éteindre une fonction',
  description:
    'Allume ou éteint une fonction pour tout le monde : collection, capsules, codes, échanges, succès, quiz, quiz des œuvres, série, boutique.',
  level: 'yes',
  input: z.strictObject({ quoi: z.enum(SWITCH_IDS), allumer: z.boolean() }),
  covers: [
    'collection/actions.ts#setCollectionSwitchAction',
    'collection/actions.ts#setCapsulesSwitchAction',
    'collection/codes/actions.ts#setCodesSwitchAction',
    'collection/echanges/actions.ts#setTradesSwitchAction',
    'collection/succes/actions.ts#setAchievementsSwitchAction',
    'config/mobile/actions.ts#setQuizSwitchAction',
    'config/mobile/actions.ts#setQuizWorksSwitchAction',
    'config/mobile/actions.ts#setStreakSwitchAction',
    'boutique/actions.ts#saveShopSettings',
  ],
  async preview({ quoi, allumer }) {
    const { target, idle } = await switchPlan(quoi, allumer);
    return {
      title: `${allumer ? 'Allumer' : 'Éteindre'} : ${target.label}`,
      lines: [
        [
          'Pour qui',
          quoi === 'boutique'
            ? 'tous les visiteurs du site, tout de suite'
            : 'tous les membres, tout de suite',
        ],
        ['Effet', allumer ? target.on : target.off],
        ...(idle ? [['À savoir', `rien ne se voit tant que ${idle} est éteint`] as const] : []),
      ],
    };
  },
  async run({ quoi, allumer }) {
    const { target } = await switchPlan(quoi, allumer);
    must(await target.set(allumer));
    return {
      text: `${target.label} : ${state(allumer)}.`,
      target: quoi,
      details: { allume: allumer },
    };
  },
});

const version = z.string().regex(/^\d+\.\d+\.\d+$/, 'Forme attendue : 2.5.0');

const configInput = z.strictObject({
  maintenance: z.boolean().optional(),
  titre: z.string().trim().min(1).max(120).optional().describe('Titre de l’écran de maintenance'),
  message: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .optional()
    .describe('Message de l’écran de maintenance'),
  ios_minimale: version.optional().describe('Les versions plus anciennes sont bloquées'),
  ios_derniere: version
    .optional()
    .describe('Les versions plus anciennes se voient proposer la mise à jour'),
  android_minimale: version.nullable().optional().describe('null : aucune exigence'),
  android_derniere: version.nullable().optional().describe('null : aucune exigence'),
});

const CONFIG_LABELS = {
  maintenanceMode: 'Maintenance',
  maintenanceTitle: 'Titre de maintenance',
  maintenanceMessage: 'Message de maintenance',
  iosMinVersion: 'iPhone, version minimale',
  iosLatestVersion: 'iPhone, dernière version',
  androidMinVersion: 'Android, version minimale',
  androidLatestVersion: 'Android, dernière version',
} as const;

async function configPlan(given: z.output<typeof configInput>) {
  needOne(given);
  const current = await loadMobileConfig(mobileDb());
  const next = patch(current, {
    maintenanceMode: given.maintenance,
    maintenanceTitle: given.titre,
    maintenanceMessage: given.message,
    iosMinVersion: given.ios_minimale,
    iosLatestVersion: given.ios_derniere,
    androidMinVersion: given.android_minimale,
    androidLatestVersion: given.android_derniere,
  });
  const show = (v: string | boolean | null) =>
    v === null ? 'aucune' : v === true ? 'oui' : v === false ? 'non' : v;
  const changes = (Object.keys(CONFIG_LABELS) as (keyof typeof CONFIG_LABELS)[])
    .filter((key) => current[key] !== next[key])
    .map((key) => [CONFIG_LABELS[key], `${show(current[key])} → ${show(next[key])}`] as const);
  if (changes.length === 0)
    throw new ToolError('Rien à changer : ces réglages sont déjà en place.');
  const blocks =
    (next.maintenanceMode && !current.maintenanceMode) ||
    next.iosMinVersion !== current.iosMinVersion ||
    next.androidMinVersion !== current.androidMinVersion;
  return { next, changes, blocks };
}

const reglerApp = defineTool({
  name: 'regler_app',
  title: 'Régler la maintenance et les versions de l’app',
  description:
    'Met l’app en maintenance ou l’en sort, et change les versions demandées. Une version minimale trop haute bloque tout le monde.',
  level: 'click',
  input: configInput,
  covers: ['config/mobile/actions.ts#updateMobileConfig'],
  async preview(args) {
    const { changes, blocks } = await configPlan(args);
    return {
      title: 'Changer les réglages de l’app mobile',
      lines: changes,
      warning: blocks ? 'Ce réglage peut empêcher des membres d’ouvrir l’app.' : undefined,
    };
  },
  async run(args) {
    const { next, changes } = await configPlan(args);
    must(await updateMobileConfig(next));
    return {
      text: `Réglages de l’app changés\n${list(changes, ([label, value]) => `${label} : ${value}`)}`,
      details: { changements: changes.map(([label]) => label) },
    };
  },
});

export const APP_TOOLS: readonly ToolDef[] = [reglagesApp, interrupteur, reglerApp];
