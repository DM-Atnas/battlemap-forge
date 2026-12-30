# Battlemap Forge

An independently hosted, private-data dungeon preparation tool. The campaign workspace supports authenticated cloud saves and an independently developed map workshop.

- Open the app at the repository's configured GitHub Pages URL once enabled.
- The DM account is created in Supabase Authentication and explicitly allowlisted in `forge_members`.
- The standalone editor can generate and export maps without a login. It never accesses cloud campaign data.
- The cloud workspace preserves room geometry, notes, traps, stairs, and readiness. Local JSON backups remain important.
- Existing V4 map JSON can be imported through the editor. Campaign backup export is available; automated campaign backup restore is not implemented yet.
- Map Workshop: 16 grid-based shapes, merge/unmerge, adjustable proportions, precise position, duplicates, manual and automatic corridors, zoom and undo/redo. It imports the earlier version 2 project format. Old room geometry and notes are retained; automatic corridors are recalculated. A standalone synthetic-data playground is available at preview/workshop/. DM markers now include reusable private presets, wall snapping, per-marker visibility/status, GM overlay and individual reveal stamps. Individual hallways have independent widths and secret visibility, with player-safe walls and separate reveal PNGs. Try the isolated sample at preview/hallways/. Creature/item/treasure interfaces and sanctuary design remain roadmap features.

See [roadmap](docs/ROADMAP.md) and [security](docs/SECURITY.md). Backend foundation SQL is in [database](database/001-foundation.sql).

For local development, serve this directory over HTTP. No build step or third-party runtime dependency is required. `node --check app.js` and `node tests/geometry.cjs && node tests/markers.cjs && node tests/editor-core.cjs` run syntax/core checks. The optional Playwright smoke test uses mock network responses rather than a real database.
