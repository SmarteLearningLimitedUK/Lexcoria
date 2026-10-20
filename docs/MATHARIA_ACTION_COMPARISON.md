# Matharia action and visual comparison

## Scope and assumptions

The user requested actual Matharia screenshots, matching graphic/animation quality, and more action rather than another worksheet reskin. Matharia was explicitly identified as the reference, so its current source and artwork at `D:/BrainZilla/GitHub/SATsLegends` were inspected read-only. No hidden systems or external legacy assumptions were used.

Keep React/TypeScript/Vite, the English curriculum, shared HUD/dock, existing selected characters, saved progression and access gates. Lexcoria remains untimed: its new defence mode is turn-based, not a hidden reaction-speed test. No new boss system, backend, analytics, subscription changes, deployment, branches or commits are included.

## Actual reference captures

`qa/capture-matharia-reference.mjs` captures the running Matharia app, dismisses its briefing, waits for loaded fonts and records desktop 1180×820 and phone 390×844 screenshots:

- `/game/1/1`: Place Value Panic — battle scale/materials and active number-stone workspace.
- `/game/3/3`: Area Architect — substantial construction scene and manipulable task model.
- `/game/3/1`: Angle Arena — artillery targeting and projectile presentation.
- `/game/1/41`: Maths vs Zombies — advancing enemies, character articulation and spell volleys.

Outputs: `qa-artifacts/matharia-comparison/matharia-{battle,construction,artillery,defence}-{1180,390}.png`, plus the previous Lexcoria Clause Crusher at both sizes and `captures.json`. These are actual game captures, not generated UI mock-ups. The local reference server uses port 4182; it is not a production deployment.

## What the comparison changed

Matharia's dimensional stone/wood/brass, detailed landscapes, large characters and action-linked animations did not match Lexcoria's flat SVG bridge and tiny floating props. This pass removes that particular visual language instead of adding more unrelated particles around it.

### Clause Crusher — bridge construction

- A dedicated book-academy canyon with a visible missing crossing replaces the unrelated forest clearing.
- Drag words from the sentence into the construction plan, or use the keyboard/tap alternative; deselect a stone or reset to change the plan.
- Confirming the correct clause physically lowers a new bridge section and moves the hero to the next span. Permanent end foundations anchor the crossing; only the middle sections are constructed.
- A wrong plan costs a heart, shows the correction and retries the same checkpoint. An incorrect answer never silently completes a span.
- The nine-checkpoint run includes all six original clause constructions and three shuffled curriculum keystones. All six assigned domains remain represented, including relative pronouns, expanded noun phrases and co-ordinating conjunctions; they are no longer behind a Skills switch.
- Completing the crossing triggers the existing results/progression flow. Score and session events remain authoritative; completion and pending transitions are latched/cleaned up.

### Word Class Wars — quill-tower defence

- Load three physical, illustrated quill towers by dragging words into their word-class slots. Existing swap, return-to-bank, reset, keyboard drag and touch mechanics remain.
- All three towers must be loaded before Fire towers is enabled. A correct loadout launches staggered projectiles, recoils the towers and defeats the enemy wave. An incorrect loadout causes a breach and costs a heart; it is not counted as a stopped wave.
- Nine shuffled waves cover the original eight word types plus possessive/relative pronouns, adverbials, subjects and objects. Progress records the correct domain for each classification.
- Enemies enter and idle while the learner thinks; they do not drain lives merely because time passes.
- Compact landscape reserves separate bounds for source sentence, actors, word bank and tower slots. The primary action is not a duplicate generic Submit/Cast pair.

### Shared artwork and actors

- All four shared flat SVG machines are replaced with material-rich raster art: bridge, manuscript lectern, quill tower and archive vault. Real construction progress is passed to the shared bridge renderer.
- Shared reading/battle/workshop/paper environments use the actual detailed Matharia reference artwork while Lexcoria keeps its blue/cyan/gold HUD palette rather than Matharia's purple HUD palette. Existing bespoke manuscript/post/punctuation logic is retained.
- The new action hero uses the existing selected character painting. Its transparent bounds are measured once and cached; SVG view-box display removes empty source margins without modifying the source image. Body/head masks reproduce the reference's articulated head-look/casting concept. It is still raster character art, not a replacement vector character.
- Attacks, construction lowering, walking, tower charge/recoil and impacts respond to real game state. Reduced motion disables these effects. Only decorative idle/mist motion repeats; no new audio loop is added.

## Assets and provenance

Five new English assets were generated with the built-in `image_gen` tool, using the inspected Matharia battle environment as a style reference only. Exact final prompts and mode are in `ACTION_ART_PROMPTS.json`. Original generated PNGs remain in Codex's generated-images directory; project-bound deliverables are WebP files in this repository:

- `src/assets/action/clause-canyon.webp`: original open-span English academy environment.
- `src/assets/action/clause-bridge.webp`: transparent complete bridge; the engine reveals individual constructed sections.
- `src/assets/action/quill-tower.webp`: transparent dictionary/quill artillery tower.
- `src/assets/action/manuscript-lectern.webp`: transparent restoration lectern with blank pages for live text.
- `src/assets/action/voice-vault.webp`: transparent book-shaped archive vault.

