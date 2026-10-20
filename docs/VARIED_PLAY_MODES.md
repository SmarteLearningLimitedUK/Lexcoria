# Beyond answer selection

## Scope and assumptions

This pass changes four previously quiz-led defaults, not every game in the suite. Existing construction, defence, punctuation, chronology, dictation, postal and paper modes remain. Keep the shared HUD, existing artwork/palette, untimed play, scoring contract and curriculum banks. No backend, deployment, microphone access or new external assets are introduced. No external legacy assumptions were used.

The learner's request was refined during implementation: interaction must go beyond selecting or dragging answers. The four default activities therefore use writing, continuous circular movement, scratch gestures and directional swiping. Keyboard equivalents are provided rather than making motor precision a prerequisite.

## New activities

| Game | Learning action | Game action | Completion |
| --- | --- | --- | --- |
| Sentence Surgery | Write a complete sentence from all four shuffled clues; preserve capitals and punctuation | Restore pages on the royal repair line | Submit the written repair |
| Cohesion Connector | Place pronouns/conjunctions in three related sentences | Rotate the story crank clockwise through one revolution | Power the completed circuit; a click alone does nothing |
| Word Meaning Woods | Use the accessible story to match three contextual words to meanings | Rub away fog on rune cards; matched pairs stay recovered | Claim all three pairs; mismatches cost a heart |
| Summit Summariser | Pack exactly two main events, not incidental details | Swipe upward to climb to the next camp | A click alone does not climb; green facts reveal the model summary |

Sentence repairs are constrained writing, not open-ended AI marking: the instruction specifies the order and all required phrase clues. The accepted reconstruction normalises Unicode apostrophes and repeated whitespace, but retains capitalisation and punctuation. Alternative phrasing is not claimed to be automatically assessed. Existing broader curriculum practice remains available through Revision → Adventure in each updated game.

Keyboard: type into Sentence Surgery; choose a rune and socket with Enter; turn the crank with eight right-arrow presses; uncover a fogged rune with four Space/Enter presses; climb with Up Arrow. Pointer controls accept mouse, pen and touch. Fog requires coverage across multiple regions, not one click. The crank integrates clockwise angular travel instead of responding to a press. A climb requires an upward stroke of at least 48px.

## State and accessibility

- Six sentence repairs, four story circuits, three contextual rune stories and three summary expeditions: 16 authored stages.
- Stage order, sentence clues, rune-bank order, card layout and fact-bank order randomise without changing answer identities. Sentence clues never start in canonical order.
- Inputs remain blue, selections yellow, correct answers green and errors red. Incorrect circuits expose the corrected links; summaries expose the two essential facts.
- Each correct stage awards 120 XP; standard hearts and result events use the existing shared session contract. Rune mismatch mistakes also affect stars. Three hearts depleted ends the game.
- Feedback advances after 1.2 seconds. Timers and scratch-pair delays are cancelled on unmount; switching to Revision cannot leave an active completion callback.
- Passages can be reopened freely. Opening a book does not reveal hidden runes or count as submission.
- Help and practice briefings explain the actual input actions, including keyboard equivalents, instead of describing every mode as Submit-based.
- Compact landscape circuits show one gap at a time and automatically move to the next socket; links can be revisited before turning the crank.
- Characters/props use the existing cropped artwork and stand on a ground plane or camp ledge. Compact layouts prioritise input space and hide scenery when it cannot fit. Reduced-motion preferences disable decorative transitions without disabling controls.

## Files changed

- `src/systems/content/english/varietyMissions.ts`
- `src/games/english/VarietyMissionGame.tsx`
- `src/games/english/VarietyMissionBoards.tsx`
- `src/components/game-ui/MissionGestures.tsx`
- `src/components/game-ui/useMissionDrag.tsx`
- `src/design/variety-missions.css`
- `src/games/english/SentenceSmithGame.tsx`
- `src/games/english/CohesionConnectorGame.tsx`
- `src/games/english/WordSenseGame.tsx`
- `src/games/english/SummarySelectGame.tsx`
- `src/games/english/ReadingCurriculumGame.tsx`
- `src/games/english/EnglishAssessmentGame.tsx`
- `src/main.tsx`
- `src/App.tsx`
- `src/gameMeta.ts`
- `src/systems/content/islandBlueprint.ts`
- `src/systems/content/english/missionInstructions.ts`
- `qa/verify-variety-missions.ts`
- `qa/verify-mission-touch.ts`
- `qa/verify-legends-gameplay.ts`
- `qa/verify-revision-flow.ts`
- `docs/VARIED_PLAY_MODES.md`

