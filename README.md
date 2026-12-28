<h1 align="center">🛒 haze</h1>

<p align="center">
  <strong>Shopping route planner: keep your shopping lists, draw each store's floor plan once, and walk the shortest route through the store.</strong><br>
  Self-hosted · installable PWA · works offline · one SQLite file
</p>

<p align="center">
  <a href="https://github.com/SleepyPxnda/haze/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SleepyPxnda/haze/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/SleepyPxnda/haze/releases"><img alt="Release" src="https://img.shields.io/github/v/release/SleepyPxnda/haze"></a>
  <a href="https://github.com/SleepyPxnda/haze/pkgs/container/haze"><img alt="Docker" src="https://img.shields.io/badge/ghcr.io-haze-blue?logo=docker"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow"></a>
</p>

| Shopping list | Route in the store |
|---|---|
| ![Shopping list with quick input](docs/screenshots/list.jpg) | ![Route on the floor plan with numbered stops](docs/screenshots/route.jpg) |

haze replaces the paper list and the zig-zag through the store. Write the list at home, pick the store, and haze sorts the list into the order you pass the shelves. The route is drawn on the store's floor plan, and the next stop is highlighted while you check things off.

> [!NOTE]
> The UI is in German. Floor plans are drawn on a computer; shopping happens on the phone.

## Features

- **Shopping lists** (`/`): several lists (e.g. „Wocheneinkauf“, „Drogerie“), each remembering its last store. Quick input with quantity and unit: `2 Milch`, `500 g Hack`; known products are suggested, an unknown name can be created on the spot. Check off by tapping the row, delete with „Rückgängig“.
- **Icons and shelf colours**: every product has an icon, picked from its name or chosen by you, and every shelf has its own colour. The icon shows what it is, the colour shows where it stands: the same in list, route and floor plan.
- **Catalog** (`/products`): products, search, „Auf Liste“ per product, and how many stores carry it. A product can be marked as not sold in a store; the list then names the stores that have it.
- **Floor plans** (`/stores/<id>/plan`): a grid editor for shelves, walls, shelf sections, entrance and checkout, with undo/redo, keyboard shortcuts and a reachability check. Products are sorted directly onto shelf sections, one place per product per store.
- **Route** (`/shop/<store>`): the shortest walk from the entrance through all open entries to the checkout, drawn on the plan and listed as numbered stops. Pinch, pan and double-tap zoom on the phone; tap a shelf to see what is there.
- **Shopping mode**: check off along the fixed route with „Als Nächstes“ and „Fertig – ab zur Kasse.“, skip a product for today („Heute nicht“), and teach haze where an unknown product stood or where one moved to („Stand woanders“).
- **Offline**: install it to the home screen; the list and the route open without a connection, and checks, skips and quick input for known products are sent once the device is back online.
- **Fill the list with Claude**: a built-in MCP server lets Claude Code read the list and add the ingredients of a recipe, reusing products you already have. Off by default.
- **First-run guide**: until a store is ready, the start page walks through store → floor plan → products; each store shows whether its plan is complete.
- **App version**: the header shows the running version; a new version is announced in a dialog and only loads on tap.

Dark and light theme.

![Floor plan editor](docs/screenshots/plan.jpg)

## Quick start with Docker

Images for `linux/amd64` and `linux/arm64` are published to `ghcr.io/sleepypxnda/haze` with every GitHub release.

```yaml
# docker-compose.yml
services:
  haze:
    image: ghcr.io/sleepypxnda/haze:latest
    ports: ["3000:3000"]
    volumes: ["./data:/data"]
    environment:
      - HAZE_USERNAME=change-me
      - HAZE_PASSWORD=change-me-to-at-least-10-characters
      - NUXT_SESSION_PASSWORD=change-me-to-at-least-32-characters
      - HAZE_MCP_TOKEN=${HAZE_MCP_TOKEN:-}
      - TZ=Europe/Berlin
    restart: unless-stopped
```

