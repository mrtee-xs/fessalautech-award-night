import { randomBytes } from 'node:crypto';

const TICKET_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TICKET_ID_PATTERN = /^FESSA-26-[A-HJ-NP-Z2-9]{6}$/;

export function isValidTicketIdFormat(raw: string): boolean {
  return TICKET_ID_PATTERN.test(raw.trim().toUpperCase());
}

export interface ValidatedRegistration {
  fullName: string;
  department: string;
  level: string;
  matricNumber: string;
  matricNormalized: string;
  whatsappNumber: string;
  contestantId: number | null;
}

export type RegistrationValidationResult =
  | { ok: true; data: ValidatedRegistration }
  | { ok: false; error: string; field?: string };

export function normalizeMatric(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function formatMatricDisplay(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function normalizeWhatsApp(raw: string): { valid: boolean; formatted: string } {
  const cleaned = raw.trim().replace(/[\s()-]/g, '');
  const hasPlus = cleaned.startsWith('+');
  const digits = cleaned.replace(/\D/g, '');

  if (digits.length < 10 || digits.length > 15) {
    return { valid: false, formatted: '' };
  }

  return {
    valid: true,
    formatted: hasPlus ? `+${digits}` : digits,
  };
}

export function generateTicketId(): string {
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += TICKET_ALPHABET[bytes[i] % TICKET_ALPHABET.length];
  }
  return `FESSA-26-${suffix}`;
}

export function validateRegistrationInput(body: unknown): RegistrationValidationResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }

  const input = body as Record<string, unknown>;
  const fullName = typeof input.fullName === 'string' ? input.fullName.trim().replace(/\s+/g, ' ') : '';
  const department = typeof input.department === 'string' ? input.department.trim().replace(/\s+/g, ' ') : '';
  const level = typeof input.level === 'string' ? input.level.trim() : '';
  const rawMatric = typeof input.matricNumber === 'string' ? input.matricNumber : '';
  const rawWhatsapp = typeof input.whatsappNumber === 'string' ? input.whatsappNumber : '';
  const rawContestantId = input.contestantId;

  if (fullName.length < 2 || fullName.length > 120) {
    return { ok: false, field: 'fullName', error: 'Enter your full name (2–120 characters).' };
  }

  if (department.length < 2 || department.length > 120) {
    return { ok: false, field: 'department', error: 'Enter your department (2–120 characters).' };
  }

  if (level.length < 1 || level.length > 40) {
    return { ok: false, field: 'level', error: 'Select your current level.' };
  }

  const matricNumber = formatMatricDisplay(rawMatric);
  const matricNormalized = normalizeMatric(rawMatric);
  if (matricNumber.length < 3 || matricNumber.length > 40 || matricNormalized.length < 3) {
    return { ok: false, field: 'matricNumber', error: 'Enter a valid matric number.' };
  }

  const whatsapp = normalizeWhatsApp(rawWhatsapp);
  if (!whatsapp.valid) {
    return {
      ok: false,
      field: 'whatsappNumber',
      error: 'Enter a valid WhatsApp number (10–15 digits, e.g. 08012345678).',
    };
  }

  let contestantId: number | null = null;
  if (
    rawContestantId !== undefined &&
    rawContestantId !== null &&
    rawContestantId !== '' &&
    rawContestantId !== 'none'
  ) {
    const parsed = Number(rawContestantId);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return { ok: false, field: 'contestantId', error: 'Select a valid contestant.' };
    }
    contestantId = parsed;
  }

  return {
    ok: true,
    data: {
      fullName,
      department,
      level,
      matricNumber,
      matricNormalized,
      whatsappNumber: whatsapp.formatted,
      contestantId,
    },
  };
}
