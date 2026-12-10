import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/AdminDashboard';
import { EVENT_CONFIG } from '@/config/event';
import { isExcoAuthenticated } from '@/lib/excoAuth';

export const metadata: Metadata = {
  title: `Exco Admin — ${EVENT_CONFIG.shortOrg} Award Night`,
  description: `Registration totals, check-in stats, and contestant leaderboard for ${EVENT_CONFIG.shortOrg} Award Night.`,
};

async function AdminGateLoader() {
  const authenticated = await isExcoAuthenticated();
  return <AdminDashboard initialAuthenticated={authenticated} />;
}

export default function AdminPage() {
  return (
    <div className="app-shell">
      <main>
        <Suspense
          fallback={
            <div style={{ paddingTop: 48, color: '#cbbba4', textAlign: 'center' }}>
              Loading admin dashboard…
            </div>
          }
        >
          <AdminGateLoader />
        </Suspense>
      </main>
    </div>
  );
}
