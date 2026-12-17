import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatMatricDisplay,
  generateTicketId,
  isValidTicketIdFormat,
  normalizeMatric,
  normalizeWhatsApp,
  validateRegistrationInput,
} from '../src/lib/validation.ts';
import {
  createExcoSessionToken,
  verifyExcoPassword,
  verifyExcoSessionToken,
} from '../src/lib/excoToken.ts';

test('normalizeMatric collapses spacing, dashes, slashes, and casing', () => {
  assert.equal(normalizeMatric(' 2022/001234 '), '2022001234');
  assert.equal(normalizeMatric('2022-001234'), '2022001234');
  assert.equal(normalizeMatric('fessa 2022/001234'), 'FESSA2022001234');
  assert.equal(formatMatricDisplay(' 2022/00 1234 '), '2022/001234');
});

test('normalizeWhatsApp validates digit length and preserves international prefix', () => {
  assert.deepEqual(normalizeWhatsApp('0801 234-5678'), {
    valid: true,
    formatted: '08012345678',
  });
  assert.deepEqual(normalizeWhatsApp('+234 801 234 5678'), {
    valid: true,
    formatted: '+2348012345678',
  });
  assert.equal(normalizeWhatsApp('12345').valid, false);
});

test('generateTicketId produces valid unique FESSA-26-XXXXXX codes', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 200; i += 1) {
    const id = generateTicketId();
    assert.match(id, /^FESSA-26-[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(isValidTicketIdFormat(id), true);
    seen.add(id);
  }
  assert.equal(seen.size, 200);
});

test('isValidTicketIdFormat validates FESSA ticket codes and rejects invalid input', () => {
  assert.equal(isValidTicketIdFormat(' fessa-26-7k9m2p '), true);
  assert.equal(isValidTicketIdFormat('FESSA-26-O01I23'), false);
  assert.equal(isValidTicketIdFormat('https://example.com'), false);
  assert.equal(isValidTicketIdFormat('2023005514'), false);
});

test('validateRegistrationInput accepts valid payload and rejects invalid fields', () => {
  const valid = validateRegistrationInput({
    fullName: '  Adebayo   Oluwaseun ',
    department: 'Architecture',
    level: '400L',
    matricNumber: '2022/001234',
    whatsappNumber: '0801 234 5678',
    contestantId: '3',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.fullName, 'Adebayo Oluwaseun');
    assert.equal(valid.data.matricNormalized, '2022001234');
    assert.equal(valid.data.contestantId, 3);
  }

  const direct = validateRegistrationInput({
    fullName: 'Chidi Nwosu',
    department: 'Building',
    level: '300L',
    matricNumber: '2023/004455',
    whatsappNumber: '+2348097391766',
    contestantId: 'none',
  });
  assert.equal(direct.ok, true);
  if (direct.ok) {
    assert.equal(direct.data.contestantId, null);
  }

  const badPhone = validateRegistrationInput({
    fullName: 'Test Student',
    department: 'Building',
    level: '200L',
    matricNumber: '2024/009999',
    whatsappNumber: '999',
    contestantId: 'none',
  });
  assert.equal(badPhone.ok, false);
});

test('excoAuth verifies configured password and rejects tampered or expired tokens', () => {
  const prevPassword = process.env.EXCO_PASSWORD;
  process.env.EXCO_PASSWORD = 'fessa-unit-test-secret';

  try {
    assert.equal(verifyExcoPassword('fessa-unit-test-secret'), true);
    assert.equal(verifyExcoPassword('wrong-password'), false);

    const now = 1_700_000_000_000;
    const token = createExcoSessionToken(now);
    assert.equal(verifyExcoSessionToken(token, now + 1000), true);
    assert.equal(verifyExcoSessionToken(token, now + 25 * 60 * 60 * 1000), false);

    const tampered = `${token.slice(0, -1)}x`;
    assert.equal(verifyExcoSessionToken(tampered, now + 1000), false);
    assert.equal(verifyExcoSessionToken('malformed', now + 1000), false);
  } finally {
    process.env.EXCO_PASSWORD = prevPassword;
  }
});
