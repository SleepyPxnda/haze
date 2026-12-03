# Spec

Shipped behaviour per area, kept in sync with each feature that builds it.

## Login and setup

- The app has exactly one account, defined by the environment variables `HAZE_USERNAME` and `HAZE_PASSWORD` (at least 10 characters). There is no setup page and no sign-up.
- At server start, `server/plugins/02.account.ts` runs after migrations (`server/plugins/01.migrate.ts`): it creates the `user` row for `HAZE_USERNAME` if missing, and updates its password hash whenever `HAZE_PASSWORD` no longer matches, so changing the variable and restarting resets the password.
- Missing or invalid environment values (name empty, password under 10 characters) log one error at startup and create no account; the app still starts and `/login` shows "Kein Konto eingerichtet – HAZE_USERNAME und HAZE_PASSWORD setzen." (`GET /api/auth/status` reports whether an account exists).
- Credential rules live as a pure function in `shared/utils/credentials.ts` (name trimmed and non-empty, password at least 10 characters), used by the account plugin and covered by `tests/credentials.test.ts`.
- `POST /api/auth/login` checks name and password with `nuxt-auth-utils` (`hashPassword` / `verifyPassword`, scrypt) and opens a sealed cookie session that lasts 365 days (rolling). A wrong name or password returns one generic German message that does not say which was wrong.
- `POST /api/auth/logout` ends the session. The "Abmelden" button in `AppHeader.vue` calls it, then clears the client session and redirects to `/login`.
- `server/middleware/01.auth.ts` answers 401 for every `/api/` path except `/api/health` and `/api/auth/*` when there is no session. `app/middleware/auth.global.ts` redirects every page to `/login` without a session, and redirects away from `/login` when already signed in.
- `GET /api/health` returns `{ "ok": true }`, or `{ "ok": false }` with HTTP 503 when the database is unreachable; used by the Docker healthcheck.

## Theme and layout

- cloudypanda theme with the `haze` accent (coral): lockup with the haze cloud icon and the name `haze` in the header, tab title `haze · cloudypanda`, favicon and apple-touch icon from the haze icon.
- Dark by default with a light/dark toggle in the header. Fonts are self-hosted (`@fontsource-variable/geist`, `@fontsource-variable/geist-mono`); no request to Google Fonts.
- The signed-in home page `/` is an empty shell: header plus an empty state with a short weather joke ("Klare Sicht – noch keine Liste."). Works down to a 390 px wide phone.

## Database and operations

- Drizzle ORM over SQLite (`@libsql/client`); schema in `server/db/schema.ts`, migrations generated into `drizzle/` with `pnpm db:generate` and applied automatically by `server/plugins/01.migrate.ts` at startup. The first migration creates the `user` table (`id`, `name` unique, `password_hash`, `created_at`).
- Connection string only via `DATABASE_URL`, default `file:./data/haze.db` locally and `file:/data/haze.db` in the Docker image, where `/data` is a volume so the database survives a restart.
