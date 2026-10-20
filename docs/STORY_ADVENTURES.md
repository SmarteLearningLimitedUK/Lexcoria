# English scene and gameplay pass

## Request and scope

This pass addresses the user's English-specific island artwork request, the poor use of space in Punctuation Panic, the disconnected potion/anvil scenery in Grammar Gauntlet, redundant Topics/Repair controls, and the request for actual game objectives rather than decorative quiz screens.

Assumptions: keep the current English island grouping, SATs content domains, shared Matharia-style HUD/dock, characters, touch/keyboard access, untimed play, scoring events, subscriptions and access gate. The user explicitly requested new English artwork and a narrative/gameplay redesign. No external legacy assumptions or hidden systems were used. No new backend, analytics, boss system, deployment, commits or branches are included.

The Matharia reference was inspected read-only: its `src/components/game-ui/GameScreenLayout.tsx`, `src/games/PlaceValuePanicGame.tsx`, `src/games/place-value-panic.css` and `src/design/legend-theme.css`. The presentation principle is one bounded active workspace in a complete illustrated environment, with task controls subordinate to the playfield and the common HUD outside it. Maths content and logic are not copied into English.

## Playable changes

- **Grammar Gauntlet — restore the royal storybook.** Select the wrong word and drag or choose its replacement, then confirm. The page updates, correct repairs earn a visible archive seal and fill the page collection, and the next page turns. Incorrect answers cost a life and show the correction. The existing Ink Imp is the story antagonist, not an unrelated anvil. Each random run includes two sentence repairs and one challenge from every assigned grammar domain; advanced content is in the same adventure rather than hidden behind Skills/Topics/Repair buttons. All four choices preserve their correct answer when shuffled.
- **Formal Fixer — royal post.** Drag or choose a formal replacement to rewrite the actual letter. Send letter seals and animates a correct envelope into the outbox, increasing the delivered-letter count. An incorrect letter is returned with the rule/correction and does not count as delivered. Eleven letters cover Standard English, formal vocabulary, formal structures, the formal subjunctive and hypothetical subjunctive. The redundant mode switch is removed. The reset control stays a 48px utility rather than taking half the action row.
- **Punctuation Panic — recover the stolen marks.** The original cycling-slot and damage/combo mechanics are retained. A compact, integrated phantom/hero encounter replaces the expanding opaque battle panel. The sentence is a readable manuscript on the writing desk. Slots start blue, become yellow after interaction, then green/red on submission. Every slot is at least 48×48px. Feedback replaces the mission line instead of expanding another panel into the playfield.
- **Shared scenes.** Existing reading, matching, ordering, word-building and rune activities remain their own mechanics. Where a known round count and sufficient free arena space are available, the scene now states its objective and accumulates visible rewards from the real correct-answer count. The collection does not appear complete early. Workshop successes now advance rewards too. Actors and rewards reserve separate bounds. Restoration activities use the writing-room setting and manuscript prop rather than an arbitrary potion/anvil combination. This is not a claim that every mini-game has been rebuilt into a bespoke new game.
- **Topic controls.** Curriculum quests now start a balanced mixed run directly. All assigned domains remain in the pool; the separate Topics and Repair navigation is no longer rendered.

## Artwork and generation

Built-in `image_gen` mode was used, not the API/CLI fallback. The existing repository `legend-island-atlas.webp` was inspected and used as the visual-style reference. Full final prompts are in `ENGLISH_ART_PROMPTS.json`.

Final project assets:

- `src/assets/maps/english-gps-island.webp` — book-tower grammar academy, punctuation sculptures and comma stepping stones.
- `src/assets/maps/english-reading-island.webp` — open-storybook library, tree reading rooms and floating blank pages.
- `src/assets/maps/english-wordcraft-island.webp` — dictionary stronghold, quill inkpot and A/B/C letter blocks.
- `src/assets/maps/english-trials-island.webp` — book-portal academy, quill towers, scrolls and trophy.
- `src/assets/legends/scriptorium.webp` — complete royal writing room with books, quills and a clear desk; no potions, alchemy apparatus or anvil.
- `src/assets/english/royal-outbox.webp` — illustrated blue/gold oak postal cabinet with letter slot, quill crest and sealed envelopes; replaces the flat placeholder outbox.

The four island sprites have real alpha transparency and are 896×896. The room is an opaque 1536×1024 illustration; the transparent outbox is 616×640. `qa/prepare-english-art.mjs` performs only deterministic resizing/WebP format conversion of the generated PNGs, preserving alpha; all creative imagery came from the built-in image tool. Total new artwork is approximately 1.7 MiB. UI labels, question text and interactive content remain live HTML, not baked into the art. Decorative punctuation/letter props are part of the English scenery.

## Responsive behaviour

Phone portrait keeps the story/manuscript and four aligned choices as the core workspace. Small portrait condenses decorative actors, progress chrome and paper padding without shrinking touch targets. Short landscape places the manuscript and equal two-by-two choices beside one another, with feedback in the top mission area. Punctuation's portrait battle display becomes a compact opponent/health grouping in short landscape. The HUD and action dock remain outside the playfield. Reduced motion disables the decorative animation; live controls are not rotated/faded by page-turn effects.

