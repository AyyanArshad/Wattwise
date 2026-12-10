import { describe, expect, it } from 'vitest';
import { hashPassword, PASSWORD_HASH_COLUMN_LENGTH, verifyPassword } from './password';

describe('password hash persistence', () => {
  it('keeps the scrypt hash within the declared MySQL column width', async () => {
    const password = 'temporary-unit-test-password';
    const hash = await hashPassword(password);

    expect(hash.length).toBe(168);
    expect(hash.length).toBeLessThanOrEqual(PASSWORD_HASH_COLUMN_LENGTH);
    expect(await verifyPassword(password, hash)).toBe(true);
  });
});
