import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { List, ListRow } from '@/design';
import { type DeviceSettings, type NotificationSection, notificationSection } from '@/lib/push';
import {
  enablePushFromProfile,
  openNotificationSettings,
  readChannelBlocks,
  readDeviceSettings,
  readPermission,
  writeDeviceSetting,
} from '@/lib/push-runtime';
import { useToast } from '@/state/toast';

/** Ce qu'Android dit d'un type coupé dans ses réglages, sous son interrupteur. */
const CUT_BY_ANDROID = 'Coupé dans les réglages d’Android.';

/**
 * La section « Notifications » des réglages. Chantier 17, lot 4, §5.4.
 *
 * Deux interrupteurs, « Mes items » et « Les éditions », réglés sur ce
 * téléphone (D8). Couper un type dans l'app ne retire pas l'autorisation du
 * système, et l'inverse non plus : la section dit lequel des deux bloque,
 * plutôt que de montrer deux interrupteurs qui ne serviraient à rien.
 *
 * Depuis le chantier 34 (`g01`, lot 3), une `List` du design : les deux
 * interrupteurs en `ListRow`, « Réglé sur ce téléphone. » en pied. Les états que
 * la maquette ne dessine pas (D8) gardent leurs textes : « Activer les
 * notifications », « Ouvrir les réglages », qui sort de l'app, la phrase d'un
 * téléphone qui ne peut pas en recevoir, la note d'un type coupé par Android.
 */
export function NotificationSettings() {
  const [section, setSection] = useState<NotificationSection | null>(null);
  const [busy, setBusy] = useState(false);
  const showToast = useToast((s) => s.show);

  const load = useCallback(async () => {
    try {
      const permission = await readPermission();
      const [device, channels] = await Promise.all([
        permission.granted ? readDeviceSettings().catch(() => null) : Promise.resolve(null),
        readChannelBlocks().catch(() => ({ items: false, editions: false })),
      ]);
      setSection(notificationSection({ permission, device, channels }));
    } catch (e) {
      console.warn('[profil] notifications', e);
      setSection({ state: 'unavailable' });
    }
  }, []);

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

  const toggle = async (setting: keyof DeviceSettings, on: boolean) => {
    if (section?.state !== 'ready' || busy) return;
    const avant = section;
    // Tout de suite à l'écran, rendu si l'écriture échoue.
    setSection(
      setting === 'transactional'
        ? { ...section, items: { ...section.items, on } }
        : { ...section, editions: { ...section.editions, on } },
    );
    setBusy(true);
    try {
      await writeDeviceSetting(setting, on);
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
      await enablePushFromProfile();
      await load();
    } finally {
      setBusy(false);
    }
  };

  // Tant que la lecture n'a pas répondu, rien : un état deviné clignoterait
  // d'un écran à l'autre.
  if (section === null) return null;

  if (section.state === 'ready') {
    const cut = section.items.blockedBySystem || section.editions.blockedBySystem;
    return (
      <List header="Notifications" footer="Réglé sur ce téléphone.">
        <ListRow
          icon="check-circle"
          title="Mes items"
          subtitle="Quand l’équipe valide ou refuse ce que tu proposes."
          note={section.items.blockedBySystem ? CUT_BY_ANDROID : undefined}
          trailing="switch"
          checked={section.items.on}
          onValueChange={(on) => void toggle('transactional', on)}
          disabled={busy}
        />
        <ListRow
          icon="sparkle"
          title="Les éditions"
          // « 18 h » d'un bloc : au-delà de 200 % au SE, « h. » passait seul à la ligne.
          subtitle={'Quand une nouvelle édition sort, le jeudi à 18 h.'}
          note={section.editions.blockedBySystem ? CUT_BY_ANDROID : undefined}
          trailing="switch"
          checked={section.editions.on}
          onValueChange={(on) => void toggle('editorial', on)}
          disabled={busy}
        />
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
      <List header="Notifications" footer="Les notifications sont éteintes sur ce téléphone.">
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
