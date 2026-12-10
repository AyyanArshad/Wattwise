import { randomBytes, createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler, type Request, type Response } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { z } from 'zod';
import Decimal from 'decimal.js';
import {
  applianceSchema,
  loginSchema,
  registerSchema,
  settingsSchema,
} from '../shared/validation';
import {
  calculateAppliance,
  calculateHouseholdDailyKwh,
  calculateHouseholdCost,
  calculateReferencePeriodKwh,
  compareToThreshold,
  REFERENCE_DAYS,
} from '../shared/energy';
import { normalizeApplianceName } from '../shared/applianceList';
import { db, pool } from './db/client';
import { appliances, sessions, userSettings, users } from './db/schema';
import { hashPassword, verifyPassword } from './security/password';
import { safeErrorSummary } from './security/safeErrorSummary';
import { SPA_FALLBACK_ROUTE } from './spaRoute';

declare global {
  namespace Express {
    interface Request {
      wattWiseUser?: { id: string; fullName: string; username: string; phoneNumber: string };
    }
  }
}

const app = express();
const sessionCookieName = 'wattwise_session';
const csrfCookieName = 'ww_csrf';
const sessionDurationMs = 30 * 24 * 60 * 60 * 1000;

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use((_request, response, next) => {
  response.locals.requestId = randomUUID();
  next();
});
app.use(express.json({ limit: '32kb' }));

function cookieAttributes(httpOnly: boolean): string {
  const secure = process.env.COOKIE_SECURE !== 'false';
  const sameSite = secure ? 'None' : 'Lax';
  return `Path=/; SameSite=${sameSite}${httpOnly ? '; HttpOnly' : ''}${secure ? '; Secure' : ''}`;
}

function setCookie(response: Response, name: string, value: string, maxAgeSeconds: number, httpOnly: boolean): void {
  response.append('Set-Cookie', `${name}=${encodeURIComponent(value)}; ${cookieAttributes(httpOnly)}; Max-Age=${maxAgeSeconds}`);
}

function clearCookie(response: Response, name: string, httpOnly: boolean): void {
  response.append('Set-Cookie', `${name}=; ${cookieAttributes(httpOnly)}; Max-Age=0`);
}

function getCookie(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;
  const entry = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!entry) return undefined;
  try {
    return decodeURIComponent(entry.slice(name.length + 1));
  } catch {
    return undefined;
  }
}

function digestToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function secureEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function csrfProtection(request: Request, response: Response, next: express.NextFunction): void {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    next();
    return;
  }
  const cookieToken = getCookie(request, csrfCookieName);
  const headerToken = request.header('x-csrf-token');
  if (!cookieToken || !headerToken || !secureEqual(cookieToken, headerToken)) {
    response.status(403).json({ error: { code: 'CSRF_INVALID', message: 'Your session check expired. Refresh the page and try again.' } });
    return;
  }
  next();
}

async function requireUser(request: Request, response: Response, next: express.NextFunction): Promise<void> {
  const token = getCookie(request, sessionCookieName);
  if (!token) {
    response.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Please log in to continue.' } });
    return;
  }
  const [result] = await db
    .select({ id: users.id, fullName: users.fullName, username: users.username, phoneNumber: users.phoneNumber })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, digestToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!result) {
    clearCookie(response, sessionCookieName, true);
    response.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Please log in to continue.' } });
    return;
  }
  request.wattWiseUser = result;
  next();
}

function normalizeUsername(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('en-US');
}

function validationError(response: Response, error: z.ZodError): void {
  response.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Please check the highlighted fields.',
      fields: error.flatten().fieldErrors,
    },
  });
}

async function createSession(userId: string, response: Response): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + sessionDurationMs);
  await db.insert(sessions).values({
    id: randomUUID(),
    userId,
    tokenHash: digestToken(token),
    expiresAt,
  });
  setCookie(response, sessionCookieName, token, Math.floor(sessionDurationMs / 1000), true);
}

function getUserId(request: Request): string {
  if (!request.wattWiseUser) throw new Error('Authenticated user context missing.');
  return request.wattWiseUser.id;
}

