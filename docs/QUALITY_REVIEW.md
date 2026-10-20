# Lexcoria quality review — 16 October 2026

## Standard and scope

Matharia's current shared shell, typography roles, button states, labelled utility dock and illustrated scene presentation are the explicitly requested reference. Its source at `D:\BrainZilla\GitHub\SATsLegends` was inspected read-only. No external legacy assumptions were used.

This is a local QA-and-fix pass, not a deployment, access-control change, new art commission or claim of AAA certification. Existing unrelated working-tree changes remain intact.

Release criteria: gameplay controls remain reachable; no document scrolling or HUD overlap; 48px interaction targets; readable, unclipped answers; valid randomised answer mappings; visible marking and correction; useful passage access; predictable navigation; bounded, preference-respecting audio; reduced-motion support; and persistent results/progress.

## Defects addressed

1. `CurriculumQuestGame` accepted but discarded `alternateMode`. Forward it to the shared shell so Vault Skills, spelling Word Lab and punctuation Topics have a direct return action.
2. Compact matching/statement workspaces exceeded the playfield. Reduce redundant spacing/headings, retain 48px controls, put feedback in the question subtitle, and show True/False or Fact/Opinion labels directly on compact statement buttons.
3. Dictation overflowed when the visual viewport shrank to 390×450. Reflow the input and audio/reader controls into columns, removing repeated decoration rather than reducing targets.
4. The reading dialog inherited the smaller answer-region bounds, leaving little passage height in landscape. Portal it into the full game-layout playfield; retain page turning, evidence marks, keyboard dismissal and focus restoration. Increase Close and compact page-navigation targets from 44px to 48px.
5. Filled noun-phrase slots competed with the mission card in landscape. Allocate a dedicated slot row above the answer bank, beside the question.
6. TypeScript scanned generated QA-build JavaScript because `allowJs` had no output exclusions. Exclude generated artifacts while continuing to check app and QA source.

## Verification record

Results are recorded in `qa-artifacts/quality-*.log`. The local screenshot gallery and machine-readable control/asset audit are at `qa-artifacts/quality-review/index.html` and `report.json`.

Passed initial baseline checks:

- English answer-data validation: 159 questions and three passages.
- Curriculum data checks: 136 GPS questions across 51 domains, 25 spelling rules, statutory lists and all eight reading domains. These are structural checks, not independent educational certification.
- 1,000 seeded randomisation sessions, including answer-index preservation and unsolved ordering/matching layouts.
- Chromium shell: all 23 routes at 320×568, 390×844, 768×1024, 1440×900, 667×375 and 844×390; representative simulated safe areas; Help, board persistence, preferences, Back and passage access.
- Construction: all nine checkpoints, drag placement, life loss, retry and completion; representative defence layouts at six sizes.
- Word-class defence: mouse, keyboard and native browser touch dragging, swaps, return/reset, incorrect-wave breach and all nine waves at portrait/landscape sizes.
- Real sound assets: decode, gesture-only playback, mute interruption, no stacking/loops and hidden-tab cleanup.
- World map: four island routes, maximum six games per island, touch/keyboard selection, focus, saved progress and next-island recommendation.

Final corrected-layout regressions:

- `npm run lint` and the normal production `npm run build` pass after all source changes. The normal build keeps the access gate; preview bypass was used only in isolated loopback QA builds.
- Grammar adventure, noun-phrase building and chronology: every round and resolved state fits at 320×568 and 667×375; repair drag/drop, wrong-word life loss, passage reopening and feedback-exit cancellation pass.
- Full reading (40 questions, 50 marks), GPS (50 questions) and spelling (20 words) practice papers complete at both 320×568 and 667×375. Expected raw scores match (40/50, 46/50 and 16/20), including partial credit, deliberately wrong answers, written responses and review. Standard reading/spelling challenges stop at zero lives; full papers continue.
- WebKit: all 23 routes pass at 320×568, 390×844 and 667×375, plus the representative simulated safe-area and utility-control checks. An earlier run interrupted during exploratory rebuilding is not counted as a pass.
- Chromium and WebKit spelling-control checks pass: requested en-GB language, explicit start/stop, cancellation on exit, no looping, adult fallback and reduced-height input layout. These use a controlled speech adapter; real device voices still need listening tests.
- Round-trip navigation passes for Vault Skills, spelling Word Lab and punctuation Topics.
- Matching/statement puzzles pass the six-size layout matrix and every resolved round at 320×568 and 667×375. Tap, drag, keyboard, touch, one-to-one links, corrections, life loss, saved victory, feedback exit and both Tense Trials modes pass (`quality-paper-release.log`).
- The passage dialog stays inside the full playfield at phone/landscape sizes, has at least 80px of readable scrolling area, retains 48px controls and restores focus on Escape.

Failed exploratory runs are retained in the logs rather than reported as passes. Older test selectors were updated to current Back controls, shared-HUD life counts, the grammar adventure's current question bank and legitimate side-by-side question placement; actual bounds and marking assertions remain. The final gallery audit passes named controls, 48px gameplay targets, text containment, local asset responses, image loading and reduced motion on all 23 routes at 390px and 1180px: 46 screenshots and no recorded runtime/asset errors (`quality-review-complete.log`).

## Remaining production-quality work

- Typography parity is not suite-wide: Voice Switch Vault has the measured Matharia 17/19/22px scale, but other activities retain smaller supporting text and per-game overrides. Full parity requires per-layout adaptation, not global enlargement.
- Reading scenes expose both a story-launch button and a large interactive book. This is usable, but duplicates the same action and weakens the single-focus composition compared with the strongest Matharia scenes.
- Reused scenery, static props and quiz-first modes still vary in narrative integration and action depth. Passing layout checks does not establish the award-level game feel requested; that needs a separate art-direction and playtesting pass.
- Physical iPhone/iPad Safari, real keyboard behaviour, real speech voices, screen-reader usability, low-end GPU/frame pacing, memory pressure, slow-network startup and extended child play sessions remain unverified here.
- No production subscription/login flow, live deployment or independent curriculum/mark-scheme audit is included.

## Changed files for this pass

- `src/games/english/CurriculumQuestGame.tsx`
- `src/games/english/EnglishPaperPuzzleGame.tsx`
- `src/components/game-ui/ReadingBookOverlay.tsx`
- `src/design/lexcoria-shell.css`
- `tsconfig.json`
- `qa/verify-quality-review.ts`
- `qa/verify-revision-flow.ts`
- `qa/verify-legends-gameplay.ts`
- `qa/verify-paper-puzzles.ts`
- `qa/verify-spelling-audio.ts`
- `docs/QUALITY_REVIEW.md`

Assumptions: preserve English content, grading rules, existing artwork/palette, untimed play, shared architecture and production access gates. Use Matharia only as the owner-requested quality reference. No external legacy assumptions were used.
