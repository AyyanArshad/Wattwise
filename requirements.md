# Watt-Wise product requirements

The detailed feature acceptance checklist remains in `TODO.md`. This file records the current cross-page data freshness behavior.

## Automatic data refresh

- MySQL is the source of truth for authenticated Watt-Wise users' settings and appliance data.
- Opening or refreshing a page automatically loads that page's current, user-scoped data from the API. In particular, the dashboard loads its summary and Settings loads its saved assumptions after the authenticated session is restored.
- There is no manual **Sync Now** control on the Dashboard or Settings pages, and the application does not need a separate `POST /api/sync` mutation merely to read saved data.
- Responses under `/api` use `Cache-Control: no-store` so a browser or intermediary does not reuse cached account-specific data on a refresh.
- Show a successful/synced state and its timestamp only after the relevant server request succeeds. On errors, do not claim that data refreshed successfully; preserve any already-loaded view state where possible and provide an honest error or retry path.

## Existing requirements retained

- The product remains an educational electricity estimator, with authenticated, user-scoped records and the existing calculations, validation, accessibility, and privacy requirements in `TODO.md`.
- Saving settings or appliance records remains an explicit, confirmed server write; page refresh is a read, not an automatic data mutation.
