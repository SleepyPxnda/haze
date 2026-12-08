# Changelog

## Unreleased

- Setup: Nuxt 4 + shadcn-vue + Tailwind v4 scaffold with the cloudypanda theme and haze accent, Drizzle/SQLite with startup migrations, health route, Docker image, login with name and password from `HAZE_USERNAME` / `HAZE_PASSWORD`.
- Catalog: global products, categories and stores on `/products` and `/stores`, with 14 seed categories created once, case- and accent-insensitive name uniqueness, search and category filter on the product list, and header/bottom-bar navigation.
- Floor plans: a grid editor per store (`/stores/<id>/plan`) for shelves, sections and the entrance and checkout, with a reachability check list and a read-only view on phones.
- Floor plans: walls as a separate grid rectangle that blocks aisle cells and shelf, entrance and checkout placement, drawn, moved, resized and deleted like a shelf but without a name or sections, included in the reachability check and the read-only view.
- Floor plans: the reachability check now flags a shelf only once no section side is reachable from the entrance, and marks unreachable sides with "nicht erreichbar" in the shelf panel instead of listing every hidden side as a problem.
- Floor plans: a "Kategorien" tool places categories on sections (one section per category per store, several categories per section), unreachable placements are kept and only reported, and plan edits that remove a section delete its placements with a toast.
- Floor plans: an "Ausnahmen" tool pins a single product to a section in one store, overriding its category's placement for route lookup; plan edits that remove a section delete its exceptions too, with a combined toast.
- Shopping list: a store select with "Route" button above the list opens a computed shortest route through the open entries to the checkout, drawn on the plan and listed as numbered stops, with unresolved entries grouped under "Ort unbekannt".
- Shopping mode: the route page gets checkboxes to check items off while walking the fixed route, muted "Erledigt" stops and a highlighted "Als Nächstes" stop with a split route line, a "Fertig" state, a prompt to recompute the route for new entries, "Erledigte entfernen", and a screen wake lock while the page is open.
- Plan zoom: the route page and the read-only plan view on phones can now be pinched, panned, double-tapped and button-zoomed up to 4× with sharp redraws and a smooth pan to the next stop while zoomed, with Ctrl/⌘ + wheel zoom and drag pan added on desktop for the route page; the desktop plan editor is unchanged.
- Shopping mode: checking off an entry with no known location, or tapping "Stand woanders" on one that has one, opens a panel below the plan asking where it stood; tapping a reachable section selects it without saving, and "Speichern" stores it as a per-product exception for the store while "Überspringen" discards the panel. Each product is asked at most once per visit to the route page, and a learned location takes effect the next time the route is computed.
