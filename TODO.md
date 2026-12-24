# Watt-Wise implementation outcomes

Status key: `[ ]` open, `[x]` complete only after implementation evidence exists.

## 1. Application architecture, data boundaries, and truthful product positioning

- [ ] Build a cohesive responsive React + TypeScript application with a Node/Express REST API and persistent managed MySQL data; do not deliver a landing page, static dashboard, disconnected screens, or fake functionality.

- [ ] Keep frontend modules, shared business logic, API/services, database schema/migrations, validation, and centralized backend errors in distinct maintainable modules.

- [ ] Describe the product as an educational electricity consumption estimator based on user-provided assumptions; do not claim real-time monitoring, an official bill/tariff, smart-meter data, an actual AI model, measured historical readings, or appliance control.

- [ ] Keep all user-owned appliance and settings data isolated by the authenticated user on every API operation.

- [ ] Use environment-based configuration; do not commit production credentials or secrets.

## 2. Registration, login, sessions, and logout

- [ ] Provide registration fields for full name, username, Pakistani phone number, password, and confirm password; support Pakistani formats including `03XXXXXXXXX`; do not request CNIC, meter number, or unnecessary sensitive data.

- [ ] Enforce unique usernames; validate every field, password confirmation, and required fields with understandable errors; never store passwords in plain text.

- [ ] Provide login with username/password, password hidden by default, show/hide control, required-field validation, loading state, clear failure message, Login button, and Create Account link.

- [ ] On successful login navigate to the dashboard; on failure remain on login. Do not silently simulate login or authentication in production.

- [ ] Use secure password hashing and server-validated sessions; protect browser state-changing requests against CSRF; apply secure cookie settings and rate limits where appropriate; do not log passwords/tokens.

- [ ] Provide `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`; logout must invalidate the server session, clear client auth state, and navigate to login only after success.

- [ ] Confirm logout with the message `Are you sure you want to log out? Your appliance records stay saved.` and Yes, Log Out / Cancel actions.

## 3. Shared energy and cost calculation behavior

- [ ] Use one reusable calculation module for both client preview and backend results: daily kWh = watts × hours/day ÷ 1000; period kWh = daily kWh × days in period; estimated cost = period kWh × configured rate/kWh.

- [ ] Support decimal hours and decimal-capable values; reject negative power; require hours from 0 through 24; require days to be a positive whole number.

- [ ] Preserve calculation precision internally and avoid careless binary floating-point financial calculations; compute totals before display rounding; display kWh to one decimal and costs to whole currency units with consistent rounding.

- [ ] Never calculate cost without a configured rate, confuse W with kW, or present estimated energy as measured usage.

- [ ] Include the illustrative check: fan, 75 W × 8 h/day × 30 days = 18 kWh; at an explicitly illustrative PKR 50/kWh, estimated cost = PKR 900.

## 4. Appliance CRUD, search, and sorting

- [ ] Provide appliance fields: name, power rating in watts, hours per day, and days in period, with helpful placeholders/descriptions.

- [ ] Reject empty names; power must be 0.001–100,000 W; hours must be 0–24 inclusive and decimal hours must work; days must be a positive whole number from 1–366.

- [ ] Reject duplicate appliance names case-insensitively within the same household and show `An appliance with this name already exists.`; show specific field errors including `Enter an appliance name.`, `Enter at least 0.001 watts.`, the 100,000 W upper-bound error, `Hours must be from 0 to 24.`, and the 1–366 whole-day errors.

- [ ] Preview daily energy, period energy, estimated cost, and configured rate as valid inputs change; show placeholders for incomplete/invalid inputs.

- [ ] Persist add/edit/delete through the API and database; show success only after server confirmation; preserve entered form data after a failed save; do not replace edited/deleted UI data before successful persistence.

- [ ] Edit prepopulates current values; Cancel leaves the persisted record unchanged. Delete requires confirmation: `Delete [Appliance Name]? It will be removed from your list and totals. This cannot be undone.` with Yes, Delete / Cancel; failed deletion keeps the record and shows an error.

