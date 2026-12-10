'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Calendar, Check, CheckCircle2, Copy, Download, MapPin } from 'lucide-react';
import { EVENT_CONFIG } from '@/config/event';
import { downloadTicketImage } from '@/lib/ticketImage';
import type { PublicTicket } from '@/types/ticket';
import styles from './TicketCard.module.css';

interface TicketCardProps {
  ticket: PublicTicket;
}

export function TicketCard({ ticket }: TicketCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(ticket.ticket_id, {
          width: 420,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#090504',
            light: '#FFFFFF',
          },
        })
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [ticket.ticket_id]);

  async function handleDownload() {
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadTicketImage(ticket);
    } catch {
      setDownloadError('Could not export image. Please take a screenshot as backup.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(ticket.ticket_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  }

  return (
    <div className={styles.wrapper}>
      <article className={styles.ticket} aria-label={`Event pass for ${ticket.full_name}`}>
        <div className={styles.topBand}>
          <span className={styles.orgLabel}>{EVENT_CONFIG.shortOrg}</span>
          <span className={styles.freeStamp}>{EVENT_CONFIG.entryBadge}</span>
        </div>

        <div className={styles.body}>
          <div className={styles.eventHeading}>
            <div className={styles.eventTitle}>{EVENT_CONFIG.titleMain}</div>
            <span className={styles.eventScript}>{EVENT_CONFIG.titleScript} &amp; After Party</span>
            <p className={styles.eventSub}>{EVENT_CONFIG.entryPolicy}</p>
          </div>

          <div className={styles.holderBlock}>
            <div className={styles.holderLabel}>Student Pass Holder</div>
            <div className={styles.holderName}>{ticket.full_name}</div>
          </div>

          <div className={styles.metaGrid}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Matric Number</span>
              <span className={styles.metaValue}>{ticket.matric_number}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Level</span>
              <span className={styles.metaValue}>{ticket.level}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Department</span>
              <span className={styles.metaValue}>{ticket.department}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Invited By</span>
              <span className={styles.metaValue}>{ticket.contestant_name}</span>
            </div>
          </div>

          <div className={styles.eventLogistics}>
            <div className={styles.logisticsRow}>
              <Calendar size={16} />
              <span>
                {EVENT_CONFIG.dateLabel} · {EVENT_CONFIG.time}
              </span>
            </div>
            <div className={styles.logisticsRow}>
              <MapPin size={16} />
              <span>{EVENT_CONFIG.venue}</span>
            </div>
          </div>

          {ticket.checked_in ? (
            <div className={styles.statusUsed}>
              <CheckCircle2 size={16} />
              <span>
                Checked in at gate
                {ticket.checked_in_at
                  ? ` (${new Date(ticket.checked_in_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })})`
                  : ''}
              </span>
            </div>
          ) : null}
        </div>

        <div className={styles.perforation} aria-hidden="true">
          <div className={styles.notchLeft} />
          <div className={styles.perforationLine} />
          <div className={styles.notchRight} />
        </div>

        <div className={styles.stub}>
          <div className={styles.qrFrame}>
            {qrDataUrl ? (
              <Image
                src={qrDataUrl}
                alt={`QR Code for ticket ${ticket.ticket_id}`}
                width={192}
                height={192}
                unoptimized
                priority
              />
            ) : (
              <div className={styles.qrSkeleton} aria-label="Generating QR code" />
            )}
          </div>
          <span className={styles.ticketIdLabel}>Scan at Entry · Ticket ID</span>
          <div className={styles.ticketId} data-testid="ticket-id">
            {ticket.ticket_id}
          </div>
        </div>
      </article>

      {downloadError ? (
        <div className="alert-banner" role="alert">
          {downloadError}
        </div>
      ) : null}

      <div className={styles.actions}>
        <button
          id="download-ticket-btn"
          type="button"
          className="btn btn-gold"
          onClick={handleDownload}
          disabled={downloading}
        >
          <Download size={18} />
          <span>{downloading ? 'Preparing Image…' : 'Download as Image'}</span>
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={handleCopyId}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
          <span>{copied ? 'Copied ID' : 'Copy ID'}</span>
        </button>
      </div>
    </div>
  );
}
