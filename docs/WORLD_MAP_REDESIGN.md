# Lexcoria world map

## Scope and assumptions

Map-only redesign requested to match the current Matharia aesthetic. English island names, order, games, progression, access checks and shared navigation remain unchanged. No deployment, backend, billing or gameplay changes are included.

The explicitly requested reference is the owner-supplied `D:\BrainZilla\GitHub\SATsLegends` repository, already documented in `ENGLISH_RELEASE_NOTES.md`. It was inspected read-only. No external legacy assumptions or hidden dependencies were used.

## Art direction and provenance

- Visual thesis: a bright illustrated ocean expedition with richly shaded floating islands, blue enamel nameplates and gold progression accents, matching Matharia rather than the old muted static poster.
- Content hierarchy: Lexcoria heading, four directly selectable islands, then optional island detail and Explore Island action. The existing Profile / Rewards / Parent / Calm dock stays in the shell.
- Interaction thesis: staggered island arrival, illustrated terrain lift on hover/focus, and drifting dotted routes with shoreline/light motion. Reduced-motion preference disables these effects.
- Actual Matharia reference files: `src/screens/WorldMap.tsx`, `src/design/map-exploration.css`, `src/design/map-effects.css` and `src/components/world-map/MapAtmosphere.tsx`.
- `legend-ocean.png` is an unchanged copy of Matharia's `src/assets/maps/matharia-ocean-rich.png`.
- `legend-island-atlas.webp` is retained as the Matharia style reference, not the active island artwork. The active map now uses four original transparent English-themed sprites: `english-gps-island.webp`, `english-reading-island.webp`, `english-wordcraft-island.webp` and `english-trials-island.webp`. Grammar uses punctuation architecture, reading uses an open-storybook library, wordcraft uses dictionary towers/quills/letter blocks, and the final academy combines books, quills and a trophy. Island details reuse the matching sprite rather than unrelated scenery.
- The former long book/cloud/moon poster is replaced on the world map. English names and subject crests identify the four destinations. Related gameplay scene changes are documented separately in `STORY_ADVENTURES.md`.

## Layout and accessibility

All four islands fit in a two-by-two portrait chart or a staggered four-island wide chart. The shared dock and all four safe-area edges are reserved. Artwork and its nameplate belong to the same large touch target, eliminating misaligned invisible poster hotspots.

Availability is explicit: next adventure, explore, complete or locked. Completed stars are read from existing player data, capped per level as before; the first unlocked unfinished island is recommended. Locked islands cannot be entered through the detail action.

Details use the existing dialog focus helper, Escape/close/backdrop dismissal, focus restoration to the selected island, accessible progress and a minimum 48px primary/close control. Background map controls become inert while details are open. A compact short-screen layout keeps the action visible.

## Changed files

- `src/screens/WorldMap.tsx`: replaces static poster/hotspots and unused maths accent branches with the illustrated four-island navigation.
- `src/design/lexcoria-map.css`: isolated responsive map, materials, motion, safe-area and detail layouts.
- `src/english-theme.css`: removes obsolete map-poster and pill styles only; other pre-existing edits are preserved.
- `src/assets/maps/legend-island-atlas.webp`: reference island art.
- `src/assets/maps/legend-ocean.png`: reference ocean art.
- `qa/verify-world-map.ts`: map-specific browser regression checks.
- `docs/WORLD_MAP_REDESIGN.md`: this scope, provenance, assumptions and verification record.

## Verification

`npm run lint` and normal `npm run build` pass. No preview access flag is included in that production build.

The targeted browser test checks six viewport sizes (320×568, 390×844, 768×1024, 1440×900, 667×375 and 844×390), each with and without simulated safe areas. It checks four visible/selectable islands, no page scrolling, no island/heading/dock overlap, no clipped nameplates, detail/action bounds, focus restoration, all four Explore/Back routes and the existing 6/6/6/5 game counts. It also checks touch dismissal, keyboard selection/focus wrapping, reduced motion, saved progress and next-island recommendation.

Chromium and WebKit pass these layout and interaction checks. The final navigation/progress checks use an isolated local build at `http://127.0.0.1:4178`, after a dev-server reload stalled. Its existing local-preview flag is restricted to ignored `qa-artifacts/map-preview/`; normal `dist/` is built separately without that flag. Test saves are isolated browser-context fixtures, not changes to the user's progress. No production deployment is performed.

Run `npx tsx qa/verify-world-map.ts`; use `ENGLISH_QA_BROWSER=webkit` for Safari-engine coverage. Generated screenshots are stored in ignored `qa-artifacts/world-map/`.

The subsequent English-specific artwork pass is documented in `STORY_ADVENTURES.md`. Its final map regression rechecks 390×844 and 1440×900, each with and without safe areas, plus all routes, progress and accessibility interactions. The six-size results above describe the original map-layout pass, not a new six-size run of the replacement artwork.
