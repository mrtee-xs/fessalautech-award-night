import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { RegisterForm } from '@/components/RegisterForm';
import { SiteNav } from '@/components/SiteNav';
import { EVENT_CONFIG } from '@/config/event';
import {
  getSupabaseAdminClient,
  getSupabasePublicClient,
  isSupabaseAdminConfigured,
} from '@/lib/supabase/server';
import type { Contestant } from '@/types/ticket';
import styles from './page.module.css';

async function fetchActiveContestants(): Promise<Contestant[]> {
  await connection();
  try {
    const supabase = isSupabaseAdminConfigured()
      ? getSupabaseAdminClient()
      : getSupabasePublicClient();

    const { data, error } = await supabase
      .from('fessa_contestants')
      .select('id, name, category, is_active, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error || !data) return [];
    return data as Contestant[];
  } catch {
    return [];
  }
}

async function RegisterSection() {
  const contestants = await fetchActiveContestants();
  return <RegisterForm initialContestants={contestants} />;
}

export default function HomePage() {
  return (
    <div className="app-shell">
      <SiteNav activePath="/" variant="public" />

      <main className={styles.posterMain}>
        <section className={styles.hero} aria-label="FESSA LAUTECH Award Night Poster">
          <p className={styles.orgLine}>
            {EVENT_CONFIG.fullOrg}
            <span className={styles.orgSub}>{EVENT_CONFIG.university}</span>
          </p>

          <div className={styles.stageGrid}>
            <div className={styles.trophyWrap}>
              <Image
                src="/images/award-trophy.jpg"
                alt="FESSA Award Night gold three-star trophy"
                width={600}
                height={800}
                priority
                className={styles.trophyImg}
              />
            </div>

            <div className={styles.titleStack}>
              <span className={styles.presents}>Presents</span>
              <h1 className={styles.displayTitle}>
                FESSA
                <br />
                AWARD
              </h1>
              <span className={styles.scriptLine}>{EVENT_CONFIG.titleScript}</span>
              <span className={styles.afterParty}>{EVENT_CONFIG.subtitle}</span>
            </div>
          </div>

          <div className={styles.entryStrip}>
            <span className={styles.entryBadge}>{EVENT_CONFIG.entryBadge}</span>
            <span className={styles.entryText}>{EVENT_CONFIG.entryPolicy}</span>
          </div>

          <div className={styles.detailsBand}>
            <div className={styles.detailCell}>
              <Calendar size={18} className={styles.detailIcon} />
              <div>
                <span className={styles.detailLabel}>Date</span>
                <span className={styles.detailValue}>{EVENT_CONFIG.dateLabel}</span>
              </div>
            </div>

            <div className={styles.detailCell}>
              <Clock size={18} className={styles.detailIcon} />
              <div>
                <span className={styles.detailLabel}>Red Carpet / Start</span>
                <span className={styles.detailValue}>{EVENT_CONFIG.time}</span>
              </div>
            </div>

            <div className={styles.detailCell}>
              <MapPin size={18} className={styles.detailIcon} />
              <div>
                <span className={styles.detailLabel}>Venue</span>
                <span className={styles.detailValue}>{EVENT_CONFIG.venue}</span>
              </div>
            </div>
          </div>

          <p className={styles.attractions}>
            <strong>Attractions:</strong> {EVENT_CONFIG.attractions.join(' · ')} &amp; many more
          </p>

          <div className={styles.crewRow}>
            <span>
              Hypeman: <b>{EVENT_CONFIG.hypeman}</b>
            </span>
            <span>
              Music Policy: <b>{EVENT_CONFIG.dj}</b>
            </span>
          </div>
        </section>

        <Suspense fallback={<RegisterForm initialContestants={[]} />}>
          <RegisterSection />
        </Suspense>
      </main>

      <footer className={styles.footer}>
        <p className={styles.enquiries}>
          Enquiries: {EVENT_CONFIG.enquiries.join(' · ')} · {EVENT_CONFIG.hashtag}
        </p>
        <div className={styles.excoLinks}>
          <Link href="/ticket">Find Ticket</Link>
          <span aria-hidden="true">·</span>
          <Link href="/checkin" prefetch={false}>
            Exco Check-In
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/admin" prefetch={false}>
            Admin
          </Link>
        </div>
      </footer>
    </div>
  );
}