function normalizedAppliance(row: typeof appliances.$inferSelect, ratePerKwh: string | null) {
  const calculation = calculateAppliance({
    powerWatts: row.powerWatts,
    hoursPerDay: row.hoursPerDay,
    daysInPeriod: Number(row.daysInPeriod),
    ratePerKwh,
  });
  return {
    id: row.id,
    name: row.name,
    powerWatts: row.powerWatts,
    hoursPerDay: row.hoursPerDay,
    daysInPeriod: Number(row.daysInPeriod),
    dailyKwh: calculation.dailyKwh,
    periodKwh: calculation.periodKwh,
    estimatedCost: calculation.estimatedCost,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function loadSettings(userId: string) {
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return settings ?? null;
}

async function loadAppliances(userId: string) {
  return db.select().from(appliances).where(eq(appliances.userId, userId)).orderBy(desc(appliances.createdAt));
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many sign-in attempts. Wait a few minutes and try again.' } },
});

app.get('/api/health', (_request, response) => {
  response.json({ data: { status: 'ok' } });
});

app.get('/api/auth/csrf', (_request, response) => {
  const token = randomBytes(32).toString('base64url');
  setCookie(response, csrfCookieName, token, 60 * 60 * 24, false);
  response.json({ data: { csrfToken: token } });
});

app.use('/api', csrfProtection);

app.post('/api/auth/register', authLimiter, async (request, response) => {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error);
  const input = parsed.data;
  const userId = randomUUID();
  const normalizedUsername = normalizeUsername(input.username);
  const [csrfToken] = [getCookie(request, csrfCookieName)];
  if (!csrfToken) return response.status(403).json({ error: { code: 'CSRF_INVALID', message: 'Refresh the page and try again.' } });

  try {
    const passwordHash = await hashPassword(input.password);
    const sessionToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + sessionDurationMs);
    await db.transaction(async (transaction) => {
      await transaction.insert(users).values({
        id: userId,
        fullName: input.fullName,
        username: input.username,
        usernameNormalized: normalizedUsername,
        phoneNumber: input.phoneNumber,
        passwordHash,
      });
      await transaction.insert(userSettings).values({ id: randomUUID(), userId, ratePerKwh: null, currencyLabel: 'PKR' });
      await transaction.insert(sessions).values({
        id: randomUUID(),
        userId,
        tokenHash: digestToken(sessionToken),
        expiresAt,
      });
    });
    setCookie(response, sessionCookieName, sessionToken, Math.floor(sessionDurationMs / 1000), true);
    return response.status(201).json({ data: { user: { id: userId, fullName: input.fullName, username: input.username, phoneNumber: input.phoneNumber } } });
  } catch (error) {
    const candidate = error as { code?: string; errno?: number };
    if (candidate.code === 'ER_DUP_ENTRY' || candidate.errno === 1062) {
      return response.status(409).json({ error: { code: 'USERNAME_EXISTS', message: 'That username is already in use. Choose another.' } });
    }
    throw error;
  }
});

app.post('/api/auth/login', authLimiter, async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error);
  const normalizedUsername = normalizeUsername(parsed.data.username);
  const [user] = await db.select().from(users).where(eq(users.usernameNormalized, normalizedUsername)).limit(1);
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return response.status(401).json({ error: { code: 'LOGIN_FAILED', message: 'Username or password is incorrect.' } });
  }
  await createSession(user.id, response);
  return response.json({ data: { user: { id: user.id, fullName: user.fullName, username: user.username, phoneNumber: user.phoneNumber } } });
});

app.post('/api/auth/logout', requireUser, async (request, response) => {
  const token = getCookie(request, sessionCookieName);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, digestToken(token)));
  clearCookie(response, sessionCookieName, true);
  clearCookie(response, csrfCookieName, false);
  return response.json({ data: { loggedOut: true } });
});

app.get('/api/auth/me', requireUser, (request, response) => {
  response.json({ data: { user: request.wattWiseUser } });
});

app.get('/api/appliances', requireUser, async (request, response) => {
  const userId = getUserId(request);
  const [records, settings] = await Promise.all([loadAppliances(userId), loadSettings(userId)]);
  response.json({ data: records.map((record) => normalizedAppliance(record, settings?.ratePerKwh ?? null)) });
});

app.get('/api/appliances/:id', requireUser, async (request, response) => {
  const userId = getUserId(request);
  const applianceId = String(request.params.id);
  const [record] = await db.select().from(appliances).where(and(eq(appliances.id, applianceId), eq(appliances.userId, userId))).limit(1);
  if (!record) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appliance not found.' } });
  const settings = await loadSettings(userId);
  return response.json({ data: normalizedAppliance(record, settings?.ratePerKwh ?? null) });
});

app.post('/api/appliances', requireUser, async (request, response) => {
  const parsed = applianceSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error);
  const userId = getUserId(request);
  const input = parsed.data;
  const nameNormalized = normalizeApplianceName(input.name);
  const [existing] = await db.select({ id: appliances.id }).from(appliances)
    .where(and(eq(appliances.userId, userId), eq(appliances.nameNormalized, nameNormalized))).limit(1);
  if (existing) return response.status(409).json({ error: { code: 'DUPLICATE_APPLIANCE', message: 'An appliance with this name already exists.' } });
  const id = randomUUID();
  try {
    await db.insert(appliances).values({
      id,
      userId,
      name: input.name,
      nameNormalized,
      powerWatts: input.powerWatts.toFixed(3),
      hoursPerDay: input.hoursPerDay.toFixed(2),
      daysInPeriod: String(input.daysInPeriod),
    });
  } catch (error) {
    const candidate = error as { code?: string; errno?: number };
    if (candidate.code === 'ER_DUP_ENTRY' || candidate.errno === 1062) {
      return response.status(409).json({ error: { code: 'DUPLICATE_APPLIANCE', message: 'An appliance with this name already exists.' } });
    }
    throw error;
  }
  const [saved] = await db.select().from(appliances).where(eq(appliances.id, id)).limit(1);
  const settings = await loadSettings(userId);
  return response.status(201).json({ data: normalizedAppliance(saved, settings?.ratePerKwh ?? null) });
});