Reference artwork is copied only from the explicitly requested Matharia repository:

- `src/assets/action/battle-arena.webp` ← `src/assets/maps/scenes/place_value_panic.webp`.
- `src/assets/action/construction-yard.webp` ← `src/assets/maps/scenes/area_architect.webp`.
- `src/assets/action/detective-study.webp` ← `src/assets/maps/scenes/data_detective.webp`.
- `src/assets/action/spell-workshop.webp` ← `src/assets/maps/scenes/formula_forge.webp`.
- `src/assets/action/defence-garden.webp` ← deterministic WebP conversion of the current `src/assets/maps/premium/zombies-garden-wide-v2.png`, not the older flat garden asset.

`qa/prepare-action-art.mjs` performs format conversion/resizing and preserves real sprite alpha. It does not invent or creatively edit the artwork. No source character artwork is overwritten. Questions, answer states, counters and labels remain live HTML.

## Files changed in this pass

- `src/games/english/ClauseKeepGame.tsx`, `ClauseConstructionGame.tsx`: replace the clause worksheet/mode switch with construction gameplay.
- `src/games/english/WordWardenGame.tsx`, `AdventurePuzzleGame.tsx`: defence mode, curriculum waves and Fire towers integration; other adventure mechanics stay intact.
- `src/systems/content/english/clauseConstruction.ts`, `wordDefence.ts`: answer-preserving construction runs and domain-tagged defence waves.
- `src/components/game-ui/ClauseBridgeScene.tsx`, `RuneDefenceArena.tsx`, `LegendActionHero.tsx`: physical stage, combat state and selected-character articulation.
- `src/components/game-ui/WordClassDragBoard.tsx`: optional illustrated tower presentation; retains pointer/keyboard drag logic.
- `src/components/game-ui/AdventureStageMachine.tsx`, `GameEncounterScene.tsx`, `GameExperienceContext.ts`: replace flat props, use actual progress and select richer environments.
- `src/design/action-adventures.css`, `src/main.tsx`: bounded action layouts, material presentation, purposeful motion and reduced-motion support. A punctuation-chip text-fit issue found by regression checks is also scoped here.
- `src/App.tsx`: Help describes the new actions, retry/breach rules and keyboard controls.
- The ten artwork files listed above.
- `qa/capture-matharia-reference.mjs`, `capture-action-comparison.ts`, `prepare-action-art.mjs`, `verify-action-adventures.ts`; updated `qa/verify-word-class-drag.ts`.
- `docs/ACTION_ART_PROMPTS.json`, `docs/MATHARIA_ACTION_COMPARISON.md`.

## Comparison gallery and validation

`qa/capture-action-comparison.ts` captures the rebuilt games and a real barrage frame, then creates `qa-artifacts/matharia-comparison/index.html` with phone/desktop comparisons. Open it through the development server. Screenshots and test saves are isolated QA artifacts, not modifications to the user's saved progression.

This is a concrete two-mode action rebuild plus suite-wide environment/shared-prop changes, not a claim that every mini-game is now a bespoke action game or that subjective AAA production quality can be established by automated tests. Final checks and their exact scope are appended after verification.

### Final verification — 16 October 2026

- `npm run lint` and the normal production build pass. The normal `dist/` build does not include the local-preview access flag.
- Construction/defence layout checks pass at 320×568, 390×844, 768×1024, 1180×820, 667×375 and 844×390 in Chromium and WebKit, with no scrolling, escaped panels or undersized tested controls.
- All nine construction checkpoints, correct bridge-piece counts, drag-to-plan, life loss, same-checkpoint retry and completion pass in Chromium at 320/667/1180 widths and WebKit at 390/667 widths. One hundred shuffled runs preserve valid answers and every assigned clause domain.
- The defence regression passes all six sizes, pointer swap/return/reset, keyboard lift/drop/cancel, native browser touch, incorrect-loadout breach/life loss, and all nine shuffled waves at 390/667 widths. A loaded tower is not automatically treated as correct.
- The fixed-build shared-shell check passes all 23 game routes at 320×568 and 667×375, fourteen simulated safe-area cases, Help/focus, working-board persistence, Sound/Music preferences, Back and passage-book behaviour.
- Curriculum regression passes 136 GPS questions/51 domains, 25 spelling rules, 100 contextual words, 213 statutory entries, all eight reading domains, the 1,718-word/50-mark reading structure, partial marking and 100 random papers.
- Visual inspection compares the actual Matharia captures with the new environments, raster machinery, character scale, constructed bridge and tower barrage. The gallery includes both viewport sizes, not just a desktop mock-up.

Development HMR interrupted an earlier WebKit flow. Final verification therefore uses an isolated loopback-only static build on port 4191 with the existing preview flag restricted to ignored `qa-artifacts/action-preview/`. Source is frozen during that run; the normal production build and access gate remain separate. The temporary reference/QA servers are stopped after capture; the user's development server on 4175 remains running.

Open the delivered gallery at `http://127.0.0.1:4175/qa-artifacts/matharia-comparison/index.html`. Logs, captures and the generated gallery are ignored QA artifacts. No production publication was performed.
