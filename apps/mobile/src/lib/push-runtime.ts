import * as Notifications from 'expo-notifications';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Linking, Platform, type AppStateStatus } from 'react-native';
import { coveringLayers } from '@/design';
import { useAppStatus } from '@/state/app-status';
import { ask, useAsk, type AskAnswer } from '@/state/ask';
import { useInAppNotice } from '@/state/in-app-notice';
import { supabase } from '@/supabase/client';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { foregroundBehavior, showsInApp } from './in-app-notice';
import {
  LINE_TEXT,
  NOTIFICATION_LINES,
  NO_CHANNEL_BLOCKS,
  apnsSandboxOverride,
  coalescePushRefresh,
  isSocialTarget,
  pushTargetFromData,
  refreshPushRegistration,
  type ChannelBlocks,
  type DeviceSettings,
  type NotificationLine,
  type PushPermission,
  type PushPlatform,
  type PushRegistrationDeps,
  type PushRegistrationMemory,
  type PushRegistrationOutcome,
  type PushTarget,
} from './push';
import { markCelebrated, wasCelebrated } from './achievement-celebrated-store';
import { isCollectionNativeVersion } from './collection';
import {
  NOTIFICATIONS_FAILED,
  NOTIFICATIONS_ON,
  isAskedSetting,
  mayAskNotifications,
  notificationAsk,
  parseAskMemory,
  postponedAsk,
  settingsToTurnOn,
  switchedByHand,
  type AskMemory,
  type NotificationAsk,
  type NotificationMoment,
} from './notification-ask';
import { selectDeviceSettings } from './push-settings';
import { withTimeout } from './with-timeout';
import {
  REMINDER_TITLE,
  nextReminderDate,
  reminderBody,
  reminderIdentifier,
  reminderKeyFromIdentifier,
  remindersToCancel,
} from './ready-reminder';

/** Le canal Android des rappels, chantier 8. */
const REMINDER_CHANNEL = 'reminders';

/**
 * Les canaux nommés comme leur ligne des réglages : les sortes sociales du
 * chantier 40 (D6), et les succès du 42 (§8.1), canal `achievements` où le
 * back-office les envoie. Les échanges du 47 (T9), seulement dans une app qui
 * les montre : avant la 2.5, aucun push n'y part, et Android afficherait un
 * réglage que rien n'explique.
 */
const LINE_CHANNELS: readonly NotificationLine[] = [
  'followers',
  'likes',
  'comments',
  'following',
  'achievements',
  ...(__DEV__ || isCollectionNativeVersion(Application.nativeApplicationVersion)
    ? (['trades'] as const)
    : []),
];

/**
 * Notifications push, le branchement sur `expo-notifications` et Supabase.
 * Chantier 17, lot 2. Toute la décision est dans `push.ts`, testée.
 *
 * Deux entrées, et aucune ne bloque ni ne lève :
 *
 * - `startPushRegistration`, au démarrage : réenregistre l'appareil à chaque
 *   ouverture et à chaque retour au premier plan, **sans jamais rien
 *   demander** ;
 * - `offerNotifications`, aux moments forts (chantier 63) : la feuille de l'app,
 *   puis la boîte du système sur « Activer » seulement (D14).
 *
 * Le lot 4 ajoute la bannière au premier plan (D23), le tap qui ouvre le bon
 * écran (`startPushResponses`), et les réglages de l'appareil pour le profil. Le
 * chantier 34 remplace la bannière par la notification de l'app (D6).
 */

const platform: PushPlatform = Platform.OS === 'ios' ? 'ios' : 'android';

let memory: PushRegistrationMemory = null;
let appStateListener: ReturnType<typeof AppState.addEventListener> | null = null;

/**
 * Un canal par régime (§1.4), pour qu'Android laisse couper l'un sans l'autre
 * depuis ses propres réglages. Il doit exister avant la demande
 * d'autorisation, à partir d'Android 13. Depuis le chantier 40, un par sorte
 * sociale aussi (D6), nommé et décrit comme sa ligne des réglages ; depuis le
 * 42, celui des succès. Un canal se crée au démarrage : la mise à jour à
 * distance l'apporte sans rien de natif.
 */
