# Architecture

Planned structure. Parts marked (planned) are decided but not built yet; each feature updates this file when it builds them.

## Layout

- `app/` Nuxt 4 client: pages (`index.vue`, `login.vue`, `products.vue`, `stores.vue`), components (`ui/` from shadcn-vue, `cp/` for cloudypanda chrome like `Lockup.vue` and `CpAlert.vue`, feature folders in kebab-case: `products/`, `stores/`), `AppHeader.vue` and `AppNavigation.vue`, `app/layouts/default.vue` wrapping every page with header and navigation, `app/middleware/auth.global.ts` redirecting to `/login`.
- `server/api/<entity>/` Nitro routes, one file per route; `server/api/auth/*` for login, logout and status.
- `server/db/schema.ts` Drizzle schema; `drizzle/` generated migrations, applied by `server/plugins/01.migrate.ts` at startup.
- `server/plugins/` numbered so they run in order: `01.migrate.ts` then `02.account.ts` (env account sync).
- `server/middleware/` numbered the same way: `00.migrations.ts` blocks requests until migrations are done, `01.auth.ts` answers 401 for `/api/*` outside the allow list.
- `server/utils/` entity helpers and zod schemas (auto-imported).
- `shared/utils/` pure business logic used by server and client (`credentials.ts` so far).
- `tests/` Vitest, flat, one file per module.

## Data model

- `user` (built): `id`, `name` (unique), `passwordHash`, `createdAt`. Sessions as sealed cookies (`nuxt-auth-utils`), no session table.
- `category` (built): `id`, `name` (unique ignoring case and accents via `sameName`), `createdAt`.
- `product` (built): `id`, `name` (unique ignoring case and accents), `categoryId` nullable (`on delete set null`), `createdAt`.
- `store` (built): `id`, `name` (unique ignoring case and accents), `createdAt`.
- (planned) `store` gains floor plan size (`columns`, `rows`), entrance cell, checkout cell (F-003).
- (planned) `shelf`: rectangle on the grid (`x`, `y`, `width`, `height`) in a store.
- (planned) `section`: a part of a shelf facing an aisle (shelf, side, index); a section has an access cell on the aisle.
- (planned) `categoryPlacement`: category → section in a store.
- (planned) `productOverride`: per store and product, either another category or a direct section.
- (planned) `shoppingList` and `listItem`: product, quantity, checked state.

## Location lookup

`resolveLocation(product, store)` in `shared/utils/location.ts`: product override section in the store → category override in the store, placed in the store → global category placed in the store → unknown. Unknown items go to the end of the route and are placed while shopping (learning writes a `productOverride`).

## Route

`shared/utils/route.ts`: grid path finding (A*, 4-neighbour moves over aisle cells) between access cells; stop order from the entrance through all stops to the checkout by nearest neighbour plus 2-opt. Runs on the client.

## Offline (planned)

PWA: app shell cached by a service worker; the list, the store's floor plan and placements cached on the device; checks queued and synced when online again. Built in its own feature after the shopping mode.

## Auth

Name and password via `nuxt-auth-utils`: scrypt password hashing, 365-day rolling sealed session cookie. The single account is synced from `HAZE_USERNAME` / `HAZE_PASSWORD` at startup (see `docs/SPEC.md`), not through sign-up; the `user` table is ready for several accounts once invites land (F-008).
