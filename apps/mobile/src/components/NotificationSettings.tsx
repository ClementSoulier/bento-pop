import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTradesOpen } from '@/components/collection/use-collection';
import { useStreakEnabled } from '@/components/streak/use-streak';
import { List, ListRow, type IconName } from '@/design';
import {
  LINE_SETTING,
  LINE_TEXT,
  NO_CHANNEL_BLOCKS,
  type NotificationLine,
  type NotificationSection,
  notificationSection,
} from '@/lib/push';
import { notificationPromise } from '@/lib/notification-ask';
import {
  enableNotifications,
  openNotificationSettings,
  readChannelBlocks,
  readDeviceSettings,
  readPermission,
  writeDeviceSetting,
} from '@/lib/push-runtime';
import { useToast } from '@/state/toast';

/** Ce qu'Android dit d'un type coupé dans ses réglages, sous son interrupteur. */
const CUT_BY_ANDROID = 'Coupé dans les réglages d’Android.';

/** L'icône de chaque ligne, celles du 34 pour les deux premières. */
const LINE_ICON: Record<NotificationLine, IconName> = {
  items: 'check-circle',
  editions: 'sparkle',
  followers: 'user-plus',
  likes: 'heart',
  comments: 'chat-circle',
  following: 'users-three',
  achievements: 'medal',
  trades: 'arrows-left-right',
  streak: 'bowl-steam',
};

/**
 * La section « Notifications » des réglages. Chantier 17, lot 4, §5.4.
 *
 * Un interrupteur par sorte, réglé sur ce téléphone (D8) : « Mes items » et
 * « Les éditions » depuis le 17, « Abonnés », « J’aime », « Commentaires » et
 * « Comptes suivis » depuis le 40 (D3), « Succès » depuis le 42 (D2), chacun
 * ne coupant que la sienne (D26 du 40). « Succès » ne se montre que si la
 * base le connaît (D12 du 42), « Échanges » que si l'échange est ouvert (T9 du
 * 47), « Ma série » que si elle est allumée (59). Couper un type dans l'app ne retire pas l'autorisation du système, et
 * l'inverse non plus : la section dit lequel des deux bloque, plutôt que de
 * montrer des interrupteurs qui ne serviraient à rien.
 *
 * Depuis le chantier 34 (`g01`, lot 3), une `List` du design : les
 * interrupteurs en `ListRow`, « Réglé sur ce téléphone. » en pied. Les états que
 * la maquette ne dessine pas (D8) gardent leurs textes : « Activer les
 * notifications », « Ouvrir les réglages », qui sort de l'app, la phrase d'un
 * téléphone qui ne peut pas en recevoir, la note d'un type coupé par Android.
 */
export function NotificationSettings() {
  const [section, setSection] = useState<NotificationSection | null>(null);
  const [busy, setBusy] = useState(false);
  const showToast = useToast((s) => s.show);
  const tradesOpen = useTradesOpen();
  const streakOpen = useStreakEnabled();

  const load = useCallback(async () => {
    try {
      const permission = await readPermission();
      const [device, channels] = await Promise.all([
        permission.granted ? readDeviceSettings().catch(() => null) : Promise.resolve(null),
        readChannelBlocks().catch(() => NO_CHANNEL_BLOCKS),
      ]);
      setSection(notificationSection({ permission, device, channels, tradesOpen, streakOpen }));
    } catch (e) {
      console.warn('[profil] notifications', e);
      setSection({ state: 'unavailable' });
    }
  }, [tradesOpen, streakOpen]);

  // À chaque passage sur l'onglet, et au retour des réglages du téléphone,
  // où tout a pu changer.
  useFocusEffect(
    useCallback(() => {
      void load();
      const abonnement = AppState.addEventListener('change', (etat) => {
        if (etat === 'active') void load();
      });
      return () => abonnement.remove();
    }, [load]),
  );

  const toggle = async (line: NotificationLine, on: boolean) => {
    if (section?.state !== 'ready' || busy) return;
    const avant = section;
    // Tout de suite à l'écran, rendu si l'écriture échoue.
    setSection({ ...section, [line]: { ...section[line], on } });
    setBusy(true);
    try {
      await writeDeviceSetting(LINE_SETTING[line], on);
    } catch (e) {
      console.warn('[profil] réglage des notifications', e);
      setSection(avant);
      showToast("Le réglage n'a pas été enregistré. Réessaie.", { variant: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const enable = async () => {
    setBusy(true);
    try {
      await enableNotifications();
      await load();
    } finally {
      setBusy(false);
    }
  };

  // Tant que la lecture n'a pas répondu, rien : un état deviné clignoterait
  // d'un écran à l'autre.
  if (section === null) return null;

  if (section.state === 'ready') {
    const cut = section.lines.some((line) => section[line].blockedBySystem);
    return (
      <List header="Notifications" footer="Réglé sur ce téléphone.">
        {section.lines.map((line) => (
          <ListRow
            key={line}
            icon={LINE_ICON[line]}
            title={LINE_TEXT[line].title}
            subtitle={LINE_TEXT[line].help}
            note={section[line].blockedBySystem ? CUT_BY_ANDROID : undefined}
            trailing="switch"
            checked={section[line].on}
            onValueChange={(on) => void toggle(line, on)}
            disabled={busy}
          />
        ))}
        {cut ? (
          <ListRow
            icon="gear-six"
            title="Ouvrir les réglages"
            trailing="external"
            onPress={openNotificationSettings}
          />
        ) : null}
      </List>
    );
  }

  if (section.state === 'ask') {
    return (
      <List
        header="Notifications"
        footer={`${notificationPromise(streakOpen)} Tu coupes ensuite ce que tu veux.`}
      >
        <ListRow
          icon="bell"
          title={busy ? 'Un instant…' : 'Activer les notifications'}
          trailing={busy ? 'spinner' : 'chevron'}
          onPress={busy ? undefined : () => void enable()}
        />
      </List>
    );
  }

  if (section.state === 'blocked') {
    return (
      <List
        header="Notifications"
        footer="Les notifications sont coupées dans les réglages du téléphone."
      >
        <ListRow
          icon="gear-six"
          title="Ouvrir les réglages"
          trailing="external"
          onPress={openNotificationSettings}
        />
      </List>
    );
  }

  return (
    <List header="Notifications">
      <ListRow
        icon="bell"
        title="Ce téléphone ne peut pas recevoir de notifications pour l’instant."
        trailing="none"
      />
    </List>
  );
}
