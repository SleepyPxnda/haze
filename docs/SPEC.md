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

## Products, categories and stores

- `category` (`id`, `name`, `createdAt`), `product` (`id`, `name`, `categoryId` nullable, `createdAt`) and `store` (`id`, `name`, `createdAt`) are global: no `userId` column, so every signed-in account sees and edits the same data. Deleting a category sets `categoryId` to `null` on its products (`on delete set null`); SQLite foreign keys are turned on at startup (`PRAGMA foreign_keys = ON` in `server/db/migrate.ts`) so the cascade actually runs.
- Name uniqueness (categories, products, stores) is checked in JavaScript with `sameName` (`shared/utils/names.ts`, German locale, accent-sensitive, case-insensitive), against every existing name of that kind, before insert or rename; a duplicate answers 409 with a German message. `normalizeName` trims and collapses inner whitespace; empty names are rejected by zod. Each table also carries a `unique(lower(name))` index as an ASCII-only safety net, never the source of truth for the uniqueness check.
- `GET /api/categories` returns each category together with its product count. Deleting a category with products asks for confirmation naming the count (singular `1 Produkt verliert seine Kategorie.`, plural otherwise); deleting one without products asks a plain confirmation. Products without a category show "Ohne Kategorie".
- `GET /api/products` supports `?q=` (name search, case-insensitive, as you type) and `?category=<id>|none`; both combine and are kept in the page URL. `PATCH` on a product treats an omitted `categoryId` as "keep the current category" and an explicit `null` as "clear it". An unknown `categoryId` on create or update answers 400 "Diese Kategorie gibt es nicht."; a non-numeric `id` route parameter answers 400 instead of 500.
- On the very first migration run, a custom data migration (`drizzle/0002_seed_categories.sql`, see convention 10) inserts the 14 starter categories (Obst & Gemüse, Backwaren, Kühlregal, Fleisch & Wurst, Käse, Tiefkühl, Getränke, Nudeln & Reis, Konserven, Gewürze & Backen, Süßes & Snacks, Frühstück, Drogerie, Haushalt). Drizzle's migration journal guarantees this runs exactly once per database, even across restarts, deletes or updates.
- `/products` (tabs "Produkte" / "Kategorien") and `/stores` manage the catalog; stores have a name only, and a store row shows "Noch kein Lageplan" until F-003 adds floor plans. Empty states: "Leeres Regal – leg dein erstes Produkt an." (no products), "Noch keine Kategorien." (no categories), "Noch kein Laden auf der Karte." (no stores), "Nichts gefunden." (a search without hits).
- `AppNavigation.vue` renders "Start", "Produkte", "Läden" with `aria-current="page"` on the active entry: as a bottom bar below the `md` breakpoint, in `AppHeader.vue` next to the lockup from `md` up. Every page now renders through `app/layouts/default.vue`, which supplies header and navigation.

## Store floor plans

- Each store has a grid floor plan at `/stores/<id>/plan`, linked from its row on `/stores`; the row shows "Noch kein Lageplan" until the plan has at least one shelf. A new store's grid is 30 × 20 cells; columns and rows (5–100 each) can be changed per store. Shrinking is rejected with a German message when it would push a shelf, a wall, the entrance or the checkout outside the grid.
- A shelf is a rectangle drawn by dragging over free cells (at least 1 × 1 cell); shelves never overlap each other, walls, the entrance or the checkout, and an invalid drop is shown in the danger style and does nothing. New shelves are named "Regal <n>" with the next free number; a shelf can be renamed (trimmed, non-empty, unique per store via `sameName`), moved, resized from a corner or edge handle, and deleted with confirmation; moves and resizes follow the same overlap and bounds rules as drawing.
- A wall is a rectangle drawn with the "Wand zeichnen" tool, the same way as a shelf (at least 1 × 1 cell); walls never overlap shelves, other walls, the entrance or the checkout, and an invalid drop is shown in the danger style and does nothing. A wall has no name and no sections; with "Auswählen" it can be selected, moved and resized like a shelf, and deleted from a small panel ("Wand löschen") without confirmation, since nothing hangs on a wall. Walls are drawn as a solid filled block in a darker token colour, without a label, and the legend under the plan lists "Wand" next to Eingang and Kasse.
- Every free cell is aisle; wall cells are not. A shelf side (oben, unten, links, rechts) that touches at least one aisle cell is a section side; a side fully against the grid edge, another shelf or a wall is not. Each section side splits into 1–4 equal parts (default 1, remainder to the last part, never more parts than cells); sections are labelled "<shelf> · <side> <part>/<parts>", or just "<shelf> · <side>" with one part. Section boundaries are drawn on the shelf edge. Sections are derived from the shelf's geometry and its `shelfSide.parts` count, not stored, so they can never go stale when a shelf is edited.
- The entrance and checkout are each one cell, set with a tool on a free cell (never a wall cell); setting again moves it. Both are drawn with an icon and a word (never colour alone) and have an accessible title.
- Below the plan, a check list reports entrance missing, checkout missing, a shelf with no section side, and a section or the checkout unreachable from the entrance through aisle cells (4-neighbour, blocked by walls); with no problems it shows "Alles erreichbar."
- Editing works with mouse, pen or touch from the `md` breakpoint up; below `md` the plan is read-only, scaled to fit the screen, with the note "Bearbeiten am größeren Bildschirm." and walls shown too. Every change saves immediately; a failed save shows a German toast and reverts the change, and reloading the page shows the same plan, including its walls. Deleting a store deletes its walls along with its shelves.
- Placing categories and products on sections, and route calculation over the plan, are separate features (F-009, F-005); the plan only reports reachability, it does not compute or display a route.
