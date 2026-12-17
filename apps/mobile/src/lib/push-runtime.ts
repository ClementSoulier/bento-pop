import * as Notifications from 'expo-notifications';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Linking, Platform, type AppStateStatus } from 'react-native';
import { coveringLayers } from '@/design';
import { ask } from '@/state/ask';
import { useInAppNotice } from '@/state/in-app-notice';
import { supabase } from '@/supabase/client';
import { useSession } from '@/state/session';
import { foregroundBehavior, showsInApp } from './in-app-notice';
import {
  EDITORIAL_ASK_ACCEPT,
  EDITORIAL_ASK_DECLINE,
  EDITORIAL_ASK_MESSAGE,
  EDITORIAL_ASK_TITLE,
  LINE_TEXT,
  NOTIFICATION_LINES,
  NO_CHANNEL_BLOCKS,
  PUSH_ASK_ACCEPT,
  PUSH_ASK_LATER,
  PUSH_ASK_MESSAGE,
  apnsSandboxOverride,
  coalescePushRefresh,
  isSocialTarget,
  pushAskTitle,
  pushTargetFromData,
  refreshPushRegistration,
  shouldOfferEditorialAsk,
  shouldOfferPushAsk,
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
import { selectDeviceSettings } from './push-settings';
import { withTimeout } from './with-timeout';
import {
  DRAFT_REMINDER_KEY,
  REMINDER_ASK_ACCEPT,
  REMINDER_ASK_DECLINE,
  REMINDER_ASK_MESSAGE,
  REMINDER_ASK_TITLE,
  REMINDER_TITLE,
  nextReminderDate,
  reminderBody,
  reminderIdentifier,
  reminderKeyFromIdentifier,
  remindersToCancel,
  shouldOfferReminder,
  type ReminderPermission,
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
 * - `offerPushAfterProposal`, juste après une proposition d'item (D5) : la
 *   phrase de l'app, puis la boîte du système sur « Oui » seulement (D14).
 *
 * Le lot 4 ajoute la bannière au premier plan (D23), le tap qui ouvre le bon
 * écran (`startPushResponses`), les réglages de l'appareil pour le profil, et
 * l'accord éditorial après une publication ou une première édition (D20). Le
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

/**
 * Juste après une proposition d'item (D5).
 *
 * Autorisation déjà accordée : l'appareil se réenregistre, rien ne s'affiche.
 * Sinon, si le système peut encore demander, la phrase de l'app d'abord, et la
 * boîte du système sur « Oui » seulement (D14) : iOS ne la montre qu'une fois,
 * un refus par réflexe serait définitif. « Plus tard » ne retient rien, la
 * phrase reviendra à la proposition suivante.
 *
 * La phrase est une demande de la file depuis le chantier 32 (D10, `c05`) :
 * Popy, au-dessus du toast de la proposition. Elle attend que la recherche
 * d'une case soit partie, cf. `askVisible`.
 */
export async function offerPushAfterProposal(itemTitle: string): Promise<void> {
  try {
    await ensureAndroidChannels();
    const permission = await readPermission();
    if (permission.granted) {
      await refreshPush(true);
      return;
    }
    if (!shouldOfferPushAsk(permission)) return;

    const answer = await ask({
      key: 'push-proposal',
      mood: 'content',
      title: pushAskTitle(itemTitle),
      message: PUSH_ASK_MESSAGE,
      primary: PUSH_ASK_ACCEPT,
      secondary: PUSH_ASK_LATER,
    });
    if (answer === 'primary') await acceptPush();
  } catch (err) {
    console.warn('[push] demande après proposition', err);
  }
}

async function acceptPush(): Promise<void> {
  try {
    await requestPermissionAndRegister();
  } catch (err) {
    console.warn('[push] autorisation', err);
  }
}

/** La boîte du système, puis l'enregistrement de l'appareil si elle accorde. */
async function requestPermissionAndRegister(): Promise<boolean> {
  const granted = await requestPermission();
  if (granted) await refreshPush(true);
  return granted;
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

/**
 * Règle un type sur cet appareil. La base ne laisse écrire que ces colonnes,
 * six depuis le 40, sept depuis le 42, huit depuis le 47, neuf depuis le 59, et
 * seulement sur ses propres appareils.
 */
export async function writeDeviceSetting(
  setting: keyof DeviceSettings,
  on: boolean,
): Promise<void> {
  const token = memory?.token;
  if (!token) throw new Error('Cet appareil n’est pas enregistré.');
  if (setting === 'streak' && on) await ensureStreakChannel();
  const patch: Partial<Record<keyof DeviceSettings, boolean>> = { [setting]: on };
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

/**
 * « Activer les notifications », depuis le profil, et « Activer » de la carte
 * de Notifs (D14 du 40) : un geste explicite, la boîte directement.
 */
export async function enablePushFromProfile(): Promise<boolean> {
  try {
    return await requestPermissionAndRegister();
  } catch (err) {
    console.warn('[push] activation depuis le profil', err);
    return false;
  }
}

/** Les réglages de l'app dans ceux du téléphone, où se rallument les notifications. */
export function openNotificationSettings(): void {
  Linking.openSettings().catch((err) => console.warn('[push] réglages du téléphone', err));
}

// ─── Lot 4 : l'accord éditorial (D20) ────────────────────────────────────

/** Posée à la première réponse, oui comme non : la phrase ne revient plus. */
const EDITORIAL_ANSWERED_KEY = 'bp_push_editorial_answered';

/**
 * Juste après une publication, ou en rejoignant une première édition (D20).
 * « On te prévient quand une édition sort ? » : une seule fois par téléphone,
 * puis seul l'interrupteur du profil décide. Ne lève jamais.
 *
 * Une demande de la file depuis le chantier 32 (D10, `u03`). « Oui » et « Non
 * merci » répondent pour de bon ; la feuille fermée sans choisir, par le voile
 * ou le retour, ne répond pas : la question reviendra au moment suivant.
 */
export async function offerEditorialConsent(): Promise<void> {
  try {
    const alreadyAnswered = (await AsyncStorage.getItem(EDITORIAL_ANSWERED_KEY)) !== null;
    if (alreadyAnswered) return;
    const permission = await readPermission();
    const device = permission.granted ? await readDeviceSettings().catch(() => null) : null;
    if (
      !shouldOfferEditorialAsk({
        permission,
        editorialOn: device?.editorial ?? false,
        alreadyAnswered,
      })
    ) {
      return;
    }

    const answer = await ask({
      key: 'editorial',
      mood: 'content',
      title: EDITORIAL_ASK_TITLE,
      message: EDITORIAL_ASK_MESSAGE,
      primary: EDITORIAL_ASK_ACCEPT,
      secondary: EDITORIAL_ASK_DECLINE,
    });
    if (answer === 'primary') await acceptEditorial();
    else if (answer === 'secondary') await rememberEditorialAnswer();
  } catch (err) {
    console.warn('[push] accord éditorial', err);
  }
}

async function rememberEditorialAnswer(): Promise<void> {
  await AsyncStorage.setItem(EDITORIAL_ANSWERED_KEY, new Date().toISOString()).catch(() => {});
}

async function acceptEditorial(): Promise<void> {
  await rememberEditorialAnswer();
  try {
    const { granted } = await readPermission();
    if (!granted && !(await requestPermissionAndRegister())) return;
    if (!memory) await refreshPush(true);
    await writeDeviceSetting('editorial', true);
  } catch (err) {
    console.warn('[push] accord éditorial accepté', err);
  }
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

/** Posée à la réponse, oui comme non : une seule question par bento (D5). */
const REMINDER_ANSWERED_PREFIX = 'bp_ready_reminder_answered:';

async function reminderAnswered(key: string): Promise<boolean> {
  return (
    (await AsyncStorage.getItem(`${REMINDER_ANSWERED_PREFIX}${key}`).catch(() => null)) !== null
  );
}

async function rememberReminderAnswer(key: string): Promise<void> {
  await AsyncStorage.setItem(`${REMINDER_ANSWERED_PREFIX}${key}`, new Date().toISOString()).catch(
    () => {},
  );
}

/**
 * La question et le lien ont-ils lieu d'être pour ce bento ? Lu à chaque
 * passage sur le composer : l'autorisation a pu changer dans les réglages du
 * téléphone. Ne lève jamais : sans réponse, rien ne s'affiche.
 */
export async function readyReminderOffered(key: string | null): Promise<boolean> {
  if (key === null || Platform.OS === 'web') return false;
  try {
    const [answered, permission] = await Promise.all([reminderAnswered(key), readPermission()]);
    return shouldOfferReminder({
      readyKey: key,
      answered,
      permission: permission as ReminderPermission,
    });
  } catch {
    return false;
  }
}

/**
 * La question au départ (D5) : « Ton bento est prêt. On te le rappelle
 * demain s'il n'est pas publié ? ». « Non merci » est retenu pour ce bento ;
 * « Oui » mène à `acceptReadyReminder`. `onAnswer` part à la réponse, oui
 * comme non : le composer y retire son lien, que la question posée par-dessus
 * lui laisserait sinon jusqu'au prochain passage. Ne lève jamais.
 *
 * Une demande de la file depuis le chantier 32 (D10), au gabarit « Demande » du
 * guide, la maquette ne dessinant que son toast (`c08`). Fermée sans choisir,
 * elle ne répond pas : le lien reste, et la question reviendra.
 */
export async function offerReadyReminder(
  target: ReminderTarget,
  onAnswer?: () => void,
): Promise<void> {
  if (!(await readyReminderOffered(target.key))) return;
  const answer = await ask({
    key: `reminder:${target.key}`,
    mood: 'content',
    title: REMINDER_ASK_TITLE,
    message: REMINDER_ASK_MESSAGE,
    primary: REMINDER_ASK_ACCEPT,
    secondary: REMINDER_ASK_DECLINE,
  });
  if (answer === 'dismissed') return;
  onAnswer?.();
  if (answer === 'primary') void acceptReadyReminder(target);
  else void rememberReminderAnswer(target.key);
}

/**
 * « Oui, rappelle-moi », ou le lien « Me le rappeler demain » (D10) : la
 * réponse est retenue, l'autorisation du système demandée si elle manque,
 * puis le rappel programmé. Rend sa date, ou `null` si le système refuse ou
 * que la programmation échoue. Ne lève jamais.
 */
export async function acceptReadyReminder(target: ReminderTarget): Promise<Date | null> {
  await rememberReminderAnswer(target.key);
  try {
    const { granted } = await readPermission();
    if (!granted && !(await requestPermissionAndRegister())) return null;
    await ensureAndroidChannels();
    const date = nextReminderDate(new Date());
    // Un identifiant par bento : reprogrammer remplace, sans doublon.
    await Notifications.scheduleNotificationAsync({
      identifier: reminderIdentifier(target.key),
      content: {
        title: REMINDER_TITLE,
        body: reminderBody(target.bento),
        data: { type: 'ready_bento', bento: target.key },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: REMINDER_CHANNEL,
      },
    });
    return date;
  } catch (err) {
    console.warn('[rappel] programmation', err);
    return null;
  }
}

/** Le rappel d'un bento, s'il y en a un. Ne lève jamais. */
export async function cancelReadyReminder(key: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(reminderIdentifier(key)).catch(() => {});
}

/**
 * Annule les rappels qui n'ont plus lieu d'être, cf. `remindersToCancel` :
 * au lancement, et à chaque changement du bento édité. Le brouillon devenu
 * un bento publié oublie aussi sa réponse : un autre compte, sur ce même
 * téléphone, aura de nouveau la question. Ne lève jamais.
 */
export async function reconcileReadyReminders(
  input: Omit<Parameters<typeof remindersToCancel>[0], 'scheduledKeys'>,
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const scheduledKeys = scheduled.flatMap((n) => {
      const key = reminderKeyFromIdentifier(n.identifier);
      return key ? [key] : [];
    });
    for (const key of remindersToCancel({ ...input, scheduledKeys })) {
      await cancelReadyReminder(key);
      if (key === DRAFT_REMINDER_KEY && input.hasProfile) {
        await AsyncStorage.removeItem(`${REMINDER_ANSWERED_PREFIX}${key}`).catch(() => {});
      }
    }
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

// ─── Chantier 59 : le rappel du soir de la série ─────────────────────────

/** Posée à la réponse, oui comme non : une seule question par compte (D12). */
const streakAnsweredKey = (userId: string) => `bp_streak_reminder_answered:${userId}`;

/**
 * Proposer le rappel du soir ? Une fois par compte, si le système peut l'accorder, et si
 * ce téléphone ne l'a pas déjà. Ne lève jamais : sans réponse, rien ne se demande.
 */
export async function streakReminderAskable(): Promise<boolean> {
  const userId = useSession.getState().user?.id;
  if (Platform.OS === 'web' || !userId) return false;
  try {
    if ((await AsyncStorage.getItem(streakAnsweredKey(userId))) !== null) return false;
    const permission = await readPermission();
    if (!permission.granted) return permission.canAskAgain;
    return (await readDeviceSettings())?.streak === false;
  } catch {
    return false;
  }
}

/** La réponse est retenue : le rappel ne se propose plus, les réglages décident. */
export function rememberStreakReminderAnswer(): void {
  const userId = useSession.getState().user?.id;
  if (!userId) return;
  AsyncStorage.setItem(streakAnsweredKey(userId), new Date().toISOString()).catch(() => {});
}

/** Au-delà, un réseau qui ne répond pas est une panne : on le dit. */
const REMINDER_TIMEOUT_MS = 10_000;

/**
 * « Me le rappeler ». Une panne ne retient pas la réponse : la question reviendra. Ne
 * lève jamais.
 */
export async function acceptStreakReminder(): Promise<'on' | 'refused' | 'failed'> {
  try {
    const { granted } = await readPermission();
    if (!granted && !(await requestPermission())) {
      rememberStreakReminderAnswer();
      return 'refused';
    }
    const register = async () => {
      if (!granted || !memory) await refreshPush(true);
      await writeDeviceSetting('streak', true);
      rememberStreakReminderAnswer();
      return true;
    };
    return (await withTimeout(register(), REMINDER_TIMEOUT_MS, false)) ? 'on' : 'failed';
  } catch (err) {
    console.warn('[serie] rappel', err);
    return 'failed';
  }
}