async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('items', {
    name: 'Mes items',
    description: "Quand l'équipe valide, fusionne ou refuse un item que tu as proposé.",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync('editions', {
    name: 'Les éditions',
    description: 'Quand une nouvelle édition sort.',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  for (const line of LINE_CHANNELS) {
    await Notifications.setNotificationChannelAsync(line, {
      name: LINE_TEXT[line].title,
      description: LINE_TEXT[line].help,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  // Chantier 8, D12 : le rappel qu'on a demandé, sur son propre canal, pour
  // qu'Android le laisse couper seul.
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Rappels',
    description: 'Quand tu as demandé qu’on te rappelle un bento prêt à publier.',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/**
 * Le canal du rappel de la série (chantier 59), créé quand on l'accepte : avant, les
 * réglages d'Android montreraient une ligne que rien n'explique.
 */
async function ensureStreakChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('streak', {
    name: LINE_TEXT.streak.title,
    description: LINE_TEXT.streak.help,
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function readPermission(): Promise<PushPermission> {
  // Un navigateur n'en reçoit aucune (chantier 51) : rien ne se demande, et
  // rien ne s'enregistre, sous une plateforme qui ne serait pas la bonne.
  if (Platform.OS === 'web') return { granted: false, canAskAgain: false };
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  return { granted, canAskAgain };
}

function easProjectId(): string {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  const id = extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!id) throw new Error('Identifiant de projet EAS introuvable dans la configuration.');
  return id;
}

/** L'environnement d'APNs du profil embarqué : `null` sans profil, `undefined` hors iOS ou s'il ne se lit pas. */
async function iosProfileEnvironment(): Promise<string | null | undefined> {
  if (Platform.OS !== 'ios') return undefined;
  try {
    return await Application.getIosPushNotificationServiceEnvironmentAsync();
  } catch {
    return undefined;
  }
}

const deps: PushRegistrationDeps = {
  platform,
  userId: () => useSession.getState().user?.id ?? null,
  permission: readPermission,
  expoToken: async () => {
    const { data } = await Notifications.getExpoPushTokenAsync({
      projectId: easProjectId(),
      // Lot 5b : au simulateur, le bac à sable d'APNs, cf. `apnsSandboxOverride`.
      development: apnsSandboxOverride({
        platform,
        dev: __DEV__,
        profileEnvironment: await iosProfileEnvironment(),
      }),
    });
    return data;
  },
  register: async (token, p) => {
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: p,
    });
    if (error) throw error;
  },
  now: () => Date.now(),
};

const refresh = coalescePushRefresh(async (force) => {
  const result = await refreshPushRegistration(deps, memory, { force });
  memory = result.memory;
  if (result.outcome.state === 'failed') {
    // Journal seulement : l'app fonctionne exactement pareil sans
    // notification (§2, critère 7), rien ne s'affiche.
    console.warn(
      `[push] enregistrement impossible, étape ${result.outcome.step}`,
      result.outcome.error,
    );
  }
  return result.outcome;
});

/**
 * Réenregistre l'appareil si l'autorisation est accordée. Ne demande rien.
 * Une seule tentative à la fois, cf. `coalescePushRefresh`.
 */
export function refreshPush(force = false): Promise<PushRegistrationOutcome> {
  return refresh(force);
}

/**
 * Au démarrage, une fois la session posée. Idempotent : le suivi du premier
 * plan ne s'attache qu'une fois.
 */
export function startPushRegistration(): void {
  handleForegroundNotifications();
  ensureAndroidChannels().catch((err) => console.warn('[push] canaux Android', err));
  void refreshPush();

  if (!appStateListener) {
    appStateListener = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'active') void refreshPush();
    });
  }
}

// ─── Chantier 63 : une seule demande, qui allume tout ────────────────────

const askMemoryKey = (userId: string) => `bp_notification_ask:${userId}`;

async function readAskMemory(userId: string): Promise<AskMemory> {
  return parseAskMemory(await AsyncStorage.getItem(askMemoryKey(userId)).catch(() => null));
}

async function updateAskMemory(change: (memory: AskMemory) => AskMemory): Promise<void> {
  const userId = useSession.getState().user?.id;
  if (!userId) return;
  const next = change(await readAskMemory(userId));
  await AsyncStorage.setItem(askMemoryKey(userId), JSON.stringify(next)).catch(() => {});
}

/** La série demande les quiz, comme `useStreakEnabled`. */
function streakOpen(): boolean {
  const { config } = useAppStatus.getState();
  return (config?.streakEnabled && config.quizEnabled) ?? false;
}

/** La boîte du système est ouverte, ou l'appareil s'enregistre : rien d'autre ne se demande. */
let enabling = false;

/**
 * La demande à montrer à ce moment, ou `null` s'il n'y a rien à demander : déjà allumées,
 * refusées pour de bon, « Plus tard » il y a moins de trois jours, ou une autre question
 * déjà posée. Ne lève jamais.
 */
export async function notificationOffer(
  moment: NotificationMoment,
  item?: string,
): Promise<NotificationAsk | null> {
  const userId = useSession.getState().user?.id;
  if (Platform.OS === 'web' || !userId) return null;
  try {
    const permission = await readPermission();
    const [memory, device] = await Promise.all([
      readAskMemory(userId),
      permission.granted ? readDeviceSettings().catch(() => null) : null,
    ]);
    const open = streakOpen();
    const input = { moment, memory, permission, device, streakOpen: open, now: Date.now() };
    if (!mayAskNotifications(input)) return null;
    if (enabling || useAsk.getState().queue.length > 0) return null;
    return notificationAsk({ moment, item, streakOpen: open, granted: permission.granted });
  } catch (err) {
    console.warn('[push] demande', err);
    return null;
  }
}

/** La réponse à la demande : tout s'allume, ou elle reviendra. Ne lève jamais. */
export async function answerNotificationOffer(answer: AskAnswer): Promise<void> {
  if (answer === 'primary') await enableNotifications();
  else await updateAskMemory((memory) => postponedAsk(memory, Date.now()));
}

/**
 * La demande à un moment fort : le bento complet, un item proposé, un bento publié, une
 * édition rejointe, un quiz fini. Elle attend son tour dans la file de l'app, hors d'une
 * partie ou d'une recherche, cf. `askVisible`. Ne lève jamais.
 */
export async function offerNotifications(moment: NotificationMoment, item?: string): Promise<void> {
  const offer = await notificationOffer(moment, item);
  if (!offer) return;
  await answerNotificationOffer(await ask({ key: 'notifications', ...offer }));
}

/** Au-delà, un réseau qui ne répond pas est une panne : on le dit. */
const ENABLE_TIMEOUT_MS = 10_000;

/**
 * « Activer » : la boîte du système si elle manque, l'enregistrement de l'appareil, et ce
 * qu'il n'allume pas seul (§2). Une panne se dit et ne compte pas comme une réponse. Rend
 * l'autorisation du système. Ne lève jamais.
 */
export async function enableNotifications(): Promise<boolean> {
  if (enabling) return false;
  enabling = true;
  try {
    const { granted } = await readPermission();
    if (!granted && !(await requestPermission())) {
      await updateAskMemory((memory) => postponedAsk(memory, Date.now()));
      return false;
    }
    const turnOn = async () => {
      await refreshPush(true);
      const userId = useSession.getState().user?.id;
      if (!memory || !userId) return false;
      const settings = settingsToTurnOn(await readAskMemory(userId), streakOpen());
      await patchDevice(Object.fromEntries(settings.map((setting) => [setting, true])));
      return true;
    };
    const done = await withTimeout(turnOn(), ENABLE_TIMEOUT_MS, false);
    useToast.getState().show(done ? NOTIFICATIONS_ON : NOTIFICATIONS_FAILED, {
      variant: done ? 'success' : 'danger',
    });
    return true;
  } catch (err) {
    console.warn('[push] activation', err);
    useToast.getState().show(NOTIFICATIONS_FAILED, { variant: 'danger' });
    return false;
  } finally {
    enabling = false;
  }
}

async function requestPermission(): Promise<boolean> {
  await ensureAndroidChannels();
  const { granted } = await Notifications.requestPermissionsAsync({
    // Pas de pastille sur l'icône : aucune notification ne la tiendrait à jour.
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return granted;
}

// ─── Au premier plan : l'app la montre (D6 du 34, autrefois D23 du 17) ───

let foregroundHandled = false;

/**
 * Une notification reçue pendant qu'on se sert de l'app : l'app la montre
 * elle-même, en `InAppNotice` (chantier 34, D6), et le système ne la montre
 * plus en bannière, ni ne sonne ; elle reste dans son centre. Son toucher mène
 * où mène son tap. Sous une boîte, une feuille, une route en modale ou une page
 * ouverte depuis elle, que l'`InAppNotice` de la racine ne passerait pas, elle
 * reste au système, comme avant (D21). Sans ce gestionnaire, iOS la rangerait sans rien montrer.
 */
function handleForegroundNotifications(): void {
  if (foregroundHandled) return;
  foregroundHandled = true;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const { title, body, data } = notification.request.content;
      // Chantier 42 (b05) : le push d'un succès déjà fêté sur ce téléphone,
      // après le geste qui l'a posé, ne se montre pas une deuxième fois ; il
      // reste au centre de notifications. Montré, il est noté fêté : le
      // geste suivant ne le fête pas après lui.
      const target = pushTargetFromData(data);
      const userId = useSession.getState().user?.id;
      if (target?.kind === 'achievement' && userId) {
        if (await wasCelebrated(userId, target.key)) return foregroundBehavior(true);
        void markCelebrated(userId, [target.key]);
      }
      const inApp = showsInApp(
        { title, body },
        { rootCovered: useInAppNotice.getState().rootCovered, layers: coveringLayers() },
      );
      if (inApp) {
        useInAppNotice.getState().show({
          id: notification.request.identifier,
          title: title ?? '',
          message: body ?? '',
          data,
        });
      }
      return foregroundBehavior(inApp);
    },
  });
}

/**
 * Une notification touchée dans l'app quitte le centre de notifications, comme
 * touchée là. Ne lève jamais.
 */
export function dismissDeliveredNotification(id: string): void {
  if (Platform.OS === 'web') return;
  Notifications.dismissNotificationAsync(id).catch(() => {});
}

// ─── Lot 4 : le tap ──────────────────────────────────────────────────────

let lastHandledResponse: string | null = null;

/**
 * Le tap d'une notification, app ouverte comme au démarrage par elle.
 * `onTarget` ne reçoit qu'une cible vérifiée par `pushTargetFromData`,
 * jamais `data` tel quel.
 */
export function startPushResponses(onTarget: (target: PushTarget) => void): () => void {
  // Pas de notification sur le web, que Metro sert aussi : l'appel y lève.
  if (Platform.OS === 'web') return () => {};
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    const id = response.notification.request.identifier;
    // Un démarrage par la notification la rend deux fois : par la dernière
    // réponse, et par l'écouteur abonné juste après.
    if (id === lastHandledResponse) return;
    lastHandledResponse = id;
    // Le tap sur la notification elle-même, pas sur un bouton qu'elle porterait.
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const target = pushTargetFromData(response.notification.request.content.data);
    if (target) onTarget(target);
    // Sinon un rechargement de l'app rejouerait le même tap.
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  };

  Notifications.getLastNotificationResponseAsync()
    .then(handle)
    .catch((err) => console.warn('[push] dernière réponse', err));
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}

/**
 * Une notification de modération reçue pendant qu'on se sert de l'app. Le
 * composer s'en sert pour relire ses cases : sans cela, la case restait « en
 * attente » sous la bannière qui la disait validée, jusqu'au prochain
 * démarrage. Mesuré à l'émulateur à la recette du lot 5b, le 28 octobre 2026.
 */
export function onItemModeratedReceived(listener: () => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    if (pushTargetFromData(notification.request.content.data)?.kind === 'item') listener();
  });
  return () => subscription.remove();
}