app.put('/api/appliances/:id', requireUser, async (request, response) => {
  const parsed = applianceSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error);
  const userId = getUserId(request);
  const existingId = String(request.params.id);
  const input = parsed.data;
  const nameNormalized = normalizeApplianceName(input.name);
  const [record] = await db.select({ id: appliances.id }).from(appliances)
    .where(and(eq(appliances.id, existingId), eq(appliances.userId, userId))).limit(1);
  if (!record) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appliance not found.' } });
  const [duplicate] = await db.select({ id: appliances.id }).from(appliances)
    .where(and(eq(appliances.userId, userId), eq(appliances.nameNormalized, nameNormalized), ne(appliances.id, existingId))).limit(1);
  if (duplicate) return response.status(409).json({ error: { code: 'DUPLICATE_APPLIANCE', message: 'An appliance with this name already exists.' } });
  await db.update(appliances).set({
    name: input.name,
    nameNormalized,
    powerWatts: input.powerWatts.toFixed(3),
    hoursPerDay: input.hoursPerDay.toFixed(2),
    daysInPeriod: String(input.daysInPeriod),
  }).where(and(eq(appliances.id, existingId), eq(appliances.userId, userId)));
  const [saved] = await db.select().from(appliances).where(and(eq(appliances.id, existingId), eq(appliances.userId, userId))).limit(1);
  const settings = await loadSettings(userId);
  return response.json({ data: normalizedAppliance(saved, settings?.ratePerKwh ?? null) });
});

app.delete('/api/appliances/:id', requireUser, async (request, response) => {
  const userId = getUserId(request);
  const applianceId = String(request.params.id);
  const [record] = await db.select({ id: appliances.id }).from(appliances)
    .where(and(eq(appliances.id, applianceId), eq(appliances.userId, userId))).limit(1);
  if (!record) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appliance not found.' } });
  await db.delete(appliances).where(and(eq(appliances.id, applianceId), eq(appliances.userId, userId)));
  return response.json({ data: { deleted: true } });
});

app.get('/api/settings', requireUser, async (request, response) => {
  const settings = await loadSettings(getUserId(request));
  if (!settings) return response.status(500).json({ error: { code: 'SETTINGS_MISSING', message: 'Settings could not be loaded.' } });
  return response.json({ data: settings });
});

app.put('/api/settings', requireUser, async (request, response) => {
  const parsed = settingsSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error);
  const userId = getUserId(request);
  await db.update(userSettings).set({
    ratePerKwh: parsed.data.ratePerKwh.toFixed(4),
    currencyLabel: parsed.data.currencyLabel.toUpperCase(),
  }).where(eq(userSettings.userId, userId));
  const settings = await loadSettings(userId);
  return response.json({ data: settings });
});

app.put('/api/threshold', requireUser, async (request, response) => {
  const candidate = z.object({ dailyThresholdKwh: z.coerce.number().finite().nonnegative('Threshold must be zero or greater.') }).safeParse(request.body);
  if (!candidate.success) return validationError(response, candidate.error);
  const userId = getUserId(request);
  await db.update(userSettings).set({ dailyThresholdKwh: candidate.data.dailyThresholdKwh.toFixed(4) }).where(eq(userSettings.userId, userId));
  const settings = await loadSettings(userId);
  return response.json({ data: settings });
});

app.delete('/api/threshold', requireUser, async (request, response) => {
  await db.update(userSettings).set({ dailyThresholdKwh: null }).where(eq(userSettings.userId, getUserId(request)));
  const settings = await loadSettings(getUserId(request));
  return response.json({ data: settings });
});