## Files changed in this pass

- `src/screens/WorldMap.tsx`, `src/design/lexcoria-map.css`: English island artwork and matching detail previews.
- The six image assets listed above.
- `src/main.tsx`, `src/design/manuscript-adventure.css`: isolated narrative workspace/responsive styles, imported after the shared shell.
- `src/components/game-ui/GameScreenLayout.tsx`: optional explicit opt-out of unrelated automatic encounter props; default behaviour is retained for other activities.
- `src/components/game-ui/GameExperienceContext.ts`, `src/components/game-ui/GameEncounterScene.tsx`: coherent scene mapping, objectives, correctly bounded actors and reward progression.
- `src/components/game-ui/RoyalMailScene.tsx`: outbox, envelope delivery and delivery progress.
- `src/games/english/GrammarGauntletGame.tsx`, `src/systems/content/english/grammarAdventure.ts`: unified storybook adventure and answer-preserving balanced run.
- `src/games/english/FormalFixerGame.tsx`, `src/systems/content/english/royalLetters.ts`: unified letter-delivery adventure and curriculum-tagged letter bank.
- `src/games/english/AdventurePuzzleGame.tsx`, `src/systems/content/english/adventurePuzzles.ts`: optional royal-mail presentation, domain reporting and optional mode controls; existing sorting/ordering mechanics are preserved.
- `src/games/english/PunctuationPatrolGame.tsx`: compact narrative scene, touched-slot states and top-line feedback.
- `src/games/english/CurriculumQuestGame.tsx`: mixed revision directly, without the redundant topic/mode navigation.
- `src/games/english/EnglishReadingShell.tsx`, `src/games/english/EnglishSelectTwoShell.tsx`, `src/games/english/NounPhraseBuilderGame.tsx`, `src/games/english/StorySequencerGame.tsx`: pass true round/correct counts into the shared objective system.
- `qa/verify-story-adventures.ts`: balanced bank/shuffle checks, three-game viewport checks and real interactions.
- `qa/verify-legends-gameplay.ts`: update grammar locators and check lives in the shared HUD rather than duplicated card text.
- `qa/verify-matharia-shell.ts`: wait for the real entrance transition before measuring layout.
- `qa/prepare-english-art.mjs`, `docs/ENGLISH_ART_PROMPTS.json`, `docs/WORLD_MAP_REDESIGN.md`, `docs/STORY_ADVENTURES.md`: artwork preparation, exact prompts, provenance and implementation record.

## Validation

The regression checks cover the three rebuilt games at 320×568, 390×844, 768×1024, 1440×900, 667×375 and 844×390; no HUD overlap, page scrolling, clipped panels or undersized visible controls. Interaction checks cover drag-to-preview then confirm, page collection/advance, incorrect life loss, phantom damage, rewritten letters and delivery rewards. Content checks cover 100 shuffled grammar runs, each assigned domain, valid answer preservation and eleven formal letters across five domains. Broader curriculum and shared-shell regression checks are run separately. Results are recorded in the task handoff; screenshots are in ignored `qa-artifacts/story-adventures/`.

### Final results — 16 October 2026

- TypeScript (`npm run lint`) and the normal production build pass. The production build has no local-preview access flag.
- `verify-story-adventures.ts` passes all three rebuilt games at all six sizes in Chromium and WebKit, including the actual drag/repair, reward, life-loss, phantom-damage and letter-delivery interactions; no runtime errors.
- `verify-matharia-shell.ts` passes all 23 game routes at 667×375, all fourteen simulated portrait/landscape safe-area cases, and Help/focus, working-board persistence, Sound/Music preferences, Back and passage-book interactions. This is not a claim of a completed 23-game-by-six-size run: earlier extended runs encountered local navigation timeouts. The final targeted run uses document commit plus explicit rendered-screen readiness.
- The narrow notched-layout checks found and fixed insufficient Grammar action space and a long Word Class mission card. Short-landscape adventure feedback replaces the instruction/source text rather than stacking an extra explanation over the workspace.
- `verify-world-map.ts` passes the new artwork at 390×844 and 1440×900 with and without simulated safe areas, all four island routes, the six-game maximum, touch/keyboard/focus behaviour, reduced motion, saved progress and recommendations.
- `verify-word-class-drag.ts` passes all six sizes, swap/return/reset, keyboard lift/drop/cancel, native touch events and completion of all six shuffled rounds using drag and drop.
- `verify-english-curriculum.ts` passes: 136 GPS questions across 51 domains, 25 spelling rules, 100 contextual words, 213 statutory entries, all eight reading domains, the 1,718-word/50-mark reading structure, partial marking and 100 random papers.

Final logs and screenshots are kept in ignored `qa-artifacts/`. Tests use isolated browser saves and a loopback-only preview; the user's development server and saved progress are not changed. Nothing is published.
