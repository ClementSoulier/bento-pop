import 'server-only';
import type { MobileClient } from '@/lib/catalogue-types';
import type { MobileConfigRow } from './MobileConfigClient';

const FALLBACK: MobileConfigRow = {
  maintenanceMode: false,
  maintenanceTitle: 'On revient vite',
  maintenanceMessage: 'Mon Bento Pop est en maintenance, on revient dans quelques minutes.',
  iosMinVersion: '0.0.1',
  iosLatestVersion: '0.0.1',
  androidMinVersion: null,
  androidLatestVersion: null,
};

/** La maintenance et les versions de l'app, pour l'écran et pour les outils de Claude. */
export async function loadMobileConfig(mobile: MobileClient): Promise<MobileConfigRow> {
  const { data } = await mobile
    .from('app_config')
    .select(
      'maintenance_mode, maintenance_title, maintenance_message, ios_min_version, ios_latest_version, android_min_version, android_latest_version',
    )
    .eq('id', 1)
    .maybeSingle();
  if (!data) return FALLBACK;
  return {
    maintenanceMode: data.maintenance_mode,
    maintenanceTitle: data.maintenance_title,
    maintenanceMessage: data.maintenance_message,
    iosMinVersion: data.ios_min_version,
    iosLatestVersion: data.ios_latest_version,
    androidMinVersion: data.android_min_version,
    androidLatestVersion: data.android_latest_version,
  };
}
