import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SiteNav } from '@/components/SiteNav';
import { TicketViewClient } from '@/components/TicketViewClient';
import { EVENT_CONFIG } from '@/config/event';

export const metadata: Metadata = {
  title: `Your Ticket — ${EVENT_CONFIG.shortOrg} Award Night`,
  description: `View or download your free QR digital pass for ${EVENT_CONFIG.shortOrg} Award Night (${EVENT_CONFIG.dateLabel}).`,
};

export default function TicketPage() {
  return (
    <div className="app-shell app-shell--narrow">
      <SiteNav activePath="/ticket" variant="public" />
      <main>
        <Suspense
          fallback={
            <div style={{ paddingTop: 28, color: '#cbbba4', textAlign: 'center' }}>
              Loading ticket view…
            </div>
          }
        >
          <TicketViewClient />
        </Suspense>
      </main>
    </div>
  );
}
