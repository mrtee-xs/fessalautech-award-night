'use client';

import Link from 'next/link';
import { LogOut, QrCode, ShieldCheck, Ticket, UserPlus } from 'lucide-react';
import styles from './SiteNav.module.css';

interface SiteNavProps {
  activePath: '/' | '/ticket' | '/checkin' | '/admin';
  variant?: 'public' | 'exco';
  showLogout?: boolean;
  onLogout?: () => void;
}

export function SiteNav({
  activePath,
  variant = 'public',
  showLogout = false,
  onLogout,
}: SiteNavProps) {
  return (
    <header className={styles.nav}>
      <Link href="/" className={styles.brand} aria-label="FESSA LAUTECH Award Night Home">
        <span className={styles.monogram}>FL</span>
        <span className={styles.brandText}>
          <span className={styles.brandOrg}>FESSA LAUTECH</span>
          <span className={styles.brandSub}>Award Night · 19 Dec 2026</span>
        </span>
      </Link>

      <nav className={styles.links} aria-label="Primary navigation">
        {variant === 'public' ? (
          <>
            <Link
              href="/"
              className={`${styles.link} ${activePath === '/' ? styles.linkActive : ''}`}
            >
              <UserPlus size={15} />
              <span>Register</span>
            </Link>
            <Link
              href="/ticket"
              className={`${styles.link} ${activePath === '/ticket' ? styles.linkActive : ''}`}
            >
              <Ticket size={15} />
              <span>My Ticket</span>
            </Link>
          </>
        ) : (
          <>
            <Link
              href="/"
              className={styles.link}
            >
              <span>Event</span>
            </Link>
            <Link
              href="/checkin"
              className={`${styles.link} ${activePath === '/checkin' ? styles.linkActive : ''}`}
            >
              <QrCode size={15} />
              <span>Check-In</span>
            </Link>
            <Link
              href="/admin"
              className={`${styles.link} ${activePath === '/admin' ? styles.linkActive : ''}`}
            >
              <ShieldCheck size={15} />
              <span>Admin</span>
            </Link>
            {showLogout && onLogout ? (
              <button
                type="button"
                className={styles.lockBtn}
                onClick={onLogout}
                title="Lock Exco Session"
              >
                <LogOut size={14} />
                <span>Lock</span>
              </button>
            ) : null}
          </>
        )}
      </nav>
    </header>
  );
}
