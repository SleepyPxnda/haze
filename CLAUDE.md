# haze

Shopping route planner (shopping list, store floor plans, shortest route through the store). Self-hosted via Docker, mobile first for shopping, desktop for planning. All code is English; only the UI is German.

## Hard rules
- One SQLite file is the whole data store; everything must run in the Docker image (`Europe/Berlin`).
- Products are global; a store only stores where products sit and which products it does not sell. Adding a store must never require touching every product.
- Location lookup order for a product in a store: its place in the store (at most one per product and store), else unknown (learned while shopping). A product marked as not sold in the store has no place there.
- Floor plans are grids: shelves are rectangles with sections, entrance and checkout are cells, everything else is walkable aisle. No free-form drawing.
- Route logic (path finding, stop order) lives in pure functions in `shared/utils/` and runs on the client, so shopping works offline.
- Login with name and password; every API route except login and health requires a session. The MCP server at `/mcp` uses the bearer token `HAZE_MCP_TOKEN` instead, which is valid nowhere else.

## Architecture
Nuxt 4 app with Nitro API and Drizzle/SQLite in one process; business logic as pure functions in `shared/utils/`.
Read `docs/ARCHITECTURE.md` before adding a file; it is binding. Shipped behaviour per area: `docs/SPEC.md` (created with the first feature).

## Stack
Nuxt 4 · shadcn-vue (Reka UI) · Tailwind v4 · Drizzle ORM + SQLite (`@libsql/client`) · zod · vitest · pnpm

## Tooling
- MCP servers in `.mcp.json`: `nuxt` (Nuxt docs/modules) and `shadcn-vue` (registry).
- Use the Nuxt MCP for Nuxt API questions instead of guessing (Nuxt 4, `app/` directory).
- Add shadcn-vue components only via MCP or `pnpm dlx shadcn-vue@latest add <name>`, never rebuild them by hand.

## Commands
- `pnpm install` – install
- `pnpm dev` – dev server at http://localhost:3000
- `pnpm test` – Vitest
- `pnpm typecheck` / `pnpm lint`
- `pnpm build` – production build
- `pnpm db:generate` – migration from `server/db/schema.ts` (migrations apply at startup)
- `docker compose up --build` – test the production image locally

## Conventions

1. **Language:** all code is English: identifiers, file and folder names, API paths, DB tables and columns, tests, docs (`product`, `store`, `floorPlan`, `shelf`, `section`, `productPlace`, `productUnavailable`, `shoppingList`, `listItem`, `route`, `stop`). Only user-facing text is German: UI labels, toasts, error messages.
2. **No code comments.** Explain decisions in `docs/`, not in code.
3. **API routes:** one file per route under `server/api/<entity>/` with English plural paths: `index.get.ts`, `index.post.ts`, `[id].get.ts`, `[id].patch.ts`, `[id].delete.ts`; special actions as `<verb>.post.ts` or `[id]/<verb>.post.ts`.
4. **Validation:** every input validated with zod at the route (`readValidatedBody(event, schema.parse)`, `getValidatedQuery(event, schema.parse)`). Entity schemas live in `server/utils/<entity>.ts`.
5. **Errors:** only `throw createError({ statusCode, statusMessage: '<German message>' })`. Codes: 400 invalid by business rule, 401 no session, 404, 409 conflict.
6. **Imports:** `server/utils` is auto-imported; `db` and tables imported relatively; `shared/utils` always imported explicitly via `#shared/utils/<file>`; components always imported explicitly via `~/components/...`, also those in `ui/`.
7. **Components:** PascalCase `.vue` files in English, feature components in kebab-case subfolders (`floor-plan/`, `shopping/`, `products/`, `stores/`). shadcn-vue components in `app/components/ui/` only via the CLI or MCP.
8. **Business logic & tests:** rules (location lookup, path finding, stop order, quick-input parser) as pure functions in `shared/utils/` without DB access; tests flat in `tests/<module>.test.ts` (Vitest, Node). Routes fetch data and call these functions.
9. **Design:** cloudypanda brand system with the accent `accent-haze` (coral), dark first. Exception to the single accent: eight shelf colours (`haze-shelf-*`) for shelves and the tiles of their products, always next to the shelf name, never for controls or status. Colors only through tokens/Tailwind classes, no hex values, no shadows, no gradients. Status always with icon and word, never colour alone (coral is close to the danger colour).
10. **Operations:** DB path only via `DATABASE_URL` (default `file:./data/haze.db`); schema changes only through `server/db/schema.ts` + `pnpm db:generate`, never edit `drizzle/` by hand; migrations run at startup. Exception: a hand-written custom data migration (`pnpm db:generate --custom`) may contain plain SQL (e.g. seed `INSERT`s); its generated snapshot and `_journal.json` entries stay untouched.
11. **Naming:** no single-letter identifiers outside trivial lambdas; spell names out.
12. **Name uniqueness:** check with `sameName` (`shared/utils/names.ts`, German locale, case- and accent-aware) in application code, never with SQLite's `lower()`/`NOCASE`, which only fold ASCII. A `unique(lower(name))` index may stay as an ASCII-only safety net, never as the source of truth.
13. **Plan geometry:** every route that changes plan geometry (shelf or wall create, move, resize, delete; side parts; grid size) leaves no place pointing at a section that no longer exists: call `pruneStalePlaces` when sections can disappear, and return `removedPlaces`. Deleting a shelf removes its places by cascade; deleting a wall removes none.
14. **No inline panels:** never insert a box into a page while it is in use. Actions (forms, pickers, confirmations) open in `ResponsiveDialog` (bottom sheet below `md`, centred dialog from `md`, with title, X, Esc and Abbrechen). Notes that appear while the page is in use go into a toast, or into a fixed bar like `RouteNoticeBar` when they must wait for a reaction. Inline notes only for state that is already there when the page opens.
