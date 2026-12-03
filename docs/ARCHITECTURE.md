# Architecture

Planned structure. Parts marked (planned) are decided but not built yet; each feature updates this file when it builds them.

## Layout

- `app/` Nuxt 4 client: pages, components (`ui/` from shadcn-vue, feature folders in kebab-case), composables.
- `server/api/<entity>/` Nitro routes, one file per route.
- `server/db/schema.ts` Drizzle schema; `drizzle/` generated migrations, applied by a server plugin at startup.
- `server/utils/` entity helpers and zod schemas (auto-imported).
- `shared/utils/` pure business logic used by server and client.
- `tests/` Vitest, flat, one file per module.

## Data model (planned)

- `user`: name, password hash. Sessions as sealed cookies.
- `category`: name, sort order.
- `product`: name, `categoryId` (global category).
- `store`: name, floor plan size (`columns`, `rows`), entrance cell, checkout cell.
- `shelf`: rectangle on the grid (`x`, `y`, `width`, `height`) in a store.
- `section`: a part of a shelf facing an aisle (shelf, side, index); a section has an access cell on the aisle.
- `categoryPlacement`: category → section in a store.
- `productOverride`: per store and product, either another category or a direct section.
- `shoppingList` and `listItem`: product, quantity, checked state.

## Location lookup

`resolveLocation(product, store)` in `shared/utils/location.ts`: product override section in the store → category override in the store, placed in the store → global category placed in the store → unknown. Unknown items go to the end of the route and are placed while shopping (learning writes a `productOverride`).

## Route

`shared/utils/route.ts`: grid path finding (A*, 4-neighbour moves over aisle cells) between access cells; stop order from the entrance through all stops to the checkout by nearest neighbour plus 2-opt. Runs on the client.

## Offline (planned)

PWA: app shell cached by a service worker; the list, the store's floor plan and placements cached on the device; checks queued and synced when online again. Built in its own feature after the shopping mode.

## Auth (planned)

Name and password, password hash with scrypt, sealed session cookie. Prepared for several users so shared lists can follow.
