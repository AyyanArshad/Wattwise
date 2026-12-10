export interface SafeErrorSummary {
  type: string;
  code?: string;
  errno?: number;
  sqlState?: string;
}

/** Extract only stable, non-sensitive error metadata; never return messages, SQL, or parameters. */
export function safeErrorSummary(error: unknown): SafeErrorSummary {
  const summary: SafeErrorSummary = { type: 'UnknownError' };
  const visited = new Set<object>();
  let current: unknown = error;

  for (let depth = 0; depth < 5; depth += 1) {
    if (!current || typeof current !== 'object' || visited.has(current)) break;
    visited.add(current);

    const item = current as {
      name?: unknown;
      code?: unknown;
      errno?: unknown;
      sqlState?: unknown;
      cause?: unknown;
    };

    if (summary.type === 'UnknownError' && typeof item.name === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(item.name)) {
      summary.type = item.name;
    }
    if (summary.code === undefined && typeof item.code === 'string' && /^[A-Z0-9_]{1,64}$/.test(item.code)) {
      summary.code = item.code;
    }
    if (summary.errno === undefined && typeof item.errno === 'number' && Number.isInteger(item.errno)) {
      summary.errno = item.errno;
    }
    if (summary.sqlState === undefined && typeof item.sqlState === 'string' && /^[A-Z0-9]{5}$/.test(item.sqlState)) {
      summary.sqlState = item.sqlState;
    }

    current = item.cause;
  }

  return summary;
}
