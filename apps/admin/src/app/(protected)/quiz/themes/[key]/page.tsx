import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { QuizNotMigrated, loadFigures, loadTheme } from '@/lib/quiz-data';
import { createMobileClient } from '@/lib/supabase/mobile';
import { QuizShell, QuizUnavailable, StepsSoon } from '../../QuizShell';
import { ThemeClient } from './ThemeClient';

export const dynamic = 'force-dynamic';

/** Un thème et ses étapes, niveau par niveau. Chantier 65, §5.2. */
export default async function ThemePage({ params }: { params: Promise<{ key: string }> }) {
  await requireAdmin();
  const { key } = await params;
  const mobile = createMobileClient();
  if (!mobile) return <QuizUnavailable reason="config" />;

  let figures;
  try {
    figures = await loadFigures(mobile);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return <QuizUnavailable reason="migration" />;
  }

  let theme;
  try {
    theme = await loadTheme(mobile, key);
  } catch (error) {
    if (!(error instanceof QuizNotMigrated)) throw error;
    return (
      <QuizShell current="themes" figures={figures}>
        <StepsSoon />
      </QuizShell>
    );
  }
  if (!theme) notFound();

  return (
    <QuizShell current="themes" figures={figures}>
      <ThemeClient theme={theme} now={new Date().toISOString()} />
    </QuizShell>
  );
}
