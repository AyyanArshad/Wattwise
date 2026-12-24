# Watt-Wise — Implementation and Design Plan

## Product and engineering decisions

Watt-Wise will be an estimates-only, multi-user home energy application. It will not imply live meter readings, official tariff calculations, AI forecasting, or measured usage history. This project uses the user's selected **Option 2**: React/TypeScript with a managed Node server and the platform's MySQL-compatible database. It therefore intentionally replaces the original ASP.NET Core/EF Core/SQL Server backend request. No .NET/SQL Server runtime is available in the current environment.

The attached specification explicitly requires username/password registration, so authentication will be application-owned rather than Manus OAuth. Passwords will be hashed using Node's built-in scrypt; sessions will use high-entropy random tokens stored as hashes in MySQL, HttpOnly cookies, CSRF protection for state-changing requests, authentication rate limits, and strict per-user record ownership. Cookies will use the attributes required for HTTPS Preview embedding, with a narrowly scoped localhost-development mode.

## Application architecture

A TypeScript monorepo will contain a React/Vite browser client and a Node/Express REST API, built and deployed together. In development, Vite serves the client on the project's primary preview port and proxies `/api` to the API process; in production, Express serves the compiled client and API from one container. API requests will use same-origin paths. The backend will be the authority for validation, persistence, calculations, authorization, and sync status; user-visible success will follow a confirmed server response.

Use Drizzle ORM with its MySQL driver and committed SQL migrations against the managed `DATABASE_URL`. A bounded connection pool will close idle connections before the platform's idle timeout. Core tables: `users`, `sessions`, `appliances`, and `user_settings`. Appliance name uniqueness will be enforced per user using an application-normalized name plus a database unique key. Settings are one-to-one with users; an unset electricity rate stays null until the user configures it. Currency defaults to `PKR`; the threshold is nullable. Decimal inputs and persisted rates use explicit decimal precision. All data access for private records is scoped to the authenticated user ID.

### Suggested project structure

- `src/client/`: React application, routed pages, layout, shared UI, accessible chart components, forms, and API hooks.
- `src/server/`: Express app, route/controller modules, authentication/session middleware, services, validation, database access, and centralized errors.
- `src/shared/`: API types, Zod schemas, and pure energy/cost/threshold calculations shared by preview UI and server.
- `src/server/db/schema/` and `src/server/db/migrations/`: normalized MySQL schema and additive migrations.
- `tests/`: calculation, API behavior, and authorization/isolation tests.
- Root config: Vite, TypeScript, Tailwind, route manifest, package-manager pin, runtime scripts, and environment examples.

## Calculation and reporting semantics

A single shared calculation module will implement daily kWh = watts × hours/day ÷ 1000, period kWh = daily kWh × days, and cost = period kWh × configured rate. It will use decimal arithmetic rather than imprecise binary floating point for money; totals use underlying precision, kWh display rounds to one decimal, and costs round consistently to whole currency units. No rate means no cost (`--`), never an invented price.

Appliance records retain their own `daysInPeriod`, so list/report rows show each appliance's stated estimate period. Since summing unlike periods can mislead, the dashboard's household comparison and threshold status will use a consistent **30-day reference**: sum of each appliance's estimated daily use × 30, compared with daily threshold × 30. Reports will show the sum of per-record estimates alongside an explicit note when record periods differ, and a separate normalized 30-day estimate for an apples-to-apples household comparison. A weekly chart, if included, will be labelled as a constant estimated daily baseline—not historical or measured usage. No date-stamped readings are introduced in this version.

## Feature scope

- Registration, login, logout, and `/me`; Pakistani phone input support; password visibility and validation; no plain-text passwords or fake production/demo login.
- Dashboard with saved settings, period labels, estimate disclaimer, totals, status text, appliance comparison, quick actions, empty state, and honest synchronization timestamps/states.
- Appliance add/edit/delete with server persistence, per-household case-insensitive duplicate checks, inline live preview, search, stable kWh sorting, loading/errors, and delete confirmation.
- Reports with assumptions, appliance breakdown, totals, consumption bar/donut charts, threshold comparison, honest empty state, and downloadable plain-text summary generated from current API data.
- Daily threshold setting/clearing, weekly and 30-day derived values, zero-safe status/progress display, and consistent 30-day comparison.
- Settings for a configured electricity rate and 1–5 letter currency label, immediate derived-cost refresh after server confirmation, automatic read on page load/refresh, and confirmed logout.
- Responsive desktop/mobile navigation, keyboard-accessible forms and dialogs, readable status text not reliant on color, accessible chart labels, and route metadata.

## Interface design

Three restrained directions considered: calm Swiss energy ledger (0.07), warm editorial household guide (0.05), and dark industrial meter console (0.03). **Selected: calm Swiss energy ledger**, using the supplied navy `#102A43`, blue `#2563EB`, teal `#14B8A6`, pale background `#F5F8FC`, and clear status colors. The intent is trustworthy and analytical without looking like a utility control room. Layout uses a compact collapsible side rail, a clear top context bar, left-aligned page content, and data-dense but breathable cards/tables rather than oversized empty hero sections. Signature motifs: a custom geometric bolt/energy mark, small teal estimate indicators, and thin period/reference labels adjacent to key numbers. Motion is subtle and limited to navigation/state feedback; reduced-motion preferences are honored.

Typography uses a legible modern sans-serif hierarchy with tabular numerals for consumption/cost. Brand essence: a clear household energy ledger for people estimating appliance use; **practical, candid, reassuring**. Voice favors precise, assumption-aware labels: “Estimated from your appliance inputs” and “Set a rate to see approximate costs.” The logo is a simple bolt nested in a rounded geometric ring, paired with a custom Watt-Wise wordmark treatment.

## Dependencies and deployment

Use React, TypeScript, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React, React Hook Form, Zod, Express, Drizzle ORM, `mysql2`, and a decimal arithmetic library. Keep server-only dependencies out of browser bundles. Do not require external API keys. Provide `.env.example` with non-secret names/placeholders only; the managed database URL remains platform-injected. A development account seed, if used, must be explicitly development-only and documented; otherwise registration is the entry flow. Development migrations run as a finite command and are not silently replayed on every restart. The dev server is declared through WebDev runtime configuration after meaningful application content exists.

## Material constraints

- Managed storage is MySQL-compatible, not SQL Server, and development shares its database with publication. Use additive, deterministic migrations; test database operations without destructive writes to shared data.
- The managed project is currently empty, so framework, dependencies, UI, schema, and API all need to be created.
- No real weekly usage history, tariff/slab/tax computation, meter integration, IoT, solar control, OCR, or ML forecasting is in scope.
- The project is not published by this plan. Any unconfigured deployment or platform auth limitations will be reported, not represented as completed functionality.
