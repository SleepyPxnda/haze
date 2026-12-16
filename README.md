# haze

Shopping route planner: keep a shopping list, draw the floor plan of your stores once, and walk the shortest route through the store. Part of the [cloudypanda](https://cloudypanda.de) tool family. Self-hosted, one SQLite file, UI in German.

## Features

- **Shopping lists**: several lists, quick input with quantities and units (`2 Milch`, `500 g Hack`), suggestions from the product catalog, check off, delete with undo.
- **Catalog**: products with categories, stores, and per-store marks for products a store does not sell; the list names the stores that have them.
- **Floor plans**: draw each store once on a desktop grid (shelves, walls, sections, entrance and checkout), place categories on shelf sections, pin single products to a section per store, undo and redo, and a reachability check.
- **Route**: pick a store and get the shortest walk through the list to the checkout, drawn on the plan and listed as numbered stops; zoom and pan the plan on the phone.
- **Shopping mode**: check off along the route, skip a product for today, and teach the app where an unknown product stood or where a product moved to.
- **Offline**: installable as a PWA; the list and the route open without a connection and changes are sent once the device is back online.

## First steps

1. Sign in with the account from `HAZE_USERNAME` / `HAZE_PASSWORD`.
2. Under „Läden“, add a store and draw its floor plan on a computer: entrance, checkout and shelves.
3. Place the categories on the shelf sections with the „Kategorien“ tool.
4. On the phone, add entries to the list, choose the store and tap „Route“.

## Install

haze is a PWA: open it in a browser once while online, then install it from the browser's menu (Android Chrome) or add it to the home screen via „Zum Home-Bildschirm“ (iOS Safari). Once installed it opens even without a connection, using the data from the last online visit, and queues any changes made offline until the device is back online.

## Run with Docker

Images are built for every published GitHub release (`vX.Y.Z`) and pushed to `ghcr.io/sleepypxnda/haze`.

```bash
docker compose up -d
```

The app listens on port 3000 and keeps its data in `./data`.

## Environment variables

| Variable | Description |
| --- | --- |
| `HAZE_USERNAME` | Name of the single account. Created at startup if missing. |
| `HAZE_PASSWORD` | Password of the account, at least 10 characters. Changing it and restarting resets the password. |
| `NUXT_SESSION_PASSWORD` | Secret for sealing the session cookie, at least 32 characters. Required in production. |
| `DATABASE_URL` | SQLite connection string. Defaults to `file:/data/haze.db` in the image. |
| `TZ` | Container timezone. `Europe/Berlin` in the example compose file. |

```yaml
services:
  haze:
    image: ghcr.io/sleepypxnda/haze:latest
    build: .
    ports: ["3000:3000"]
    volumes: ["./data:/data"]
    environment:
      - HAZE_USERNAME=change-me
      - HAZE_PASSWORD=change-me-to-at-least-10-characters
      - DATABASE_URL=file:/data/haze.db
      - TZ=Europe/Berlin
      - NUXT_SESSION_PASSWORD=change-me-to-at-least-32-characters
    restart: unless-stopped
```