```bash
docker compose up -d   # http://localhost:3000
```

Then sign in, add a store under „Läden“, draw its plan on a computer (entrance, checkout, shelves), sort its products onto the shelves, and open the route from the list on your phone.

> [!WARNING]
> Installing the app and the offline mode need HTTPS (or `localhost`). Over plain HTTP on a LAN address the app works, but browsers will not install it or keep it available offline.

Database migrations run automatically at startup. Make a backup before updating to a release whose notes mention a migration. For a backup, a copy of `data/haze.db` is enough.

| Variable | Default | Meaning |
|---|---|---|
| `HAZE_USERNAME` | none | Name of the single account, created at startup if missing |
| `HAZE_PASSWORD` | none | Its password, at least 10 characters; changing it and restarting resets the password |
| `NUXT_SESSION_PASSWORD` | none | Secret for the session cookie, at least 32 characters; required |
| `HAZE_MCP_TOKEN` | none | Token for the MCP server at `/mcp`, at least 32 characters; without it the MCP server is off |
| `DATABASE_URL` | `file:/data/haze.db` | Path to the SQLite file |
| `TZ` | `Europe/Berlin` | Time zone; „Heute nicht“ lasts until midnight in this zone |
| `PORT` | `3000` | HTTP port |

Tags: `latest`, `X.Y.Z` and `X.Y` (e.g. `ghcr.io/sleepypxnda/haze:0.6.0`).

## Fill the list with Claude Code

1. Create a token with `openssl rand -hex 32`, put it as `HAZE_MCP_TOKEN=<token>` into an `.env` file next to `docker-compose.yml`, and run `docker compose up -d`.
2. Add haze to Claude Code for your user, not in a project's `.mcp.json`, so the token never lands in a repository:

   ```bash
   claude mcp add --scope user --transport http haze http://<your-host>:3000/mcp --header "Authorization: Bearer <token>"
   ```

3. Ask for a recipe, e.g. „Chili für 4 auf die Einkaufsliste“. Claude proposes the ingredients and writes them to the list after your OK. Reload the list page to see them.

> [!WARNING]
> Over plain HTTP the token crosses your network unencrypted, like the password. Use HTTPS outside your home network.

## Development

Requirements: Node 22+, pnpm.

```bash
pnpm install
pnpm dev       # http://localhost:3000
```

Set `HAZE_USERNAME`, `HAZE_PASSWORD` and `NUXT_SESSION_PASSWORD` in a `.env` file first.

| Command | Purpose |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm test` | Vitest (business logic in `shared/utils/`, API and migration tests) |
| `pnpm lint` / `pnpm typecheck` | ESLint / vue-tsc |
| `pnpm build` | Production build |
| `pnpm db:generate` | Generate a migration from `server/db/schema.ts` |
| `docker compose up --build` | Build and start the production image locally |

**Stack:** Nuxt 4 · shadcn-vue (Reka UI) · Tailwind CSS v4 · Drizzle ORM + SQLite (libsql) · nuxt-auth-utils · @vite-pwa/nuxt · VueUse · zod · Vitest

### Project structure

```
app/          Nuxt frontend (pages, components, composables)
server/       API routes, DB schema and client, server utils
shared/utils/ Pure business logic (quick input, floor plan, route, sync queue …) with tests
drizzle/      SQL migrations
docs/         Architecture, behaviour per area, screenshots
```

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): architecture and decisions
- [`docs/SPEC.md`](docs/SPEC.md): shipped behaviour per area
- [`CHANGELOG.md`](CHANGELOG.md): changes per release

## Release

A GitHub release with the tag `vX.Y.Z` builds and publishes the Docker image (`.github/workflows/docker.yml`), each platform on its own native runner; the version in `package.json` is set to the same number in the release commit. CI (lint, typecheck, tests, build, and a Docker image per platform that must start and answer `/api/health`) runs on every pull request and on `main`.

## License

[MIT](LICENSE) © 2026 SleepyPxnda
