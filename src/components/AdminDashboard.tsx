'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { AdminStatsResponse, Contestant } from '@/types/ticket';
import { ExcoPasswordGate } from './ExcoPasswordGate';
import { SiteNav } from './SiteNav';
import styles from './AdminDashboard.module.css';

interface AdminDashboardProps {
  initialAuthenticated: boolean;
}

function escapeCsv(value: string | number | boolean | null): string {
  const str = value === null ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export function AdminDashboard({ initialAuthenticated }: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(initialAuthenticated);
  const [error, setError] = useState<string | null>(null);

  // Add contestant state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [rosterBusy, setRosterBusy] = useState(false);
  const [rosterNotice, setRosterNotice] = useState<string | null>(null);

  // Edit / confirm delete contestant state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Attendee search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'checked_in' | 'pending'>('all');

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/exco/stats', { cache: 'no-store' });
      if (response.status === 401) {
        setAuthenticated(false);
        setLoading(false);
        return;
      }
      const payload = (await response.json()) as AdminStatsResponse & { error?: string };
      if (!response.ok) {
        setError(payload.error || 'Could not load admin stats.');
        setLoading(false);
        return;
      }
      setStats(payload);
    } catch {
      setError('Network error while loading admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;

    fetch('/api/exco/stats', { cache: 'no-store' })
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 401) {
          setAuthenticated(false);
          setLoading(false);
          return;
        }
        const payload = (await response.json()) as AdminStatsResponse & { error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setError(payload.error || 'Could not load admin stats.');
          setLoading(false);
          return;
        }
        setStats(payload);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Network error while loading admin dashboard.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authenticated]);

  async function handleAddContestant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim()) return;
    setRosterBusy(true);
    setRosterNotice(null);

    try {
      const response = await fetch('/api/exco/contestants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, category: newCategory }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setRosterNotice(payload.error || 'Could not add contestant.');
      } else {
        setNewName('');
        setNewCategory('');
        await fetchStats();
      }
    } catch {
      setRosterNotice('Network error adding contestant.');
    } finally {
      setRosterBusy(false);
    }
  }

  function startEdit(contestant: Contestant) {
    setEditingId(contestant.id);
    setEditName(contestant.name);
    setEditCategory(contestant.category);
    setConfirmDeleteId(null);
    setRosterNotice(null);
  }

  async function saveEdit(id: number) {
    setRosterBusy(true);
    setRosterNotice(null);
    try {
      const response = await fetch('/api/exco/contestants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name: editName, category: editCategory }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setRosterNotice(payload.error || 'Could not update contestant.');
      } else {
        setEditingId(null);
        await fetchStats();
      }
    } catch {
      setRosterNotice('Network error updating contestant.');
    } finally {
      setRosterBusy(false);
    }
  }

  async function toggleContestantActive(contestant: Contestant) {
    setRosterBusy(true);
    setRosterNotice(null);
    try {
      const response = await fetch('/api/exco/contestants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: contestant.id, is_active: !contestant.is_active }),
      });
      if (response.ok) {
        await fetchStats();
      }
    } finally {
      setRosterBusy(false);
    }
  }

  async function deleteContestant(id: number) {
    setRosterBusy(true);
    setRosterNotice(null);
    try {
      const response = await fetch(`/api/exco/contestants?id=${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setConfirmDeleteId(null);
        await fetchStats();
      } else {
        const payload = (await response.json()) as { error?: string };
        setRosterNotice(payload.error || 'Could not remove contestant.');
      }
    } finally {
      setRosterBusy(false);
    }
  }

  const maxContestantReg = useMemo(() => {
    if (!stats || stats.byContestant.length === 0) return 1;
    return Math.max(1, ...stats.byContestant.map((c) => c.registered));
  }, [stats]);

  const filteredRegistrations = useMemo(() => {
    if (!stats) return [];
    const q = searchQuery.trim().toLowerCase();
    return stats.registrations.filter((reg) => {
      if (statusFilter === 'checked_in' && !reg.checked_in) return false;
      if (statusFilter === 'pending' && reg.checked_in) return false;
      if (!q) return true;
      return (
        reg.full_name.toLowerCase().includes(q) ||
        reg.matric_number.toLowerCase().includes(q) ||
        reg.ticket_id.toLowerCase().includes(q) ||
        reg.department.toLowerCase().includes(q) ||
        reg.contestant_name.toLowerCase().includes(q)
      );
    });
  }, [stats, searchQuery, statusFilter]);

  function handleExportCsv() {
    if (!stats) return;
    const headers = [
      'Ticket ID',
      'Full Name',
      'Department',
      'Level',
      'Matric Number',
      'WhatsApp Number',
      'Invited By',
      'Checked In',
      'Checked In At',
      'Registered At',
    ];
    const rows = stats.registrations.map((r) =>
      [
        escapeCsv(r.ticket_id),
        escapeCsv(r.full_name),
        escapeCsv(r.department),
        escapeCsv(r.level),
        escapeCsv(r.matric_number),
        escapeCsv(r.whatsapp_number),
        escapeCsv(r.contestant_name),
        escapeCsv(r.checked_in ? 'Yes' : 'No'),
        escapeCsv(r.checked_in_at),
        escapeCsv(r.created_at),
      ].join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fessa-award-night-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    await fetch('/api/exco/logout', { method: 'POST' });
    setAuthenticated(false);
    setStats(null);
  }

  if (!authenticated) {
    return (
      <>
        <SiteNav activePath="/admin" variant="exco" />
        <ExcoPasswordGate
          title="Exco Admin"
          description="Enter the Exco password to view registration totals, contestant invites, and manage the contestant list."
          onUnlocked={() => {
            setLoading(true);
            setAuthenticated(true);
          }}
        />
      </>
    );
  }

  return (
    <>
      <SiteNav
        activePath="/admin"
        variant="exco"
        showLogout
        onLogout={handleLogout}
      />

      <div className={styles.container}>
        <div className={styles.header}>
          <div>
            <div className={styles.eyebrow}>Exco Control Room</div>
            <h1 className={styles.title}>Event Dashboard</h1>
          </div>
          <div className={styles.headerActions}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => void fetchStats()}
              disabled={loading}
            >
              <RefreshCw size={16} />
              <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              className="btn btn-gold"
              onClick={handleExportCsv}
              disabled={!stats || stats.registrations.length === 0}
            >
              <Download size={16} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {error ? (
          <div className="alert-banner" role="alert">
            <span>{error}</span>
          </div>
        ) : null}

        {loading && !stats ? (
          <div className={styles.sectionCard}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Loader2 size={18} />
              <span>Loading registration analytics…</span>
            </div>
          </div>
        ) : null}

        {stats ? (
          <>
            <section className={styles.kpiGrid} aria-label="Registration summary">
              <div className={`${styles.kpiCard} ${styles.kpiCardHighlight}`}>
                <div className={styles.kpiLabel}>Total Registered</div>
                <div className={styles.kpiValue} data-testid="total-registered">
                  {stats.totalRegistered}
                </div>
                <div className={styles.kpiSub}>Unique student passes</div>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiLabel}>Total Checked In</div>
                <div className={styles.kpiValue} data-testid="total-checked-in">
                  {stats.totalCheckedIn}
                </div>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressFill}
                    style={{ width: `${stats.checkInRate}%` }}
                  />
                </div>
                <div className={styles.kpiSub}>{stats.checkInRate}% arrived</div>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiLabel}>Awaiting Check-In</div>
                <div className={styles.kpiValue}>{stats.remaining}</div>
                <div className={styles.kpiSub}>Valid unused passes</div>
              </div>
            </section>

            <section className={styles.sectionCard} aria-labelledby="contestant-stats-heading">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 id="contestant-stats-heading" className={styles.sectionTitle}>
                    Registrations Per Inviting Contestant
                  </h2>
                  <p className={styles.sectionSub}>
                    Ranked by student sign-ups credited to each contestant.
                  </p>
                </div>
              </div>

              <div className={styles.leaderboard}>
                {stats.byContestant.map((row, index) => (
                  <div key={row.key} className={styles.leaderRow}>
                    <div className={styles.leaderTop}>
                      <div className={styles.leaderNameGroup}>
                        <span className={styles.leaderRank}>#{index + 1}</span>
                        <span className={styles.leaderName}>{row.name}</span>
                        {row.category ? (
                          <span
                            className={`${styles.leaderTag} ${
                              !row.isActive ? styles.leaderTagMuted : ''
                            }`}
                          >
                            {row.category}
                            {!row.isActive ? ' · Hidden' : ''}
                          </span>
                        ) : null}
                      </div>

                      <div className={styles.leaderCounts}>
                        <span className={styles.leaderRegCount}>{row.registered}</span>
                        <span className={styles.leaderCheckCount}>
                          ({row.checkedIn} checked in)
                        </span>
                      </div>
                    </div>

                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{
                          width: `${
                            row.registered > 0
                              ? Math.max(4, Math.round((row.registered / maxContestantReg) * 100))
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className={styles.sectionCard} aria-labelledby="manage-contestants-heading">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 id="manage-contestants-heading" className={styles.sectionTitle}>
                    Manage Contestants
                  </h2>
                  <p className={styles.sectionSub}>
                    Starter contestants are pre-seeded so registration works right away — add, edit,
                    hide, or replace them with your final contestant list anytime.
                  </p>
                </div>
              </div>

              <form className={styles.addContestantForm} onSubmit={handleAddContestant}>
                <input
                  type="text"
                  className="field-input"
                  placeholder="Contestant full name"
                  aria-label="New contestant name"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
                <input
                  type="text"
                  className="field-input"
                  placeholder="Category (e.g. Mr. FESSA)"
                  aria-label="New contestant category"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                />
                <button type="submit" className="btn btn-gold" disabled={rosterBusy}>
                  <Plus size={17} />
                  <span>Add</span>
                </button>
              </form>

              {rosterNotice ? (
                <div className="alert-banner alert-banner--warn" role="alert">
                  {rosterNotice}
                </div>
              ) : null}

              <div className={styles.rosterList}>
                {stats.contestants.map((contestant) =>
                  editingId === contestant.id ? (
                    <div key={contestant.id} className={styles.rosterItem}>
                      <div className={styles.editRow} style={{ width: '100%' }}>
                        <input
                          type="text"
                          className="field-input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          aria-label="Edit contestant name"
                        />
                        <input
                          type="text"
                          className="field-input"
                          value={editCategory}
                          placeholder="Category"
                          onChange={(e) => setEditCategory(e.target.value)}
                          aria-label="Edit contestant category"
                        />
                        <button
                          type="button"
                          className="btn btn-gold"
                          onClick={() => void saveEdit(contestant.id)}
                          disabled={rosterBusy}
                        >
                          <Check size={16} />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setEditingId(null)}
                        >
                          <X size={16} />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div key={contestant.id} className={styles.rosterItem}>
                      <div className={styles.rosterInfo}>
                        <span className={styles.leaderName}>{contestant.name}</span>
                        {contestant.category ? (
                          <span className={styles.leaderTag}>{contestant.category}</span>
                        ) : null}
                        {!contestant.is_active ? (
                          <span className={`${styles.leaderTag} ${styles.leaderTagMuted}`}>
                            Hidden from form
                          </span>
                        ) : null}
                      </div>

                      <div className={styles.rosterActions}>
                        <button
                          type="button"
                          className={styles.miniBtn}
                          onClick={() => startEdit(contestant)}
                          disabled={rosterBusy}
                        >
                          <Edit3 size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className={styles.miniBtn}
                          onClick={() => void toggleContestantActive(contestant)}
                          disabled={rosterBusy}
                        >
                          {contestant.is_active ? <EyeOff size={14} /> : <Eye size={14} />}
                          <span>{contestant.is_active ? 'Hide' : 'Show'}</span>
                        </button>
                        {confirmDeleteId === contestant.id ? (
                          <>
                            <button
                              type="button"
                              className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                              onClick={() => void deleteContestant(contestant.id)}
                              disabled={rosterBusy}
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              className={styles.miniBtn}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                            onClick={() => setConfirmDeleteId(contestant.id)}
                            disabled={rosterBusy}
                          >
                            <Trash2 size={14} />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            </section>

            <section className={styles.sectionCard} aria-labelledby="attendees-heading">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 id="attendees-heading" className={styles.sectionTitle}>
                    Registered Students ({filteredRegistrations.length})
                  </h2>
                  <p className={styles.sectionSub}>
                    Search by student name, matric number, department, ticket ID, or contestant.
                  </p>
                </div>
              </div>

              <div className={styles.filterRow}>
                <input
                  type="search"
                  className="field-input"
                  placeholder="Search students…"
                  aria-label="Search registered students"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <select
                  className="field-select"
                  aria-label="Filter by check-in status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | 'checked_in' | 'pending')
                  }
                >
                  <option value="all">All Students</option>
                  <option value="checked_in">Checked In Only</option>
                  <option value="pending">Not Yet Checked In</option>
                </select>
              </div>

              {filteredRegistrations.length === 0 ? (
                <div className={styles.emptyState}>
                  {stats.registrations.length === 0
                    ? 'No student registrations yet. Share the main registration link to start issuing free passes.'
                    : 'No students match your current search or filter.'}
                </div>
              ) : (
                <div className={styles.attendeeList}>
                  {filteredRegistrations.map((reg) => (
                    <div key={reg.id} className={styles.attendeeCard}>
                      <div className={styles.attendeeTop}>
                        <div>
                          <div className={styles.attendeeName}>{reg.full_name}</div>
                          <div className={styles.attendeeMatric}>
                            {reg.matric_number} · {reg.ticket_id}
                          </div>
                        </div>
                        <span
                          className={
                            reg.checked_in ? styles.statusPillChecked : styles.statusPillPending
                          }
                        >
                          {reg.checked_in ? 'Checked In' : 'Pending'}
                        </span>
                      </div>

                      <div className={styles.attendeeDetails}>
                        <span>
                          {reg.department} ({reg.level})
                        </span>
                        <span>WhatsApp: {reg.whatsapp_number}</span>
                        <span>Invited by: {reg.contestant_name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </>
  );
}
