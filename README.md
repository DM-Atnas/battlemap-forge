# Battlemap Forge

An independently hosted, private-data dungeon preparation tool. This first development foundation migrates the prior rectangular-map editor into a campaign workspace with authenticated cloud saves.

- Open the app at the repository's configured GitHub Pages URL once enabled.
- The DM account is created in Supabase Authentication and explicitly allowlisted in `forge_members`.
- The standalone editor can generate and export maps without a login. It never accesses cloud campaign data.
- The cloud workspace preserves room geometry, notes, traps, stairs, and readiness. Local JSON backups remain important.
- Existing V4 map JSON can be imported through the editor. Campaign backup export is available; automated campaign backup restore is not implemented yet.
- Rooms are still rectangular. The advanced shape engine, merging, smart markers, library and treasure interfaces and GM overlay are roadmap features.

See [roadmap](docs/ROADMAP.md) and [security](docs/SECURITY.md). Backend foundation SQL is in [database](database/001-foundation.sql).

For local development, serve this directory over HTTP. No build step or third-party runtime dependency is required. `node --check app.js` and `node tests/editor-core.cjs` run syntax/core checks. The optional Playwright smoke test uses mock network responses rather than a real database.