- [ ] Each appliance record displays name, watts, hours/day, days, estimated kWh, estimated cost, edit, and delete.

- [ ] Search by appliance name is case-insensitive, trims leading/trailing whitespace, updates while typing, has an understandable no-results state, and clearing restores all records.

- [ ] Sort by Highest kWh first (default) or Lowest kWh first, using estimated kWh and alphabetical appliance name for ties; changing sort keeps the search filter.

- [ ] Provide authenticated `GET /api/appliances`, `GET /api/appliances/{id}`, `POST /api/appliances`, `PUT /api/appliances/{id}`, and `DELETE /api/appliances/{id}` behavior with appropriate status codes and user scoping.

## 5. Dashboard and household summary

- [ ] Show `Welcome back!` and `Here's an overview of your household energy consumption.` plus an explicit estimate-period label.

- [ ] Show saved rate, currency, calculation period, and an estimate disclaimer; values must reflect persisted settings and actual appliance records.

- [ ] Show total estimated consumption (kWh and period), estimated cost in configured currency (or `--` if no rate is configured), and number of saved appliances.

- [ ] Show threshold states `Within Limit`, `Limit Reached`, or `No Threshold Set`, with estimate, applicable threshold, and remaining allowance or exceedance; never use color alone to communicate status.

- [ ] Show appliances in descending consumption order in a horizontal bar chart, with name and kWh units; clicking a bar opens that appliance's detail/edit view.

- [ ] Provide working quick actions for Add Appliance, View Appliances, View Reports, and Configure Threshold.

- [ ] Show a loading state while the dashboard fetches, then show Synced and the last successful refresh time only after the API read succeeds. Browser refresh loads current user-scoped server data without relying on a cached response. On failure, preserve any already-loaded summary and show an honest error; there is no manual Sync Now action.

- [ ] Empty state says `No appliances yet.` and `Start tracking your electricity consumption by adding your first appliance.`, has a prominent Add Appliance button, and shows zero consumption/count without fake records.

## 6. Reporting period consistency and threshold comparisons

- [ ] Appliance estimates can have different `daysInPeriod`; never compare unlike periods as if they were identical.

- [ ] Use a consistent 30-day dashboard/threshold reference: household estimated 30-day consumption = sum of daily appliance estimates × 30; monthly threshold = daily threshold × 30.

- [ ] For reports, show each appliance's own stated period and period estimate; make mismatched per-record periods clear and provide a normalized 30-day aggregate for like-for-like comparisons.

- [ ] Threshold warning condition is estimated consumption >= applicable threshold. If no threshold exists, do not show a warning.

- [ ] If threshold is zero, avoid division by zero and display a readable textual state instead of an invalid percentage.

## 7. Reports, charts, and text export

- [ ] Provide a Reports page with saved rate/currency, appliance-specific calculation periods, and estimate disclaimer.

- [ ] Show table columns Appliance, Power (W), Hours/day, Days, Estimated kWh, and Estimated cost; include total consumption and total cost that match the underlying appliance calculations and configured-rate rule.

- [ ] Provide a responsive appliance consumption horizontal bar chart and pie/donut chart of each appliance's share of total; both use actual API data, units, useful tooltips, accessible labels, and empty-data handling.

- [ ] If a weekly chart is present, label it as an estimated daily baseline assumed constant; do not fabricate dated readings or call it historical/measured consumption. Actual usage logs are out of scope.

- [ ] Compare total 30-day estimated kWh to the 30-day threshold, show status and remaining/exceeded amount.

- [ ] Provide Save Text Summary that produces a readable plain-text export with names, watts, hours/day, days, estimated kWh/cost, total kWh/cost, currency, rate, calculation assumptions, and estimate disclaimer; only report export success if the file operation succeeds.

## 8. Threshold management

