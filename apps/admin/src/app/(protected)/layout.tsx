import { requireAdmin } from '@/lib/auth';
import { NavDrawerProvider } from '@/components/AppShell/NavDrawer';
import { Sidebar } from '@/components/AppShell/Sidebar';
import { loadMenuCounts } from './menu';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();

  return (
    <NavDrawerProvider>
      <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr] print:block">
        <Sidebar
          user={{ email: session.email, role: session.role }}
          siteUrl={process.env.LANDING_URL || undefined}
          badges={await loadMenuCounts()}
        />
        <div className="flex min-w-0 flex-col">{children}</div>
      </div>
    </NavDrawerProvider>
  );
}
