# haze

Shopping route planner: keep a shopping list, draw the floor plan of your stores once, and walk the shortest route through the store. Part of the [cloudypanda](https://cloudypanda.de) tool family. Self-hosted, one SQLite file, UI in German.

## Status

Planning. The app is built feature by feature; see `docs/ARCHITECTURE.md` for the intended structure.

## Run with Docker

Images are built for every published GitHub release (`vX.Y.Z`) and pushed to `ghcr.io/sleepypxnda/haze`.

```bash
docker compose up -d
```

The app listens on port 3000 and keeps its data in `./data`.
