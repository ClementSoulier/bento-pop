import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { MobileConfigClient, type MobileConfigRow } from './MobileConfigClient';
import { QuizSwitch } from './QuizSwitch';
import { StreakSwitch } from './StreakSwitch';
import { requireAdmin } from '@/lib/auth';
import { QuizNotMigrated, loadBoard, loadQuizEnabled } from '@/lib/quiz-data';
import { loadStreakEnabled } from '@/lib/streaks';
import type { MobileClient } from '@/lib/collection';

export const dynamic = 'force-dynamic';

const FALLBACK: MobileConfigRow = {
  maintenanceMode: false,
  maintenanceTitle: 'On revient vite',
  maintenanceMessage: 'Mon Bento Pop est en maintenance, on revient dans quelques minutes.',
  iosMinVersion: '0.0.1',
  iosLatestVersion: '0.0.1',
  androidMinVersion: null,
  androidLatestVersion: null,
};

export default async function MobileConfigPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Configuration · App mobile" title="App mobile">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Le projet Supabase <strong>mobile</strong> n&apos;est pas configuré. Renseigne{' '}
          <code className="font-mono">MOBILE_SUPABASE_URL</code> et{' '}
          <code className="font-mono">MOBILE_SUPABASE_SERVICE_ROLE_KEY</code> dans{' '}
          <code className="font-mono">apps/admin/.env</code>.
        </div>
      </PageShell>
    );
  }

  const [quiz, streak] = await Promise.all([loadQuizSwitch(mobile), loadStreakEnabled(mobile)]);
  const { data } = await mobile
    .from('app_config')
    .select(
      'maintenance_mode, maintenance_title, maintenance_message, ios_min_version, ios_latest_version, android_min_version, android_latest_version',
    )
    .eq('id', 1)
    .maybeSingle();

  const config: MobileConfigRow = data
    ? {
        maintenanceMode: data.maintenance_mode,
        maintenanceTitle: data.maintenance_title,
        maintenanceMessage: data.maintenance_message,
        iosMinVersion: data.ios_min_version,
        iosLatestVersion: data.ios_latest_version,
        androidMinVersion: data.android_min_version,
        androidLatestVersion: data.android_latest_version,
      }
    : FALLBACK;

  return (
    <PageShell crumbs="Configuration · App mobile" title="App mobile">
      <div className="flex flex-col gap-6">
        <QuizSwitch enabled={quiz.enabled} openThemes={quiz.openThemes} />
        <StreakSwitch enabled={streak} quizEnabled={quiz.enabled === true} />
        <MobileConfigClient config={config} />
      </div>
    </PageShell>
  );
}

/**
 * L'interrupteur des quiz (58, D19). Il attend la migration de leurs étapes (65) :
 * allumés avant elle, ils se joueraient sur des tirages au hasard.
 */
async function loadQuizSwitch(mobile: MobileClient) {
  try {
    const [enabled, { themes }] = await Promise.all([loadQuizEnabled(mobile), loadBoard(mobile)]);
    return { enabled, openThemes: themes.filter((t) => t.open).length };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return { enabled: null, openThemes: 0 };
  }
}
