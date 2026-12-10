import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CheckInScanner } from '@/components/CheckInScanner';
import { EVENT_CONFIG } from '@/config/event';
import { isExcoAuthenticated } from '@/lib/excoAuth';

export const metadata: Metadata = {
  title: `Exco Check-In — ${EVENT_CONFIG.shortOrg} Award Night`,
  description: `Exco QR gate scanner for ${EVENT_CONFIG.shortOrg} Award Night.`,
};

async function CheckInGateLoader() {
  const authenticated = await isExcoAuthenticated();
  return <CheckInScanner initialAuthenticated={authenticated} />;
}

export default function CheckInPage() {
  return (
    <div className="app-shell app-shell--narrow">
      <main>
        <Suspense
          fallback={
            <div style={{ paddingTop: 48, color: '#cbbba4', textAlign: 'center' }}>
              Loading gate scanner…
            </div>
          }
        >
          <CheckInGateLoader />
        </Suspense>
      </main>
    </div>
  );
}