/**
 * Un push social reçu pendant qu'on se sert de l'app (chantier 40, §5.6) :
 * l'onglet Notifs relit sa pastille et sa liste, qui portent le même geste.
 * Un succès aussi, depuis le 42 : Notifs en a la ligne.
 */
export function onSocialPushReceived(listener: () => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    const target = pushTargetFromData(notification.request.content.data);
    if (target && isSocialTarget(target)) listener();
  });
  return () => subscription.remove();
}

/**
 * Un push de succès reçu pendant qu'on se sert de l'app (chantier 42) : ses
 * médailles se relisent, et Notifs, qui en a la ligne, par
 * `onSocialPushReceived`.
 */
export function onAchievementPushReceived(listener: () => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    if (pushTargetFromData(notification.request.content.data)?.kind === 'achievement') listener();
  });
  return () => subscription.remove();
}

/**
 * Un push d'échange reçu pendant qu'on se sert de l'app (chantier 47) : ses
 * échanges et son album se relisent, l'autre vient d'y toucher.
 */
export function onTradePushReceived(listener: () => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    if (pushTargetFromData(notification.request.content.data)?.kind === 'trade') listener();
  });
  return () => subscription.remove();
}

// ─── Lot 4 : les réglages de cet appareil ────────────────────────────────

