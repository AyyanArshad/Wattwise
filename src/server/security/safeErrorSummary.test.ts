import { describe, expect, it } from 'vitest';
import { safeErrorSummary } from './safeErrorSummary';

describe('safe server error summaries', () => {
  it('keeps safe database diagnostics while excluding SQL messages and sensitive parameters', () => {
    const privateParameter = 'do-not-log-password-derived-data';
    const databaseError = Object.assign(new Error(`Query parameters included ${privateParameter}`), {
      code: 'ER_DATA_TOO_LONG',
      errno: 1406,
      sqlState: '22001',
    });
    const wrappedError = Object.assign(new Error(`Failed SQL query with ${privateParameter}`), {
      name: 'DrizzleQueryError',
      cause: databaseError,
    });

    const summary = safeErrorSummary(wrappedError);
    expect(summary).toEqual({ type: 'DrizzleQueryError', code: 'ER_DATA_TOO_LONG', errno: 1406, sqlState: '22001' });
    expect(JSON.stringify(summary)).not.toContain(privateParameter);
  });
});
