# Architecture

Planned structure. Parts marked (planned) are decided but not built yet; each feature updates this file when it builds them.

## Layout

- `app/` Nuxt 4 client: pages (`index.vue`, `login.vue`, `products.vue`, `stores/index.vue`, `stores/[id]/plan.vue`), components (`ui/` from shadcn-vue, `cp/` for cloudypanda chrome like `Lockup.vue` and `CpAlert.vue`, feature folders in kebab-case: `products/`, `stores/`, `floor-plan/`), `AppHeader.vue` and `AppNavigation.vue`, `app/layouts/default.vue` wrapping every page with header and navigation, `app/middleware/auth.global.ts` redirecting to `/login`.
- `server/api/<entity>/` Nitro routes, one file per route; `server/api/auth/*` for login, logout and status.
- `server/db/schema.ts` Drizzle schema; `drizzle/` generated migrations, applied by `server/plugins/01.migrate.ts` at startup.
- `server/plugins/` numbered so they run in order: `01.migrate.ts` then `02.account.ts` (env account sync).
- `server/middleware/` numbered the same way: `00.migrations.ts` blocks requests until migrations are done, `01.auth.ts` answers 401 for `/api/*` outside the allow list.
- `server/utils/` entity helpers and zod schemas (auto-imported).
- `shared/utils/` pure business logic used by server and client (`credentials.ts`, `names.ts`, `floorPlan.ts`, `quickInput.ts`, `categorySuggestion.ts`).
- `tests/` Vitest, flat, one file per module.

## Data model

- `user` (built): `id`, `name` (unique), `passwordHash`, `createdAt`. Sessions as sealed cookies (`nuxt-auth-utils`), no session table.
- `category` (built): `id`, `name` (unique ignoring case and accents via `sameName`), `createdAt`.
- `product` (built): `id`, `name` (unique ignoring case and accents), `categoryId` nullable (`on delete set null`), `createdAt`.
- `store` (built): `id`, `name` (unique ignoring case and accents), `columns`, `rows` (grid size, default 30 × 20), `entranceX`/`entranceY`, `checkoutX`/`checkoutY` (nullable), `createdAt`.
- `shelf` (built): `id`, `storeId` (cascade delete), `name` (unique per store via `sameName`), rectangle on the grid (`x`, `y`, `width`, `height`), `createdAt`.
- `shelfSide` (built): `id`, `shelfId` (cascade delete), `side` (`top|bottom|left|right`), `parts` (1–4), unique `(shelfId, side)`; a missing row means 1 part. Sections themselves are derived from shelf geometry and `shelfSide.parts` in `shared/utils/floorPlan.ts`, not stored, so moving or resizing a shelf never leaves stale sections; F-009 will key placements by `(shelfId, side, part)`.
- `wall` (built): `id`, `storeId` (cascade delete), rectangle on the grid (`x`, `y`, `width`, `height`), `createdAt`. A separate table from `shelf` rather than a `kind` column, because a wall carries no name, no sides and no (F-009) placements.
- `placement` (built): `id`, `storeId` (cascade delete), `categoryId` (cascade delete), `shelfId` (cascade delete), `side` (`top|bottom|left|right`), `part` (1-based), `createdAt`; unique `(storeId, categoryId)`, so a category has at most one section per store while a section may hold several categories. A section is keyed by `(shelfId, side, part)`, same as elsewhere; there is no section table.
- `override` (built): `id`, `storeId` (cascade delete), `productId` (cascade delete), `shelfId` (cascade delete), `side` (`top|bottom|left|right`), `part` (1-based), `createdAt`; unique `(storeId, productId)`, so a product has at most one exception section per store. A section is keyed by `(shelfId, side, part)`, same as for placements; only a direct-section exception exists, not another category.
- `listItem` (built): `id`, `productId` (→ `product.id` cascade delete, unique: one entry per product), `quantity` (real, default 1), `unit` (`g|kg|ml|l|pack`, nullable = pieces), `checked` (boolean, default false), `createdAt`, `checkedAt` (nullable). No list table: there is one list; F-008 adds lists once sharing needs them.

## Location lookup

`locateProduct(product, plan, placements, overrides)` (built) in `shared/utils/location.ts`: the product's exception section in the store, else the section of its category placement in the store, else `null`. Unknown items go to the end of the route and are placed while shopping (learning writes an `override`, F-006, still planned).

## Route

`shared/utils/route.ts`, used by `app/pages/shop/[storeId].vue`, runs entirely on the client: `distancesFrom(plan, sources)` is a BFS over aisle cells (4-neighbour) giving distances and predecessors from one or more source cells; `buildStops` groups open list entries by `locateProduct`'s section into stops, putting entries with no usable section into `unknown`; `orderStops` builds a distance matrix between the entrance, every stop (its closest access cell) and the checkout, then orders stops with Held-Karp for up to 12 stops or nearest-neighbour plus 2-opt above that, ties broken by stop label for a deterministic result; `routePath` walks the ordered stops with BFS predecessors into a cell polyline with collinear points merged; `planRoute` does the same walk internally and additionally keeps the access cell each stop is actually reached at (`PlannedStop.arrival`, used for its marker), combining everything into `{ stops, unknown, path, problem }`, with `problem` for a missing entrance/checkout, an unreachable checkout, or no open entries. `PlannedStop.pathIndex` keeps the position of the stop's arrival in the merged `path` (mapped through the same collinear-merge keep flags as `routePath`, so it stays valid when runs are collapsed), used by shopping mode's `splitPathAtStop` without recomputing the walk.

## Shopping mode

