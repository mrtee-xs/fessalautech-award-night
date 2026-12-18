'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { DIRECT_INVITE_LABEL } from '@/config/event';
import type { CheckInResponse, Contestant } from '@/types/ticket';
import { ExcoPasswordGate } from './ExcoPasswordGate';
import { SiteNav } from './SiteNav';
import styles from './CheckInScanner.module.css';

interface CheckInScannerProps {
  initialAuthenticated: boolean;
}

interface Html5QrcodeInstance {
  start: (
    cameraConfig: { facingMode: string } | string,
    config: { fps: number; qrbox: { width: number; height: number } },
    onSuccess: (decodedText: string) => void,
    onFailure?: () => void
  ) => Promise<void>;
  stop: () => Promise<void>;
  clear: () => void;
  pause: (pauseVideo?: boolean) => void;
  resume: () => void;
  getState?: () => number;
}

function playFeedbackTone(kind: 'success' | 'warning') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, ctx.currentTime);
      osc.frequency.setValueAtTime(160, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.36);
      osc.start();
      osc.stop(ctx.currentTime + 0.38);
    }
  } catch {
    // Ignore blocked audio context
  }
}

export function CheckInScanner({ initialAuthenticated }: CheckInScannerProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckInResponse | null>(null);

  const [contestants, setContestants] = useState<Contestant[]>([]);
  const [rescueName, setRescueName] = useState('');
  const [rescueMatric, setRescueMatric] = useState('');
  const [rescueContestantId, setRescueContestantId] = useState('none');
  const [rescuing, setRescuing] = useState(false);

  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const scanLockedRef = useRef(false);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setCameraActive(false);

    if (!instance) return;
    try {
      await instance.stop();
    } catch {
      // Ignore if scanner already stopped
    }
    try {
      instance.clear();
    } catch {
      // Ignore clear errors
    }
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    fetch('/api/contestants', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.contestants)) {
          setContestants(data.contestants);
        }
      })
      .catch(() => {
        // Contestants dropdown in rescue mode is optional
      });

    return () => {
      active = false;
    };
  }, [authenticated]);

  const resetRescueInputs = useCallback(() => {
    setRescueName('');
    setRescueMatric('');
    setRescueContestantId('none');
  }, []);

  const verifyCode = useCallback(
    async (rawCode: string) => {
      const trimmed = rawCode.trim();
      if (!trimmed) return;

      setVerifying(true);
      setApiError(null);
      resetRescueInputs();

      try {
        const response = await fetch('/api/exco/checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: trimmed }),
        });

        if (response.status === 401) {
          setAuthenticated(false);
          await stopCamera();
          setVerifying(false);
          return;
        }

        const payload = (await response.json()) as CheckInResponse & { error?: string };

        if (!response.ok) {
          setApiError(payload.error || 'Could not verify ticket.');
          setVerifying(false);
          return;
        }

        setResult(payload);
        if (payload.status === 'checked_in') {
          playFeedbackTone('success');
        } else {
          playFeedbackTone('warning');
        }
      } catch {
        setApiError('Network error while checking ticket.');
      } finally {
        setVerifying(false);
      }
    },
    [resetRescueInputs, stopCamera]
  );

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setApiError(null);
    setCameraStarting(true);
    scanLockedRef.current = false;
    setResult(null);
    resetRescueInputs();

    try {
      await stopCamera();
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('qr-reader-mount', {
        verbose: false,
      }) as unknown as Html5QrcodeInstance;

      scannerRef.current = instance;

      const onDecoded = (decodedText: string) => {
        if (scanLockedRef.current) return;
        scanLockedRef.current = true;
        try {
          instance.pause(true);
        } catch {
          // Pause optional
        }
        void verifyCode(decodedText);
      };

      const scanConfig = {
        fps: 10,
        qrbox: { width: 220, height: 220 },
      };

      try {
        await instance.start({ facingMode: 'environment' }, scanConfig, onDecoded);
      } catch {
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras || cameras.length === 0) {
          throw new Error('No camera detected on this device.');
        }
        const preferred =
          cameras.find((cam) => /back|rear|environment/i.test(cam.label)) ?? cameras[0];
        await instance.start(preferred.id, scanConfig, onDecoded);
      }

      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera access was denied or unavailable. Use manual Ticket ID check-in below.';
      setCameraError(
        msg.includes('NotAllowedError') || msg.toLowerCase().includes('permission')
          ? 'Camera permission denied. Allow camera access in your browser settings or type the Ticket ID below.'
          : msg
      );
      await stopCamera();
    } finally {
      setCameraStarting(false);
    }
  }, [resetRescueInputs, stopCamera, verifyCode]);

  function handleScanNext() {
    setResult(null);
    setApiError(null);
    setManualCode('');
    resetRescueInputs();
    scanLockedRef.current = false;

    const instance = scannerRef.current;
    if (instance && cameraActive) {
      try {
        instance.resume();
      } catch {
        void startCamera();
      }
    }
  }

  async function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!manualCode.trim()) return;
    scanLockedRef.current = true;
    await verifyCode(manualCode);
  }

  async function handleRescueAdmit(code: string) {
    setRescuing(true);
    setApiError(null);
    try {
      const response = await fetch('/api/exco/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          action: 'rescue_admit',
          fullName: rescueName,
          matricNumber: rescueMatric,
          contestantId: rescueContestantId,
        }),
      });

      if (response.status === 401) {
        setAuthenticated(false);
        await stopCamera();
        setRescuing(false);
        return;
      }

      const payload = (await response.json()) as CheckInResponse & { error?: string };
      if (!response.ok) {
        setApiError(payload.error || 'Could not admit pre-reset pass.');
        setRescuing(false);
        return;
      }

      setResult(payload);
      playFeedbackTone(payload.status === 'checked_in' ? 'success' : 'warning');
    } catch {
      setApiError('Network error while admitting pre-reset pass.');
    } finally {
      setRescuing(false);
    }
  }

  async function handleLogout() {
    await stopCamera();
    await fetch('/api/exco/logout', { method: 'POST' });
    setAuthenticated(false);
    setResult(null);
  }

  if (!authenticated) {
    return (
      <>
        <SiteNav activePath="/checkin" variant="exco" />
        <ExcoPasswordGate
          title="Gate Check-In"
          description="Enter the Exco password to open the QR scanner and verify student tickets at the door."
          onUnlocked={() => setAuthenticated(true)}
        />
      </>
    );
  }

  const isRescuable = Boolean(result?.status === 'not_found' && result.canRescue && result.code);

  return (
    <>
      <SiteNav
        activePath="/checkin"
        variant="exco"
        showLogout
        onLogout={handleLogout}
      />

      <div className={styles.container}>
        <div className={styles.header}>
          <div>
            <div className={styles.eyebrow}>Exco Door Verification</div>
            <h1 className={styles.title}>QR Ticket Scanner</h1>
          </div>
        </div>

        {result ? (
          <section
            className={`${styles.resultCard} ${
              result.status === 'checked_in'
                ? styles.resultValid
                : result.status === 'already_used'
                  ? styles.resultUsed
                  : isRescuable
                    ? styles.resultRescue
                    : styles.resultInvalid
            }`}
            role="status"
            aria-live="assertive"
            data-testid="checkin-result"
          >
            <div className={styles.resultHeader}>
              {result.status === 'checked_in' ? (
                <CheckCircle2 size={32} />
              ) : result.status === 'already_used' ? (
                <AlertOctagon size={34} />
              ) : isRescuable ? (
                <AlertTriangle size={32} />
              ) : (
                <ShieldAlert size={32} />
              )}

              <div>
                <div className={styles.resultStatusBadge}>
                  {result.status === 'checked_in'
                    ? result.rescued
                      ? 'PRE-RESET PASS ADMITTED · LOCKED AGAINST REUSE'
                      : 'VALID PASS · MARKED AS USED'
                    : result.status === 'already_used'
                      ? 'WARNING · TICKET ALREADY USED'
                      : isRescuable
                        ? 'PRE-RESET PASS · NOT IN BACKUP'
                        : 'INVALID · TICKET NOT FOUND'}
                </div>
                <div className={styles.resultStudentName}>
                  {result.ticket?.full_name || result.code || 'Unknown Pass'}
                </div>
              </div>
            </div>

            {result.status === 'already_used' && result.ticket?.checked_in_at ? (
              <div className={styles.warningTimeBox}>
                DO NOT ADMIT TWICE — Previously scanned at{' '}
                {new Date(result.ticket.checked_in_at).toLocaleString([], {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
                .
              </div>
            ) : null}

            {isRescuable && result.code ? (
              <>
                <div className={styles.rescueBox}>
                  Valid FESSA ticket format (<strong>{result.code}</strong>) from after the Dec 14
                  backup. Visually check the student&apos;s downloaded pass image, then tap{' '}
                  <strong>Admit &amp; Lock Ticket</strong> so this QR cannot be scanned twice.
                </div>

                <div className={styles.rescueFields}>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Student name from ticket (optional)"
                    aria-label="Student name from ticket"
                    value={rescueName}
                    onChange={(e) => setRescueName(e.target.value)}
                  />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Matric number from ticket (optional)"
                    aria-label="Matric number from ticket"
                    autoCapitalize="characters"
                    value={rescueMatric}
                    onChange={(e) => setRescueMatric(e.target.value)}
                  />
                  <select
                    className="field-select"
                    aria-label="Invited by contestant (optional)"
                    value={rescueContestantId}
                    onChange={(e) => setRescueContestantId(e.target.value)}
                  >
                    <option value="none">Invited by: {DIRECT_INVITE_LABEL}</option>
                    {contestants.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.category ? `Invited by: ${c.name} (${c.category})` : `Invited by: ${c.name}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.rescueActions}>
                  <button
                    id="rescue-admit-btn"
                    type="button"
                    className="btn btn-gold btn-full"
                    onClick={() => void handleRescueAdmit(result.code!)}
                    disabled={rescuing}
                  >
                    {rescuing ? <Loader2 size={18} /> : <ShieldCheck size={18} />}
                    <span>{rescuing ? 'Admitting & Locking…' : 'Admit & Lock Ticket'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-full"
                    onClick={handleScanNext}
                    disabled={rescuing}
                  >
                    <RotateCcw size={17} />
                    <span>Reject / Scan Next Guest</span>
                  </button>
                </div>
              </>
            ) : null}

            {result.status === 'not_found' && !isRescuable ? (
              <div className={styles.warningTimeBox}>
                No student pass matches code &ldquo;{result.code}&rdquo;. Ask the student to show
                their official ticket or register at the entrance.
              </div>
            ) : null}

            {result.ticket ? (
              <div className={styles.resultMetaGrid}>
                <div>
                  <span className={styles.resultMetaLabel}>Ticket ID</span>
                  <span className={styles.resultMetaValue}>{result.ticket.ticket_id}</span>
                </div>
                <div>
                  <span className={styles.resultMetaLabel}>Matric Number</span>
                  <span className={styles.resultMetaValue}>{result.ticket.matric_number}</span>
                </div>
                <div>
                  <span className={styles.resultMetaLabel}>Department &amp; Level</span>
                  <span className={styles.resultMetaValue}>
                    {result.ticket.department} ({result.ticket.level})
                  </span>
                </div>
                <div>
                  <span className={styles.resultMetaLabel}>Invited By</span>
                  <span className={styles.resultMetaValue}>{result.ticket.contestant_name}</span>
                </div>
              </div>
            ) : null}

            {!isRescuable ? (
              <button
                type="button"
                className="btn btn-gold btn-full"
                onClick={handleScanNext}
              >
                <RotateCcw size={18} />
                <span>Scan Next Guest</span>
              </button>
            ) : null}
          </section>
        ) : null}

        {apiError ? (
          <div className="alert-banner" role="alert">
            <span>{apiError}</span>
          </div>
        ) : null}

        <section className={styles.scannerCard} aria-label="Phone Camera QR Scanner">
          <div className={styles.viewport}>
            <div id="qr-reader-mount" className={styles.readerMount} />
            {!cameraActive ? (
              <div className={styles.idlePlaceholder}>
                <Camera size={34} className={styles.idleIcon} />
                <div className={styles.idleTitle}>
                  {cameraStarting ? 'Starting camera…' : 'Ready to Scan QR Tickets'}
                </div>
                <p className={styles.idleHint}>
                  Tap &ldquo;Start Camera&rdquo; below and point at the student&apos;s QR pass.
                </p>
              </div>
            ) : null}
          </div>

          {cameraError ? (
            <div className="alert-banner alert-banner--warn" role="alert">
              <span>{cameraError}</span>
            </div>
          ) : null}

          <div className={styles.controlsRow}>
            {!cameraActive ? (
              <button
                id="start-camera-btn"
                type="button"
                className="btn btn-gold"
                onClick={startCamera}
                disabled={cameraStarting}
              >
                {cameraStarting ? <Loader2 size={18} /> : <Camera size={18} />}
                <span>{cameraStarting ? 'Starting Camera…' : 'Start Camera'}</span>
              </button>
            ) : (
              <button
                id="stop-camera-btn"
                type="button"
                className="btn btn-outline"
                onClick={() => void stopCamera()}
              >
                <CameraOff size={18} />
                <span>Stop Camera</span>
              </button>
            )}
          </div>
        </section>

        <section className={styles.manualCard} aria-labelledby="manual-checkin-heading">
          <h2 id="manual-checkin-heading" className={styles.manualTitle}>
            Manual Ticket ID / Matric Check-In
          </h2>
          <p className={styles.manualSubtitle}>
            Backup if camera is blocked or a screen brightness issue prevents scanning.
          </p>

          <form className={styles.manualForm} onSubmit={handleManualSubmit}>
            <input
              id="manual-code-input"
              type="text"
              className="field-input"
              placeholder="e.g. FESSA-26-A7K9P2 or Matric No."
              aria-label="Ticket ID or Matric Number"
              autoCapitalize="characters"
              spellCheck={false}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
            />
            <button
              id="manual-verify-btn"
              type="submit"
              className="btn btn-outline"
              disabled={verifying || !manualCode.trim()}
            >
              {verifying ? <Loader2 size={17} /> : <Keyboard size={17} />}
              <span>{verifying ? 'Checking…' : 'Verify Pass'}</span>
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