/**
 * Les réglages de cet appareil (D8, et D3 du 40), ou `null` s'il n'est pas
 * enregistré. Enregistre d'abord si l'autorisation est accordée et que ce
 * n'est pas encore fait.
 */
export async function readDeviceSettings(): Promise<DeviceSettings | null> {
  let token = memory?.token ?? null;
  if (!token) {
    const outcome = await refreshPush();
    token = outcome.state === 'registered' ? outcome.token : (memory?.token ?? null);
  }
  if (!token) return null;
  return selectDeviceSettings(supabase, token);
}

/** Un interrupteur touché à la main : « Activer » n'y reviendra pas (R3 du 63). */
export async function writeDeviceSetting(
  setting: keyof DeviceSettings,
  on: boolean,
): Promise<void> {
  await patchDevice({ [setting]: on });
  if (isAskedSetting(setting)) {
    await updateAskMemory((memory) => switchedByHand(memory, setting, on));
  }
}

/**
 * Règle cet appareil. La base ne laisse écrire que ces colonnes, six depuis le 40, sept
 * depuis le 42, huit depuis le 47, neuf depuis le 59, et seulement sur ses propres
 * appareils.
 */
async function patchDevice(patch: Partial<Record<keyof DeviceSettings, boolean>>): Promise<void> {
  if (Object.keys(patch).length === 0) return;
  const token = memory?.token;
  if (!token) throw new Error('Cet appareil n’est pas enregistré.');
  if (patch.streak) await ensureStreakChannel();
  const { data, error } = await supabase
    .from('push_tokens')
    .update(patch)
    .eq('token', token)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Le réglage n’a pas été enregistré.');
}

