import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { MobileConfigClient } from './MobileConfigClient';
import { loadMobileConfig } from './load';
import { QuizSwitch } from './QuizSwitch';
import { QuizWorksSwitch } from './QuizWorksSwitch';
import { StreakSwitch } from './StreakSwitch';
import { requireAdmin } from '@/lib/auth';
import {
  QuizNotMigrated,
  loadBoard,
  loadQuizEnabled,
  loadQuizWorks,
  loadQuizWorksEnabled,
} from '@/lib/quiz-data';
import { loadStreakEnabled } from '@/lib/streaks';
import type { MobileClient } from '@/lib/collection';

export const dynamic = 'force-dynamic';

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

  const [quiz, works, streak, config] = await Promise.all([
    loadQuizSwitch(mobile),
    loadWorksSwitch(mobile),
    loadStreakEnabled(mobile),
    loadMobileConfig(mobile),
  ]);

  return (
    <PageShell crumbs="Configuration · App mobile" title="App mobile">
      <div className="flex flex-col gap-6">
        <QuizSwitch enabled={quiz.enabled} openThemes={quiz.openThemes} />
        <QuizWorksSwitch
          enabled={works.enabled}
          quizEnabled={quiz.enabled === true}
          playable={works.playable}
        />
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

/** L'interrupteur des œuvres (60, D14), et combien l'app en montrera. */
async function loadWorksSwitch(mobile: MobileClient) {
  try {
    const [enabled, { works }] = await Promise.all([
      loadQuizWorksEnabled(mobile),
      loadQuizWorks(mobile),
    ]);
    return { enabled, playable: works.filter((w) => !w.hidden_at && w.steps > 0).length };
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return { enabled: null, playable: 0 };
  }
}
