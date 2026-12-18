'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Loader2, Ticket } from 'lucide-react';
import { DIRECT_INVITE_LABEL, FESSA_DEPARTMENTS, LEVEL_OPTIONS } from '@/config/event';
import type { Contestant, PublicTicket } from '@/types/ticket';
import styles from './RegisterForm.module.css';

interface RegisterFormProps {
  initialContestants: Contestant[];
}

export function RegisterForm({ initialContestants }: RegisterFormProps) {
  const router = useRouter();

  const [contestants, setContestants] = useState<Contestant[]>(initialContestants);
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [level, setLevel] = useState('');
  const [matricNumber, setMatricNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [contestantId, setContestantId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [duplicateMatric, setDuplicateMatric] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/contestants', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.contestants)) {
          setContestants(data.contestants);
        }
      })
      .catch(() => {
        // Keep initial SSR contestants if background refresh fails
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setDuplicateMatric(null);

    if (!contestantId) {
      setErrorMessage('Please choose which contestant invited you (or None / General Invite).');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          department,
          level,
          matricNumber,
          whatsappNumber,
          contestantId,
        }),
      });

      const payload = (await response.json()) as {
        ticket?: PublicTicket;
        error?: string;
        code?: string;
        matricNumber?: string;
      };

      if (!response.ok) {
        if (response.status === 409 && payload.code === 'DUPLICATE_MATRIC') {
          setDuplicateMatric(payload.matricNumber || matricNumber.trim().toUpperCase());
        }
        setErrorMessage(payload.error || 'Could not complete registration.');
        setSubmitting(false);
        return;
      }

      if (payload.ticket) {
        try {
          sessionStorage.setItem(
            `fessa_ticket_${payload.ticket.ticket_id}`,
            JSON.stringify(payload.ticket)
          );
          sessionStorage.setItem('fessa_last_ticket', JSON.stringify(payload.ticket));
        } catch {
          // Ignore private browsing storage restriction
        }

        const targetMatric = encodeURIComponent(payload.ticket.matric_number);
        router.push(`/ticket?matric=${targetMatric}`);
      }
    } catch {
      setErrorMessage('Network error. Check your connection and try again.');
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.panel} id="register-card" aria-labelledby="register-heading">
      <div className={styles.header}>
        <span className={styles.eyebrow}>Instant Free Pass · Takes 20 Seconds</span>
        <h2 id="register-heading" className={styles.title}>
          Claim Your Event Ticket
        </h2>
        <p className={styles.subtitle}>
          Enter your details once. One unique pass per matric number.
        </p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className="field-group">
          <label htmlFor="fullName" className="field-label">
            <span>Full Name</span>
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            className="field-input"
            placeholder="e.g. Adebayo Oluwaseun"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        <div className={styles.twoCol}>
          <div className="field-group">
            <label htmlFor="department" className="field-label">
              <span>Department</span>
            </label>
            <input
              id="department"
              name="department"
              type="text"
              list="fessa-departments"
              className="field-input"
              placeholder="e.g. Architecture"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
            <datalist id="fessa-departments">
              {FESSA_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept} />
              ))}
            </datalist>
          </div>

          <div className="field-group">
            <label htmlFor="level" className="field-label">
              <span>Level</span>
            </label>
            <select
              id="level"
              name="level"
              className="field-select"
              required
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              <option value="" disabled>
                Select level
              </option>
              {LEVEL_OPTIONS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="matricNumber" className="field-label">
            <span>Matric Number</span>
            <span className="field-hint">Unique per student</span>
          </label>
          <input
            id="matricNumber"
            name="matricNumber"
            type="text"
            className="field-input"
            placeholder="e.g. 2022/001234"
            autoCapitalize="characters"
            spellCheck={false}
            required
            value={matricNumber}
            onChange={(e) => setMatricNumber(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="whatsappNumber" className="field-label">
            <span>WhatsApp Number</span>
          </label>
          <input
            id="whatsappNumber"
            name="whatsappNumber"
            type="tel"
            inputMode="tel"
            className="field-input"
            placeholder="e.g. 08012345678"
            autoComplete="tel"
            required
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="contestantId" className="field-label">
            <span>Which contestant invited you?</span>
          </label>
          <select
            id="contestantId"
            name="contestantId"
            className="field-select"
            required
            value={contestantId}
            onChange={(e) => setContestantId(e.target.value)}
          >
            <option value="" disabled>
              Select contestant
            </option>
            {(() => {
              const groups: Array<{ label: string; items: Contestant[] }> = [];
              const uncategorized: Contestant[] = [];

              for (const contestant of contestants) {
                const cat = contestant.category?.trim();
                if (!cat) {
                  uncategorized.push(contestant);
                  continue;
                }
                let group = groups.find((g) => g.label === cat);
                if (!group) {
                  group = { label: cat, items: [] };
                  groups.push(group);
                }
                group.items.push(contestant);
              }

              return (
                <>
                  {groups.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.items.map((contestant) => (
                        <option key={contestant.id} value={String(contestant.id)}>
                          {contestant.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  {uncategorized.map((contestant) => (
                    <option key={contestant.id} value={String(contestant.id)}>
                      {contestant.name}
                    </option>
                  ))}
                </>
              );
            })()}
            <option value="none">{DIRECT_INVITE_LABEL}</option>
          </select>
        </div>

        {errorMessage ? (
          <div
            className={`alert-banner ${duplicateMatric ? 'alert-banner--warn' : ''}`}
            role="alert"
          >
            <span>{errorMessage}</span>
            {duplicateMatric ? (
              <div className={styles.duplicateActions}>
                <Link
                  href={`/ticket?matric=${encodeURIComponent(duplicateMatric)}`}
                  className="btn btn-gold"
                >
                  <Ticket size={16} />
                  <span>Open Existing Ticket</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            ) : null}
          </div>
        ) : null}

        <button
          id="submit-registration"
          type="submit"
          className="btn btn-gold btn-full"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2 size={18} className="spin" />
              <span>Generating Free Pass…</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={18} />
              <span>Get Free Ticket</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      <p className={styles.footerNote}>
        Already registered?{' '}
        <Link href="/ticket" className={styles.footerLink}>
          Re-open your ticket with your matric number
        </Link>
      </p>
    </section>
  );
}
