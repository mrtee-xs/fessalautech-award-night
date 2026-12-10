'use client';

import QRCode from 'qrcode';
import { EVENT_CONFIG } from '@/config/event';
import type { PublicTicket } from '@/types/ticket';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export async function renderTicketToPngDataUrl(ticket: PublicTicket): Promise<string> {
  const width = 1080;
  const height = 1680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas renderer.');
  }

  // Background velvet gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#1C0906');
  bgGrad.addColorStop(0.28, '#100705');
  bgGrad.addColorStop(0.75, '#090504');
  bgGrad.addColorStop(1, '#140806');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Warm ambient stage spotlight at top
  const spotlight = ctx.createRadialGradient(width / 2, 160, 40, width / 2, 160, 620);
  spotlight.addColorStop(0, 'rgba(247, 202, 79, 0.22)');
  spotlight.addColorStop(0.45, 'rgba(139, 30, 18, 0.22)');
  spotlight.addColorStop(1, 'rgba(9, 5, 4, 0)');
  ctx.fillStyle = spotlight;
  ctx.fillRect(0, 0, width, 900);

  // Outer card frame
  const cardX = 56;
  const cardY = 56;
  const cardW = width - 112;
  const cardH = height - 112;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 38);
  ctx.fillStyle = 'rgba(20, 10, 8, 0.94)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(247, 202, 79, 0.55)';
  ctx.stroke();

  // Inner hairline frame
  drawRoundedRect(ctx, cardX + 16, cardY + 16, cardW - 32, cardH - 32, 26);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(247, 202, 79, 0.22)';
  ctx.stroke();

  // Masthead
  ctx.textAlign = 'center';
  ctx.fillStyle = '#D69E2E';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('FESSA LAUTECH  ·  OFFICIAL STUDENT E-PASS', width / 2, 146);

  // Title
  ctx.fillStyle = '#FAF5EA';
  ctx.font = '900 84px Impact, "Arial Black", sans-serif';
  ctx.fillText('FESSA AWARD', width / 2, 246);

  ctx.fillStyle = '#F7CA4F';
  ctx.font = 'italic 700 44px Georgia, serif';
  ctx.fillText('Night  &  After Party', width / 2, 304);

  // FREE ENTRY pill
  const pillW = 540;
  const pillH = 62;
  drawRoundedRect(ctx, (width - pillW) / 2, 338, pillW, pillH, 31);
  ctx.fillStyle = '#F7CA4F';
  ctx.fill();
  ctx.fillStyle = '#090504';
  ctx.font = '800 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('FREE ENTRY  ·  OPEN TO ALL STUDENTS', width / 2, 379);

  // Attendee name block
  ctx.fillStyle = '#CBBBA4';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('ISSUED TO', width / 2, 464);

  let nameFontSize = 54;
  ctx.font = `800 ${nameFontSize}px system-ui, -apple-system, sans-serif`;
  if (ctx.measureText(ticket.full_name.toUpperCase()).width > cardW - 140) {
    nameFontSize = 44;
    ctx.font = `800 ${nameFontSize}px system-ui, -apple-system, sans-serif`;
  }
  const nameLines = wrapLines(ctx, ticket.full_name.toUpperCase(), cardW - 130, 2);
  ctx.fillStyle = '#FAF5EA';
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, 522 + idx * (nameFontSize + 10));
  });

  const afterNameY = 522 + nameLines.length * (nameFontSize + 10) + 18;

  // Detail Grid Box
  const gridX = 112;
  const gridY = afterNameY;
  const gridW = width - 224;
  const gridH = 224;
  drawRoundedRect(ctx, gridX, gridY, gridW, gridH, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(247, 202, 79, 0.24)';
  ctx.stroke();

  const colLeftX = gridX + 34;
  const colRightX = gridX + gridW / 2 + 24;
  ctx.textAlign = 'left';

  const drawField = (label: string, value: string, x: number, y: number, maxW: number) => {
    ctx.fillStyle = '#B7A58C';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#FAF5EA';
    ctx.font = '700 25px system-ui, -apple-system, sans-serif';
    let text = value;
    while (ctx.measureText(text).width > maxW && text.length > 4) {
      text = `${text.slice(0, -2)}…`;
    }
    ctx.fillText(text, x, y + 34);
  };

  drawField('MATRIC NUMBER', ticket.matric_number, colLeftX, gridY + 46, gridW / 2 - 56);
  drawField('LEVEL', ticket.level, colRightX, gridY + 46, gridW / 2 - 56);
  drawField('DEPARTMENT', ticket.department, colLeftX, gridY + 148, gridW / 2 - 56);
  drawField('INVITED BY', ticket.contestant_name, colRightX, gridY + 148, gridW / 2 - 56);

  // Event logistics bar
  const eventY = gridY + gridH + 44;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F7CA4F';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${EVENT_CONFIG.dateShort}  ·  ${EVENT_CONFIG.time}`, width / 2, eventY);

  ctx.fillStyle = '#FAF5EA';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(EVENT_CONFIG.venue.toUpperCase(), width / 2, eventY + 40);

  // Perforated divider
  const perfY = 980;
  ctx.save();
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(cardX + 34, perfY);
  ctx.lineTo(cardX + cardW - 34, perfY);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(247, 202, 79, 0.35)';
  ctx.stroke();
  ctx.restore();

  // Ticket side notches
  ctx.fillStyle = '#090504';
  ctx.beginPath();
  ctx.arc(cardX, perfY, 26, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, perfY, 26, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.fill();

  // Bright white QR container pad for crisp mobile scanning
  const qrBoxSize = 440;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = 1024;
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, ticket.ticket_id, {
    width: 392,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#090504',
      light: '#FFFFFF',
    },
  });
  ctx.drawImage(qrCanvas, qrBoxX + 24, qrBoxY + 24, 392, 392);

  // Ticket ID & Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#B7A58C';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('PRESENT QR CODE AT ENTRANCE', width / 2, 1506);

  ctx.fillStyle = '#F7CA4F';
  ctx.font = '700 42px "Courier New", monospace';
  ctx.fillText(ticket.ticket_id, width / 2, 1558);

  ctx.fillStyle = '#9C8A72';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${EVENT_CONFIG.hashtag}  ·  ${EVENT_CONFIG.hypeman}  ·  ${EVENT_CONFIG.dj}`,
    width / 2,
    1600
  );

  return canvas.toDataURL('image/png');
}

export async function downloadTicketImage(ticket: PublicTicket): Promise<void> {
  const dataUrl = await renderTicketToPngDataUrl(ticket);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `FESSA-Ticket-${ticket.ticket_id}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