## Verification

Run `npm run lint`, `npm run build`, `npx tsx qa/verify-variety-missions.ts`, and `npx tsx qa/verify-mission-touch.ts`. Browser checks accept `ENGLISH_QA_URL`; the full mode check also accepts `ENGLISH_QA_BROWSER=webkit` and `ENGLISH_QA_SIZES`.

The mode check covers screen bounds, touch targets, genuine gestures versus clicks, complete runs, curriculum round-trips, correction states, hearts, passage access, reduced keyboard viewport and keyboard equivalents. The touch check sends native Chromium browser touch sequences, not only mouse movement. These are not substitutes for physical-device or assistive-technology playtests.

Verification results and screenshots are recorded under `qa-artifacts/variety-*` and `qa-artifacts/variety-missions/`.

Final verification passed:
- TypeScript lint and the normal production build, without the QA access override.
- Existing content validation: 159 English questions; 136 GPS questions across 51 domains; spelling and all eight reading domains; partial marking and 100 random papers.
- All 16 adventure stages in Chromium and WebKit, including completion, Revision round-trips, Help, incorrect answers, hearts, book safety and keyboard equivalents.
- Six viewport sizes during implementation; final native-action regression at 320×568 and 667×375 in both engines, plus portrait/landscape safe-area simulations and the reduced keyboard viewport.
- Native Chromium touch sequences: clockwise crank, upward climb, all three scratched rune pairs, claiming rewards and leaving the game. Touch-safe action wrappers reuse the shared buttons and prevent duplicate compatibility-click activation.

No physical iPhone or assistive-technology certification is implied. The local screenshot gallery is `/qa-artifacts/variety-missions/index.html`.

## Text-layout follow-up

Scope assumption: the four newly introduced adventure activities. Existing scene art, gameplay and scoring remain unchanged; no external legacy assumptions were used.

The shared HUD also observes its top wrapper and uses border-box observations: safe-area padding can move the bar without changing either the bar's dimensions or the wrapper's content box. Measuring the padded wrappers prevents stale top and bottom playfield insets. The regression changes safe-area padding without resizing the viewport.

Changes reserve separate space for the scratch-card content and rubbing hint, separate the two story-launcher labels, and stack gesture instructions with explicit line spacing. Redundant rune labels and long gesture-button copy are shortened without changing accessible control names or keyboard alternatives. In short landscape layouts, the story launcher omits its secondary title; the complete title remains available inside the book and in the button tooltip.

Changed files in this follow-up:
- `src/components/UnifiedMiniGameHud.tsx`
- `src/design/variety-missions.css`
- `src/components/game-ui/MissionGestures.tsx`
- `src/games/english/VarietyMissionBoards.tsx`
- `qa/assert-mission-layout.ts`
- `qa/verify-variety-missions.ts`
- `docs/VARIED_PLAY_MODES.md`

The regression check now measures actual text-line rectangles for panel escape and collisions between different labels, in addition to existing panel bounds, control clipping and 48px targets. Set `ENGLISH_QA_ALL_STAGES=true` to check every authored stage before submission and during feedback at every viewport, rather than just each game's opening stage.

Text-layout verification:
- All 16 authored stages were checked at 320×568, 390×844, 768×1024, 1180×820, 667×375 and 844×390 in both Chromium and WebKit. This exposed the notched-landscape launcher overflow, which is corrected by the compact story launcher.
- Final shared-HUD regressions include portrait and landscape safe areas, changing top padding from 44px to 78px to zero without resizing the viewport, complete runs, feedback, keyboard equivalents and the reduced writing viewport. Evidence: `qa-artifacts/text-overlap-final-chromium.log` and `qa-artifacts/text-overlap-final-webkit.log`.
- TypeScript lint and the normal production build pass. Physical-device testing remains separate; no unlimited-viewport or assistive-technology certification is implied.