app.get('/api/dashboard/summary', requireUser, async (request, response) => {
  const userId = getUserId(request);
  const [records, settings] = await Promise.all([loadAppliances(userId), loadSettings(userId)]);
  const dailyKwh = calculateHouseholdDailyKwh(records.map((record) => ({ powerWatts: record.powerWatts, hoursPerDay: record.hoursPerDay })));
  const referenceKwh = calculateReferencePeriodKwh(dailyKwh, REFERENCE_DAYS);
  const threshold = compareToThreshold(referenceKwh, settings?.dailyThresholdKwh ?? null, REFERENCE_DAYS);
  const breakdown = records.map((record) => {
    const calculation = calculateAppliance({ powerWatts: record.powerWatts, hoursPerDay: record.hoursPerDay, daysInPeriod: Number(record.daysInPeriod), ratePerKwh: settings?.ratePerKwh ?? null });
    return { id: record.id, name: record.name, dailyKwh: calculation.dailyKwh, periodKwh: calculation.periodKwh, referenceKwh: calculateReferencePeriodKwh(calculation.dailyKwh).toString(), estimatedCost: calculation.estimatedCost };
  }).sort((left, right) => Number(right.referenceKwh) - Number(left.referenceKwh) || left.name.localeCompare(right.name));
  return response.json({ data: {
    totalAppliances: records.length,
    dailyEstimatedKwh: dailyKwh.toString(),
    referenceDays: REFERENCE_DAYS,
    referenceEstimatedKwh: referenceKwh.toString(),
    estimatedCost: calculateHouseholdCost(referenceKwh, settings?.ratePerKwh ?? null),
    ratePerKwh: settings?.ratePerKwh ?? null,
    currencyLabel: settings?.currencyLabel ?? 'PKR',
    dailyThresholdKwh: settings?.dailyThresholdKwh ?? null,
    threshold,
    appliances: breakdown,
    estimateDisclaimer: 'Estimates use the appliance details and assumptions you provided; they are not measured readings or an official bill.',
  } });
});

app.get('/api/reports/summary', requireUser, async (request, response) => {
  const userId = getUserId(request);
  const [records, settings] = await Promise.all([loadAppliances(userId), loadSettings(userId)]);
  const rows = records.map((record) => ({ ...normalizedAppliance(record, settings?.ratePerKwh ?? null), name: record.name }));
  const totalRecordPeriodKwh = rows.reduce((total, row) => total.plus(row.periodKwh), new Decimal(0)).toString();
  const totalRecordCost = settings?.ratePerKwh == null ? null : calculateHouseholdCost(totalRecordPeriodKwh, settings.ratePerKwh);
  const dailyKwh = calculateHouseholdDailyKwh(records.map((record) => ({ powerWatts: record.powerWatts, hoursPerDay: record.hoursPerDay })));
  const referenceKwh = calculateReferencePeriodKwh(dailyKwh, REFERENCE_DAYS);
  const periodValues = new Set(records.map((record) => Number(record.daysInPeriod)));
  const threshold = compareToThreshold(referenceKwh, settings?.dailyThresholdKwh ?? null, REFERENCE_DAYS);
  return response.json({ data: {
    appliances: rows,
    totalAppliances: records.length,
    totalRecordPeriodKwh,
    totalRecordCost,
    hasMixedPeriods: periodValues.size > 1,
    referenceDays: REFERENCE_DAYS,
    referenceDailyKwh: dailyKwh.toString(),
    referenceKwh: referenceKwh.toString(),
    referenceCost: calculateHouseholdCost(referenceKwh, settings?.ratePerKwh ?? null),
    ratePerKwh: settings?.ratePerKwh ?? null,
    currencyLabel: settings?.currencyLabel ?? 'PKR',
    dailyThresholdKwh: settings?.dailyThresholdKwh ?? null,
    threshold,
    assumptions: 'Each appliance estimate uses its own entered days-in-period value. Normalized household comparisons use the estimated daily baseline projected across 30 days; usage is assumed constant and is not historical or measured.',
  } });
});

app.get('/api/reports/appliance-consumption', requireUser, async (request, response) => {
  const userId = getUserId(request);
  const [records, settings] = await Promise.all([loadAppliances(userId), loadSettings(userId)]);
  return response.json({ data: records.map((record) => normalizedAppliance(record, settings?.ratePerKwh ?? null)) });
});

app.post('/api/sync', requireUser, async (request, response) => {
  const userId = getUserId(request);
  await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  await Promise.all([loadSettings(userId), loadAppliances(userId)]);
  return response.json({ data: { status: 'synced', syncedAt: new Date().toISOString() } });
});

app.use('/api', (_request, response) => {
  response.status(404).json({ error: { code: 'NOT_FOUND', message: 'This API route was not found.' } });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static('dist/client', { index: false }));
  app.get(SPA_FALLBACK_ROUTE, (_request, response, next) => {
    response.sendFile('index.html', { root: 'dist/client' }, (error) => error && next(error));
  });
}

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const requestId = typeof response.locals.requestId === 'string' ? response.locals.requestId : 'unavailable';
  console.error('Request failed:', JSON.stringify({ requestId, ...safeErrorSummary(error) }));
  if (response.headersSent) return;
  response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } });
};
app.use(errorHandler);

export { app, pool };
