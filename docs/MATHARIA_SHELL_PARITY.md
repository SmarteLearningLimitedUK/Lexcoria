# Matharia shell integration

## Source and scope

The current local Matharia source is `D:\BrainZilla\GitHub\SATsLegends`, already identified as the owner-supplied reference in `docs/ENGLISH_RELEASE_NOTES.md`. Its files were inspected read-only. No files in that repository were changed.

This change ports the game shell, not Matharia's maths content, website, subscriptions or backend. Lexcoria retains its English curriculum, characters already present in this repository, game mechanics, reading books and untimed play.

## Shared shell

- `UnifiedMiniGameHud.tsx`: Matharia's mission title, level/practice label, avatar, heart lives, streak and mock-run presentation replace the bespoke Focus bar. Timers remain hidden in English.
- `GameActionDock.tsx`: Matharia's labelled Back, Help, Board, Sound and Music controls replace the separate English dock. As in Matharia, the working board is not offered during mock papers. Back navigation belongs to the shell, so duplicate Exit controls are hidden when it is present.
- `design/legend-theme.css`: the reference material, button, panel, mission-card, dock, dialog, menu and interaction styles are copied from Matharia. English palette and responsive adaptations are isolated in `design/lexcoria-shell.css`. English island/profile panels use those same material tokens rather than their former independent teal surfaces.
- `PracticeIntroPopup.tsx` and `useDialogFocus.ts`: the reference briefing layout, entrance animation, focus trap, Escape dismissal and focus restoration are reused. Maths-specific revision-workshop imports are not brought into English.
- `GlobalWorkpadDialog.tsx`: the same working-board dialog is adapted to English sentence/evidence notes and punctuation tiles instead of number and operation tiles. Notes survive closing/reopening during a level and clear when changing levels.
- `useShellMusic.ts`: the reference generated-score notes/chords and bounded scheduler are adapted to an isolated English hook. It starts only after a trusted gesture, respects Sound/Music preferences, stops on visibility changes and dialogs, and disposes voices, listeners, timers and its audio context. Matharia's recorded level-track mappings are not imported.
- Fredoka Variable and Baloo 2 are self-hosted using the same package versions as the reference. Google Fonts network requests are removed. Motion follows the user's reduced-motion preference.
- The shared layout primitives were compared with Matharia; their existing structure already matched. The question frame receives the same inspection hooks, without injecting maths-specific question-copy helpers.

## Layout adaptations

Actual HUD/dock bounds are measured with ResizeObserver, including stage scale and safe-area padding. Playfields reserve those measured bounds rather than guessing a fixed dock height. Foreground content also respects left/right landscape notches; scenery remains full bleed.

Portrait uses stacked missions and playfields. Short landscape screens place missions beside the puzzle and keep Submit above the utility dock. Decorative/repeated headings are condensed before interaction targets. Word Class Wars remains drag-only, with 48px word tiles and drop targets. Its sentence moves beside the board in short landscape layouts. Punctuation Mastery chips share a row instead of consuming one row each. Blue, selected-yellow, correct-green and incorrect-red answer states are preserved.

## Assumptions

- "Matharia shell" means the current documented local source, rather than a remembered screenshot or an inferred older release.
- English content and its distinct palette remain; maths content and mathematical working-board tiles do not belong in Lexcoria.
- This is a local implementation. Production deployment and access-control changes were not requested.
- No external legacy assumptions were used. The only external repository consulted was the documented, explicitly requested Matharia reference.

## Changed files for this request

- `index.html`
- `package.json`
- `package-lock.json`
- `src/App.tsx`
- `src/main.tsx`
- `src/index.css`
- `src/english-theme.css`
- `src/design/legend-theme.css`
- `src/design/lexcoria-shell.css`
- `src/gameHudEvents.ts`
- `src/audio/useShellMusic.ts`
- `src/components/UnifiedMiniGameHud.tsx`
- `src/components/GameActionDock.tsx`
- `src/components/game-ui/GameUiKit.tsx`
- `src/components/game-ui/PracticeIntroPopup.tsx`
- `src/components/game-ui/useDialogFocus.ts`
- `src/components/game-ui/GlobalWorkpadDialog.tsx`
- `src/components/results/LevelResultsModal.tsx`
- `src/layout/ScreenPrimitives.tsx`
- `src/games/english/AdventurePuzzleGame.tsx`
- `src/games/english/PunctuationMasteryGame.tsx`
- `qa/verify-english-iphone.mjs`
- `qa/verify-matharia-shell.ts`
- `docs/MATHARIA_SHELL_PARITY.md`

Pre-existing changes elsewhere in the working tree are not part of this shell integration.

## Verification commands

- `npm run lint`
- `npm run build`
- `npx tsx qa/verify-matharia-shell.ts`
- `npx tsx qa/verify-word-class-drag.ts`

Browser QA accepts `ENGLISH_QA_URL`, `ENGLISH_QA_BROWSER=webkit` and an optional comma-separated `ENGLISH_QA_SIZES` width filter. Shell coverage checks all 23 games at 320×568, 390×844, 768×1024, 1440×900, 667×375 and 844×390, plus simulated notch/home-indicator insets, Help, keyboard focus, board persistence, audio preference controls, Back navigation and opening the reading book. Drag QA checks mouse, keyboard and actual touch dragging, swaps, return/reset and completion of all six shuffled Word Class Wars rounds. Screenshots are written under the ignored `qa-artifacts/matharia-shell` directory.

For an immutable local QA build only, the existing `VITE_ALLOW_GAME_PREVIEW=true` option can be used with an output directory under `qa-artifacts`, served on loopback. The normal production build keeps its access gate unchanged.

## Verification results

- TypeScript check and normal production build pass.
- Chromium shell matrix: all 23 games pass at all six listed viewport sizes; Help, board persistence, preferences, navigation and reading-book checks pass.
- WebKit shell checks pass for portrait/landscape iPhone sizes, including simulated notch/home-indicator bounds and the shared controls.
- Mouse, keyboard and native touch drag checks pass, including swaps, return/reset and all six shuffled Word Class Wars rounds.
- The final compact Story Sequencer layout also passes a direct WebKit check with landscape notch/home-indicator insets.
- The broader existing iPhone script passes both game-layout matrices and the mobile map/island/profile flow, then times out navigating to its desktop map check. That extended run is not reported as a complete pass.
- A separate production-gate browser smoke check also times out at navigation. No authentication, subscription or access-gate code is changed in this request.

No deployment is performed by this change.
