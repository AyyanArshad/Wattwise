# Watt-Wise — Current Architecture

## Application structure

Watt-Wise is a full-stack TypeScript application. The browser client uses React, React Router, Vite, and shared Zod validation and Decimal.js energy calculations. The Node.js/Express API serves `/api` routes and, in production, the built client from the same container. Development uses Vite for the client and proxies API calls to Express.

## Data and security

Drizzle ORM with `mysql2` connects to the MySQL-compatible database through `DATABASE_URL`. The database stores user accounts, hashed passwords, hashed session tokens, appliances, and user settings. Password hashing uses Node scrypt; browser sessions use HttpOnly cookies; state-changing requests use CSRF protection; authentication is rate-limited. Protected record operations are scoped to the authenticated user. API responses are marked `Cache-Control: no-store`, and page load/refresh fetches current user-scoped data.

Shared schemas validate appliance, settings, and threshold inputs before persistence. Numeric limits are: 0.001–100,000 W per appliance, 0–24 hours/day, 1–366 days, 0–10,000 per-kWh rate, and 0–10,000 kWh daily threshold. Blank threshold input disables the threshold; a configured zero is valid.

## Build and runtime

`pnpm build` typechecks and creates `dist/client`. The production Express process honors the platform `PORT` and reads `DATABASE_URL` at runtime. Database migrations are run as an explicit operation, not silently on every application startup. `.env.example` contains development placeholders only; real credentials must remain outside Git.

## Test isolation

The default automated suite runs without a database. `src/server/app.db.test.ts` is skipped unless `TEST_DATABASE_URL` is set. When enabled, it creates test users and appliance rows and does not automatically clean them up; use only a disposable, isolated, migrated test database, never the live database.
