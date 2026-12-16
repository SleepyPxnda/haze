# haze

Shopping route planner: keep a shopping list, draw the floor plan of your stores once, and walk the shortest route through the store. Part of the [cloudypanda](https://cloudypanda.de) tool family. Self-hosted, one SQLite file, UI in German.

## Status

Planning. The app is built feature by feature; see `docs/ARCHITECTURE.md` for the intended structure.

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