/** Android laisse couper un canal depuis ses propres réglages (§1.4). */
export async function readChannelBlocks(): Promise<ChannelBlocks> {
  const blocks = { ...NO_CHANNEL_BLOCKS };
  if (Platform.OS !== 'android') return blocks;
  const channels = await Promise.all(
    NOTIFICATION_LINES.map((line) => Notifications.getNotificationChannelAsync(line)),
  );
  NOTIFICATION_LINES.forEach((line, index) => {
    blocks[line] = channels[index]?.importance === Notifications.AndroidImportance.NONE;
  });
  return blocks;
}

/** Les réglages de l'app dans ceux du téléphone, où se rallument les notifications. */
export function openNotificationSettings(): void {
  Linking.openSettings().catch((err) => console.warn('[push] réglages du téléphone', err));
}

// ─── Chantier 8 : le rappel d'un bento prêt ──────────────────────────────

/**
 * Ce que le rappel doit savoir du bento : sa clé (`draft` ou son
 * identifiant), et de quoi le nommer s'il n'est pas le principal.
 */
export type ReminderTarget = {
  key: string;
  bento: { isPrimary: boolean; name: string } | null;
};

/**
 * Posée au rappel programmé : un seul par bento (D5). Les versions 2.0 y rangeaient aussi
 * « Non merci », qui tient toujours.
 */
