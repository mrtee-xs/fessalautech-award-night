'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Loader2, Search, UserPlus } from 'lucide-react';
import { normalizeMatric } from '@/lib/validation';
import type { PublicTicket } from '@/types/ticket';
import { TicketCard } from './TicketCard';
import styles from './TicketViewClient.module.css';

function getCachedTicket(queryMatric: string, queryId: string): PublicTicket | null {
  if (typeof window === 'undefined' || (!queryMatric && !queryId)) return null;
  try {
    const cachedRaw = sessionStorage.getItem('fessa_last_ticket');
    if (!cachedRaw) return null;
    const cached = JSON.parse(cachedRaw) as PublicTicket;
    if (
      (queryMatric && normalizeMatric(cached.matric_number) === normalizeMatric(queryMatric)) ||
      (queryId && cached.ticket_id.toUpperCase() === queryId.toUpperCase())
    ) {
      return cached;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

interface TicketViewInnerProps {
  queryMatric: string;
  queryId: string;
}

function TicketViewInner({ queryMatric, queryId }: TicketViewInnerProps) {
  const router = useRouter();
  const [lookupInput, setLookupInput] = useState(queryMatric);
  const [ticket, setTicket] = useState<PublicTicket | null>(() =>
    getCachedTicket(queryMatric, queryId)
  );
  const [loading, setLoading] = useState(Boolean(queryMatric || queryId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!queryMatric && !queryId) return;

    let cancelled = false;
    const params = new URLSearchParams();
    if (queryMatric) params.set('matric', queryMatric);
    else if (queryId) params.set('id', queryId);

    fetch(`/api/ticket?${params.toString()}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = (await res.json()) as { ticket?: PublicTicket; error?: string };
        if (cancelled) return;
        if (!res.ok || !data.ticket) {
          setTicket(null);
          setError(data.error || 'Ticket not found for that matric number.');
        } else {
          setTicket(data.ticket);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not connect to server. Please retry.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [queryMatric, queryId]);

  function handleLookupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = lookupInput.trim();
    if (!trimmed) {
      setError('Enter your matric number to find your ticket.');
      return;
    }
    router.push(`/ticket?matric=${encodeURIComponent(trimmed)}`);
  }

  return (
    <div className={styles.container}>
      <section className={styles.lookupBox} aria-labelledby="ticket-lookup-heading">
        <h1 id="ticket-lookup-heading" className={styles.lookupTitle}>
          {ticket ? 'Your Award Night Pass' : 'Find Your Ticket'}
        </h1>
        <p className={styles.lookupSubtitle}>
          Re-open your exact QR ticket anytime using your matric number.
        </p>

        <form className={styles.lookupForm} onSubmit={handleLookupSubmit}>
          <input
            id="matric-lookup-input"
            type="text"
            className="field-input"
            placeholder="Matric no. (e.g. 2022/001234)"
            aria-label="Matric number"
            autoCapitalize="characters"
            spellCheck={false}
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
          />
          <button type="submit" className="btn btn-outline">
            <Search size={17} />
            <span>Open Ticket</span>
          </button>
        </form>
      </section>

      {loading && !ticket ? (
        <div className={styles.loadingBox}>
          <Loader2 size={20} />
          <span>Retrieving your ticket…</span>
        </div>
      ) : null}

      {error ? (
        <div className="alert-banner" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      {ticket ? <TicketCard ticket={ticket} /> : null}

      <div className={styles.registerCta}>
        <span>Need to register for FESSA Award Night?</span>
        <Link href="/" className="btn btn-outline">
          <UserPlus size={16} />
          <span>Register Free</span>
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}

export function TicketViewClient() {
  const searchParams = useSearchParams();
  const queryMatric = searchParams.get('matric')?.trim() ?? '';
  const queryId = searchParams.get('id')?.trim() ?? '';

  return (
    <TicketViewInner
      key={`${queryMatric}|${queryId}`}
      queryMatric={queryMatric}
      queryId={queryId}
    />
  );
}