- [ ] Provide a separate Threshold page to set, save, and clear a daily kWh threshold; accept decimals from 0 through 10,000 kWh, reject negative, non-numeric, and larger values, and treat blank as disabled.

- [ ] Show read-only weekly threshold = daily threshold × 7 and monthly estimate = daily threshold × 30; clearly label the monthly calculation as an estimate based on 30 days.

- [ ] Compare estimated period use against daily threshold × relevant period days only when periods are consistent; use the common 30-day reference for standard dashboard comparisons.

- [ ] Show `Within Limit`, `Limit Reached`, or `No Threshold Set`, plus a zero-safe usage ring/progress display with estimated consumption, threshold, and percent used where meaningful.

- [ ] Save/Clear only updates saved UI status after a successful backend response.

## 9. Settings and synchronization

- [ ] Provide a Settings page with electricity rate/kWh (required when saving settings, numeric, 0–10,000 inclusive, decimals supported) and editable currency label of 1–5 letters; default currency label is `PKR`.

- [ ] Explain currency is a display label only and is not an official tariff or currency conversion; changing the rate recalculates all derived costs.

- [ ] Persist settings in MySQL; success appears only after confirmed persistence; if rate is unset, estimated cost remains `--` rather than invented.

- [ ] Show API connection state, last successful server response time, and truthful status. Do not show a manual Sync Now control; opening or refreshing the website fetches current saved data automatically, and errors must not be presented as a successful sync.

- [ ] Provide `GET /api/settings`, `PUT /api/settings`, `GET /api/dashboard/summary`, `GET /api/reports/summary`, and `GET /api/reports/appliance-consumption`, all authenticated and user-scoped.

## 10. Persistence, schema, API safety, and error handling

- [ ] Persist users, appliances, settings, and sessions in normalized MySQL tables; unique username; per-user case-insensitive appliance uniqueness; one settings record per user; correct foreign keys, useful indexes, and explicit delete behavior.

- [ ] Store source inputs rather than independently editable calculated energy/cost fields; use appropriate decimal precision.

- [ ] Validate DTOs in the backend as well as forms in the client. Handle missing records, invalid inputs, duplicate names, unauthorized access, database failures, and unexpected exceptions with safe, consistent responses and suitable HTTP status codes; never expose stack traces.

- [ ] Configure same-origin/API security and CORS only as required for the actual frontend origin; use HTTPS outside local development; use parameterized/ORM database calls; keep secrets out of source control.

- [ ] For important operations provide loading indicators, disabled submit buttons, empty/error states, confirmation dialogs, retry options where appropriate, and success notifications only after server confirmation; prevent duplicate submissions.

- [ ] Show accurate server errors such as `Unable to connect to the server.` or `Please try again.` where appropriate; do not imply a refresh or save succeeded when the request failed.

## 11. Responsive design, accessibility, and navigation

- [ ] Primary navigation contains working Home, Appliances, Reports, Threshold, and Settings routes, with active route highlight; login/register routes are available when logged out.

- [ ] Desktop has fixed/collapsible left navigation, a page header/context, suitable multi-column cards, responsive tables/charts, and no unnecessarily large blank space.

- [ ] Tablet navigation/cards adapt; mobile has compact navigation, single-column cards, scrollable/card-based tables, touch-friendly controls, and readable forms/labels.

- [ ] Maintain legible contrast, keyboard navigation, visible focus, labelled controls, scalable text, accessible chart descriptions, and text status that does not rely on color.

- [ ] Honor reduced-motion settings and keep animations subtle; avoid excessive gradients, glass effects, and decorative elements.

## 12. Project configuration, operations, and environment documentation

- [ ] Include a browser route manifest listing every client page route and keep it in sync with the application.

- [ ] Provide `.env.example` with names and safe placeholders only, plus README setup instructions and exact commands for frontend/server/database migration/startup; document the managed MySQL dependency and required runtime configuration.

- [ ] Declare the WebDev managed runtime command only after meaningful application content is available; verify the service responds on the configured port.