const REMINDER_ANSWERED_PREFIX = 'bp_ready_reminder_answered:';

/**
 * Le bento prêt se rappelle le lendemain, sans question, si les notifications sont permises
 * (R6 du 63).
 */
async function scheduleReadyReminder({ key, bento }: ReminderTarget): Promise<void> {
  const marker = `${REMINDER_ANSWERED_PREFIX}${key}`;
  if ((await AsyncStorage.getItem(marker)) !== null) return;
  if (!(await readPermission()).granted) return;
  await ensureAndroidChannels();
  // Un identifiant par bento : reprogrammer remplace, sans doublon.
  await Notifications.scheduleNotificationAsync({
    identifier: reminderIdentifier(key),
    content: {
      title: REMINDER_TITLE,
      body: reminderBody(bento),
      data: { type: 'ready_bento', bento: key },
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: nextReminderDate(new Date()),
      channelId: REMINDER_CHANNEL,
    },
  });
  await AsyncStorage.setItem(marker, new Date().toISOString());
}

/** Le rappel d'un bento, s'il y en a un. Ne lève jamais. */
export async function cancelReadyReminder(key: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(reminderIdentifier(key)).catch(() => {});
}

/**
 * Les rappels, au lancement et à chaque changement du bento édité : ceux qui n'ont plus
 * lieu d'être s'annulent, cf. `remindersToCancel`, et le bento prêt prend le sien. Annulé
 * avant d'avoir sonné, un rappel n'a pas compté : redevenu prêt, le bento en aura un autre.
 * Ne lève jamais.
 */
export async function reconcileReadyReminders({
  ready,
  ...input
}: Omit<Parameters<typeof remindersToCancel>[0], 'scheduledKeys' | 'readyKey'> & {
  ready: ReminderTarget | null;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const scheduledKeys = scheduled.flatMap((n) => {
      const key = reminderKeyFromIdentifier(n.identifier);
      return key ? [key] : [];
    });
    const readyKey = ready?.key ?? null;
    for (const key of remindersToCancel({ ...input, readyKey, scheduledKeys })) {
      await cancelReadyReminder(key);
      await AsyncStorage.removeItem(`${REMINDER_ANSWERED_PREFIX}${key}`);
    }
    if (ready) await scheduleReadyReminder(ready);
  } catch (err) {
    console.warn('[rappel] réconciliation', err);
  }
}

/**
 * Le compte supprimé emporte ses rappels et ses réponses (§5.3) : ses bentos
 * n'existent plus. La réconciliation ne le verrait pas, le compte qui lui
 * succède n'ayant pas de profil, comme un démarrage hors ligne, où elle garde
 * les rappels des bentos en base. Ne lève jamais.
 */
export async function forgetReadyReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      const key = reminderKeyFromIdentifier(n.identifier);
      if (key) await cancelReadyReminder(key);
    }
    const answered = (await AsyncStorage.getAllKeys()).filter((k) =>
      k.startsWith(REMINDER_ANSWERED_PREFIX),
    );
    if (answered.length > 0) await AsyncStorage.multiRemove(answered);
  } catch (err) {
    console.warn('[rappel] oubli', err);
  }
}
