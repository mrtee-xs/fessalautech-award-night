'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Loader2, Shield } from 'lucide-react';
import styles from './ExcoPasswordGate.module.css';

interface ExcoPasswordGateProps {
  title: string;
  description: string;
  onUnlocked: () => void;
}

export function ExcoPasswordGate({ title, description, onUnlocked }: ExcoPasswordGateProps) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!password.trim()) {
      setError('Enter the Exco access password.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/exco/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const payload = (await response.json()) as { authenticated?: boolean; error?: string };

      if (!response.ok || !payload.authenticated) {
        setError(payload.error || 'Incorrect Exco password.');
        setSubmitting(false);
        return;
      }

      setPassword('');
      onUnlocked();
      router.refresh();
    } catch {
      setError('Network error while verifying password.');
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="exco-gate-heading">
      <div className={styles.badge}>
        <Shield size={15} />
        <span>FESSA Exco Access Only</span>
      </div>
      <h1 id="exco-gate-heading" className={styles.title}>
        {title}
      </h1>
      <p className={styles.subtitle}>{description}</p>

      <form className={styles.form} onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="exco-password-input" className="field-label">
            <span>Exco Password</span>
          </label>
          <input
            id="exco-password-input"
            type="password"
            className="field-input"
            placeholder="Enter Exco password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error ? (
          <div className="alert-banner" role="alert">
            {error}
          </div>
        ) : null}

        <button
          id="exco-unlock-btn"
          type="submit"
          className="btn btn-gold btn-full"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2 size={18} />
              <span>Verifying…</span>
            </>
          ) : (
            <>
              <Lock size={17} />
              <span>Unlock Exco Tools</span>
            </>
          )}
        </button>
      </form>
    </section>
  );
}