- [ ] Do not publish as part of implementation unless separately requested; report the Preview/checkpoint state and any required user configuration accurately.

## 13. Automated tests and final verification evidence

- [x] Calculation tests cover 1000 W × 2 h = 2 kWh daily; 75 W × 8 h × 30 days = 18 kWh; 18 kWh × PKR 50 = PKR 900; zero hours; maximum 24 hours; decimal hours; negative watts; invalid days; and missing rate.

- [ ] Appliance behavior tests cover add, edit, delete, duplicate case-insensitive names, empty names, search, sorting, failed save, and failed deletion.

- [x] Threshold tests cover missing threshold, below/equal/above, zero threshold, monthly calculation, and consistent-period comparison.

- [ ] API/database behavior tests cover registration, login, unauthenticated requests, cross-user data isolation, CRUD, settings persistence, API failures, and database failures without destructive mutation of shared managed data.

- [x] Run the actual frontend build, backend/type checks, migrations in the configured managed database, and targeted automated tests; report which were actually executed and which remain blocked/unverified.

- [ ] Verify end-to-end behavior for registration, login, dashboard, adding a 75 W fan at 8 hours/day for 30 days, setting an illustrative PKR 50/kWh rate and verifying 18 kWh/PKR 900, multiple appliances, search/sort, edit/delete, threshold status, reports/text export, settings update/sync, logout, login again, and persisted records.

### Verification evidence for this continuation

- `pnpm test`: 20 tests passed across energy calculations, input validation, appliance search/sorting, Express 5 SPA fallback, password-hash storage length, safe error summaries, and the API refresh/no-store regression test. That test uses a dummy local `DATABASE_URL` and makes no database connection or write.

- Latest `pnpm typecheck` and `pnpm build`: passed; route-level lazy loading reduced the initial bundle from about 941 kB to about 338 kB (gzip about 111 kB). The isolated chart chunk is about 398 kB.

- `git diff --check`: passed. The downloadable source archive was integrity-checked and excludes `.env`, `.git`, `node_modules`, and build output.

- `pnpm db:migrate`: completed successfully against the configured managed MySQL database. A separate read-only `SELECT 1` probe timed out once; a later live invalid-session API lookup completed and returned the expected 401, confirming that request reached the session store.

- Preview HTTP checks: home page and `/manus-routes.json` returned 200; API health and CSRF bootstrap returned 200; missing CSRF header returned 403; a valid CSRF header reached validation and returned 400 for the intentionally empty registration body. No account or appliance rows were created.

- Full registration/CRUD/settings/report journey and cross-user isolation remain unverified. Writes during development affect the shared managed database, so no test account or fixture rows were inserted. Visual/mobile browser inspection was not performed.

- Specified failed deployment version `ffe2a4a089b59714f5df549107360da949d00b83` exactly matched the bound working-tree `HEAD`. Its production-only `app.get('*', ...)` used an unnamed wildcard rejected by Express 5 during module load, before the process could listen. Replaced it with the named `/{*path}` pattern, which also matches `/`.

- Production-mode smoke test started the server on an isolated port and verified `/api/health`, `/`, and `/reports` all returned 200; root and nested paths served the same SPA document.

- A production Dockerfile and `/api/health` deployment contract are configured. No Docker engine is installed here, so image construction itself remains untested. Broader application journeys above remain unverified.
- Published registration failure root cause: the current scrypt format is 168 characters while the original `users.password_hash` column was `VARCHAR(160)`, causing account creation transactions to fail and leaving no account to authenticate at login. The non-destructive migration `0001_tidy_lyja.sql` widened the column to `VARCHAR(255)`; managed schema metadata verified the new width without reading account records.
- Replaced raw server error-message logging with a request ID and allowlisted error type/code/errno/SQLSTATE only. Historical production logs included SQL parameters and password-derived values; the source change prevents repeating that disclosure after deployment.
- After migration, a production-mode smoke check returned 200 for API health and the expected 401 for a synthetic nonexistent username; this was read-only and created no account records.
