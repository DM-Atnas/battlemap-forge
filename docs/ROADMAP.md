# Battlemap Forge — release plan

Generate the ordinary. Handcraft the memorable. The default target is roughly 80% plain, functional rooms; interesting encounters and traps should be opt-in.
This is a reusable stand-alone DM toolkit. No automatic Hub integrations and no anti-farming/adaptive respawn work in the first release.

## Foundation
- Separate hosted app and database, explicitly allowlisted DM login, no unauthenticated data.
- Campaign profiles, floor number/name/type, searchable floor selector, readiness checklist, private cloud save/load, revision conflict check, portable backups.
- Stable and development branches; test with separate data before shipping.
- Existing V4 editor compatibility: all 16 themes, up to 120x120 and up to 100 rooms subject to available space, rectangular layout, drag/resize rooms, layout locks and full locks, selective regeneration, assigned stair rooms, notes, random traps, PNG exports, legacy JSON import.

## Map engine
- Rectangle, square, circle, ellipse, hexagon, octagon, L, T, U, cross, semicircle, diamond, crescent, ring, cavern, hourglass.
- Shape proportions, rotation, theme-sensitive variety, blank canvas, pan/zoom, undo/redo, snapping, multi-select, copying, manual corridors and doors, connected walkable areas.
- Merge/unmerge with shared room identity and movable component shapes; geometric union removes internal walls while preserving actual holes. Ring + cross must work.
- Distinct traditional, open, arena and hybrid layouts. Sanctuary builder is a separate future specialized mode. Map validation.

## Dungeon features
- Reusable marker library: maintenance entrance, secret / standard / locked door, stairs, relic socket, treasure cache, trap, teleporter, spawn, repair point; wall snap, unique labels, destination links, per-marker public/GM-only/notes-only visibility.
- Editable trap library and randomized room trap with trigger, effect, clue, detection, bypass and status.
- Maintenance objectives explicitly authored by the DM; linked entrances, damaged component, requirements, effects and status.

## Encounters and rewards
- Reusable creature templates, creature variants and snapshots; encounter placement and quantity.
- Guaranteed carried equipment, harvestable materials, tower coins, additional weighted random bonus drops; bulk rolls.
- Environmental loot chance rises with floor depth and source significance; party level caps rarity. Magic item budgets and explicit DM approval; never auto-distribute unique relics. Custom item and loot tables.
- Campaign-wide searchable treasure ledger with origin, source, discovered/assigned/identified status, holder, session, DM notes, history. Planned loot is not inventory.
- Adaptive respawn and anti-farming explicitly deferred.

## Exports and real-world test
- Player-safe PNG, transparent GM overlay, combined map, matching coordinates/dimensions; numbered references, notes, per-floor and campaign-wide JSON backups.
- Roll20 manual upload; test exports on actual opening floors, including first expedition and repair room.
- Future integrations are optional and publish only explicitly approved player data, no private campaign records in public source.

## Workshop preview
Implemented in development: all 16 grid-based shapes, adjustable proportions for ring/cross/L/T/U/crescent/hourglass, precise size/position, quarter-turn rotation, separate rectangle or mixed generation, a larger primary arena/open hall, grouped unions with retained component identity and holes, group dragging and copies, blank canvas, fit/zoom/scroll, manual room-to-room links with selectable widths, auto/manual routing, connected-floor indicator, and session-local undo/redo. Version 2 JSON loads in version 3; previews stay isolated from cloud data. Existing room notes, traps, locks and assigned stairs are preserved, though corridors are recalculated with the new routing engine. Merged shapes must be unmerged before adjusting individual geometry. Doors, hand-drawn corridor routes, marker/overlay tools, sanctuary-specific design, and richer artwork remain future work.

## DM marker release
- Dedicated marker editing mode and a player-safe preview. 14 built-in reusable presets: maintenance entrances, secret/standard/locked doors, repair points, relic sockets, keys, treasure, trap locations, spawns, teleporters, extra stairs, clues, and custom markers.
- Marker labels, discovery/opening requirements, destination/objective references, status and private DM notes. Wall types snap to actual floor boundaries or eligible door thresholds; markers anchored to rooms follow movement, resize and rotation when geometry allows. Unplaced markers are retained in the directory after room deletion/regeneration, and can be reattached. Full-room locks prevent marker edits.
- Markers are stored in floor project format v4 (v2/v3 import supported). Reusable user-created presets save as owner-private snapshots in the existing forge_library table (kind marker); no database schema changes. Demo presets are session-local.
- Player PNG includes public symbols only, with no DM labels or notes. GM overlay is a matching full-size transparent PNG with private symbols, marker IDs, room numbers, and traps; notes-only markers appear in notes but not exported images. Combined DM PNG remains available. Individual player-safe reveal stamps are 1x1 or 2x2 squares with zero-based placement coordinates in the filename and notes.
- Upload the base map and overlay manually to Roll20's Map and GM layers, using identical page dimensions and alignment. For individual reveals, keep a stamp on the GM layer and move only that stamp to a player-visible layer. The overlay remains private. These are visual markers, not dynamic-lighting wall objects, and they do not conceal floor geometry; use Roll20 fog or a separate map for hidden rooms.
- Future: actual interior door/wall carving, secret-room region masking, interactive destination navigation, full maintenance objective workflow, custom icon artwork, and library management/archive UI.

## Individual and secret hallways
- Automatic corridor width is independent from each customized room-to-room hallway. Select an existing connection in the directory or select two rooms, then set its width (1–4), route preference and Normal/Secret visibility.
- A new customized connection replaces the automatic connection between its rooms. The automatic generator treats customized connections as linked and tries to route around concealed tiles. If a secret path overlaps a visible corridor or another room, the editor warns; only concealed tiles are hidden. Legacy v3/v4 custom links remain additive unless explicitly customized.
- Secret routes appear on the DM map and transparent GM overlay, with solid walls at their entrances in the player export and player preview. A full-size transparent reveal PNG exposes the selected route and its entry thresholds when aligned with the base map. Hidden destination rooms are not automatically masked; use fog or separate maps. No Roll20 dynamic-lighting wall objects are exported.
- Floor project format v5 retains existing v2–v4 imports and needs no database migration. The hallway playground uses synthetic data only.
