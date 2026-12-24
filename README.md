# Watt-Wise

Watt-Wise is a home energy **estimator**. It calculates approximate electricity use from appliance power ratings and user-entered daily operating hours. It is not real-time monitoring, a smart-meter client, an official utility bill/tariff calculator, or an AI forecasting system.

## Selected stack

- React + TypeScript + Vite + Tailwind CSS
- Node.js + Express REST API
- Drizzle ORM + MySQL-compatible managed database
- Shared Zod validation and Decimal.js energy/cost calculations
- React Router, Axios, React Hook Form, Recharts, and Lucide icons

This is the end-to-end managed-project option approved for this build. It adapts the original ASP.NET Core / EF Core / SQL Server proposal to this environment's Node server and managed MySQL-compatible database.

## Requirements

- Node.js 22+
- pnpm 11.25.0 (pinned in `package.json`)
- The project's managed MySQL database capability, or an external MySQL-compatible database URL for local work

## Configuration

Copy `.env.example` to `.env` for a standalone local process. In the managed WebDev runtime, the platform injects `DATABASE_URL` for the provisioned MySQL-compatible database.

`DATABASE_URL` must be a MySQL URL including host, username, password, and database name. Do not commit real credentials. TLS is enabled by default for the database connection; `DB_SSL=false` is intended only for a local database. If the local host does not trust the server's CA, `DB_SSL_STRICT=false` relaxes certificate validation and should not be used in production.

Cookies default to `Secure; SameSite=None` for HTTPS Preview and production embedding. For plain-HTTP localhost only, set `COOKIE_SECURE=false`; never use that setting for a public HTTPS deployment. `API_PORT` defaults to 3001 for the API process.

## Install, migrate, develop

```bash
pnpm install
cp .env.example .env
pnpm db:generate
pnpm db:migrate
pnpm dev
```

The development command runs the Express API at `127.0.0.1:3001` and Vite at port `3000`; Vite proxies `/api` requests to Express. In a production container, Express honors the platform-provided `PORT` (default 3000). In the managed Preview, the platform should run the declared `pnpm dev` command on the configured Preview port. The database migration command is finite and should be run once when schema changes are introduced, not destructively on every application restart.

For a standalone production-style build:

```bash
pnpm build
NODE_ENV=production pnpm start
```

The Express app serves the Vite build from `dist/client` in production mode. A production host must supply `DATABASE_URL`, HTTPS, and `COOKIE_SECURE=true`.

## Accounts and privacy

Registration is username/password-based because the requirements explicitly ask for those fields. Passwords are hashed with Node's built-in scrypt function. Session tokens are random, stored only as SHA-256 hashes in the database, and returned only in an HttpOnly cookie. State-changing API requests require a double-submit CSRF token. Login and registration attempts are rate-limited. Every appliance/settings operation is scoped to the current user ID.

Create the first account on the `/register` page. This project does not use seeded production credentials and does not simulate successful login.

## Refreshing saved data

The database is the source of truth. Opening or refreshing a page automatically requests its latest saved data from the server; the Dashboard and Settings pages do not have a separate **Sync Now** action. Authenticated API responses are marked `Cache-Control: no-store` so a browser refresh does not reuse cached household data. Saving a setting or appliance remains an explicit server-confirmed write.

## Estimation rules

- Daily kWh = watts × hours per day ÷ 1,000.
- Appliance-period kWh = daily kWh × the appliance's entered period days.
- Approximate cost = kWh × the user-configured rate; without a configured rate, cost is unavailable (`--`).
- The dashboard and threshold comparison use a normalized 30-day reference (sum of daily appliance estimates × 30). Appliance records with unlike periods are shown as such in reports; their raw period-estimate sum is explicitly marked as mixed when applicable.
- Any weekly view is an assumed-constant estimate, not historical or measured usage; this version does not store date-stamped usage logs.

## Verification

Run `pnpm typecheck`, `pnpm test`, and `pnpm build`. Tests and checks should be reported only after those commands have actually run. Managed database migration and registration/CRUD integration behavior require an available `DATABASE_URL`; the app will fail closed with a clear server error if the database is unavailable.

`src/server/app.db.test.ts` is skipped unless `TEST_DATABASE_URL` is set. When enabled, it creates test users and appliance rows and does not automatically clean them up. Use only a separate, disposable, already-migrated MySQL test database; never point `TEST_DATABASE_URL` at the published application's database or other production data.

## Scope exclusions

No trained ML forecasting, OCR bill scanning, outage feed, smart-meter or IoT integration, appliance control, official Pakistani tariff/tax/slab computation, or solar control is implemented.