`app/pages/shop/[storeId].vue` holds the computed `Route` in a `ref` set once on load (and on "Route neu berechnen") instead of a `computed` over the open entries, so checking entries off never reorders stops. `shared/utils/route.ts`: `routeProgress(route, checkedProductIds)` returns `{ doneStopIndexes, nextStopIndex | null, finished }` (a route with no stops is never `finished`); `splitPathAtStop(route, stopIndex)` returns `{ walked, ahead }` by slicing `route.path` at the previous stop's `pathIndex` and inserting its `arrival` point into the split when that point lies on the segment after it (so the muted line always ends exactly at the stop, even when the arrival was merged into a straight run); `newOpenEntries(routeEntryIds, items)` returns open items not part of the fixed route, driving the "Route neu berechnen" prompt. The page re-reads `/api/list-items` via `useDocumentVisibility` and `useIntervalFn` (`@vueuse/core`) and keeps the screen on via `useWakeLock` (`@vueuse/core`), requested once on mount with re-acquisition left to the composable. `RouteStopList.vue` renders checkboxes per entry and the done/next heading states (numbered heading kept in both states); `FloorPlanGrid.vue`'s `stopMarkers` carry a `state: 'done' | 'next' | 'open'` and `routePath` is complemented by an optional `walkedPath` drawn first in the muted line colour.

## Floor plan

`shared/utils/floorPlan.ts` (built): pure functions shared by the grid editor and, later, the route — `rectanglesOverlap`, `fitsInGrid`, `aisleGrid(plan)` (every free cell is aisle, wall cells are blocked), `sectionSides(plan, shelf)` (a shelf side counts as a section side once it touches at least one aisle cell), `splitSide(length, parts)`, `sections(plan)` (labelled sections with their aisle access cell and a `reachable: boolean | null` flag), `reachableSides(plan, shelf)` (the shelf's section sides with at least one access cell reachable from the entrance, `null` without an entrance, backed by one entrance flood fill shared across all shelves and sections per plan), `reachability(plan)` (the check list below the editor: missing entrance/checkout, a shelf with no section side, a shelf with no reachable section side, the checkout unreachable from the entrance). `FloorPlan` carries `walls: WallRectangle[]` alongside `shelves`; `shelfPlacementIsValid` and `wallPlacementIsValid` check bounds plus overlap with shelves, walls, the entrance and the checkout, and `gridShrinkIsValid` rejects a shrink that would push a wall outside the grid, same as a shelf. The editor at `/stores/[id]/plan` (`app/components/floor-plan/`) draws shelves and walls by dragging over free cells, selects/moves/resizes a shelf or wall (renames and deletes a shelf, deletes a wall), splits a section side into 1–4 parts, and sets the entrance and checkout; every change saves immediately with an optimistic update reverted on error. Below the `md` breakpoint the plan is read-only, scaled to fit the screen.

## Category placement

The `placement` table maps `(storeId, categoryId)` to a section `(shelfId, side, part)`. `shared/utils/placements.ts`: `stalePlacements(plan, placements)` (the section no longer exists) and `unreachablePlacements(plan, placements)` (the section exists but is unreachable; those placements are kept and only reported, since moving the entrance back can restore them). Every route that changes plan geometry (shelf create/patch/delete, shelf sides, wall create/patch, store grid resize) calls `pruneStalePlacements(storeId)` (`server/utils/placement.ts`) after the change and answers with `removedPlacements: number`, which the UI turns into a toast; a future geometry route must do the same or it will leave stale placements behind. The categories tool on `/stores/[id]/plan` (`CategoryPlacementPanel.vue`, tappable section bands in `FloorPlanGrid.vue`) places, moves and removes placements; `POST /api/placements` upserts on `(storeId, categoryId)` and rejects an unknown category (404) or a section that does not exist or is unreachable (400).

## Product exceptions

The `override` table maps `(storeId, productId)` to a section `(shelfId, side, part)`. `shared/utils/location.ts`'s `locateProduct` checks it before the category placement; `shared/utils/placements.ts`'s `stalePlacements` / `unreachablePlacements` are generic over `PlacementLocation` and are reused for overrides, and `prunedToast(removedPlacements, removedExceptions)` builds the combined toast text. `pruneStalePlacements(storeId)` (`server/utils/placement.ts`) deletes stale placements and overrides together and returns `{ placements, overrides }`; every geometry route answers with `removedPlacements` and `removedExceptions`. `POST /api/overrides` (`server/utils/override.ts`) upserts on `(storeId, productId)` and rejects an unknown product (404) or a section that does not exist or is unreachable (400); `DELETE /api/overrides/[id]` removes one. The "Ausnahmen" tool on `/stores/[id]/plan` (`OverridePanel.vue`, reusing the categories tool's tappable section bands in `FloorPlanGrid.vue`) picks, moves and removes exceptions with a product search.

## Shopping list

`shared/utils/quickInput.ts`: `parseQuickInput(text)` splits a quick-input string into quantity, unit and name; `mergeQuantity(existing, incoming)` applies the merge-by-unit rule; `formatQuantity(quantity, unit)` renders the German display format. `shared/utils/categorySuggestion.ts`: `suggestCategory(name, products)` finds the longest matching existing product name to suggest its category. `server/api/list-items/*` and `server/utils/listItem.ts` cover the CRUD and clear-checked routes. `app/pages/index.vue` is the home page; `app/components/shopping/` holds `QuickInput.vue`, `ShoppingList.vue` and `ListItemRow.vue`.

## Offline (planned)

PWA: app shell cached by a service worker; the list, the store's floor plan and placements cached on the device; checks queued and synced when online again. Built in its own feature after the shopping mode.

## Auth

Name and password via `nuxt-auth-utils`: scrypt password hashing, 365-day rolling sealed session cookie. The single account is synced from `HAZE_USERNAME` / `HAZE_PASSWORD` at startup (see `docs/SPEC.md`), not through sign-up; the `user` table is ready for several accounts once invites land (F-008).
