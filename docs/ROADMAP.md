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
