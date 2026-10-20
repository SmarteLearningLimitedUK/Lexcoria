# Lexcoria gameplay production pass

## Scope and visual source

This pass uses the current repository's illustrated environments, characters, Matharia reference screenshots, shared HUD, React/TypeScript components and gameplay contracts. No other repository, previous chat, external legacy system, subscription service or deployment was used or changed.

The direction is vivid illustrated fantasy with deep blue controls, gold selection/actions, legible opaque question surfaces and restrained, action-led movement. Existing question banks and practice-paper scoring remain available. This is a production-quality implementation pass, not a claim of award-winning or independently certified AAA quality.

## Distinct interactions

| Game | Play mode |
| --- | --- |
| Grammar Gauntlet | Select the incorrect word; place its replacement on the repair bench. |
| Tense Trials | Draw or tap connections between sentences and tense descriptions. |
| Punctuation Panic | Cycle punctuation insertion points; correct answers damage the existing Phantom. Mechanics unchanged. |
| Sentence Surgery | Choose or drag a correction to an animated writing scroll; full topic trails retained. |
| Cohesion Connector | Choose a linking expression and charge an animated bridge. |
| Punctuation Mastery | Tap punctuation chips in the sentence workshop; topic quizzes retained. |
| Inference Island | Read and annotate a page-turning book; answer inference/evidence questions. |
| Evidence Hunter | Mark supporting sentences directly in the passage book. |
| Word Meaning Woods | Contextual vocabulary challenges with a lens-marked storybook. |
| Summit Summariser | Summary challenges in the illustrated trial landscape. |
| Author's Intent Arena | Language-effect questions in the illustrated library with a quill-marked book. |
| Text Detective | Passage retrieval with repeatable book access and retained annotations. |
| Clause Crusher | **New:** select every word of a main, subordinate or relative clause in the sentence. |
| Word Class Wars | **New:** physically drag word tiles into word-class chambers, between chambers or back to the bank; keyboard drag controls are also available. Clicking does not place words. |
| Spellbound Forge | Dictated spelling, animated player-entered rune tiles and audio-state animation; existing Word Lab retained. |
| Noun Phrase Builder | Build expanded noun phrases from draggable modifier tiles. |
| Voice Switch Vault | **New:** rebuild active/passive sentences from phrase tiles; tap filled slots to undo. |
| Formal Fixer | **New:** replace informal phrases on a live letter preview; drag or tap to choose. |
| Trial of Reading | Mixed written, evidence and choice questions; passage remains reopenable. |
| Trial of GPS | Full question paper plus separate 20-word dictation paper. |
| Story Sequencer | Place events on a four-step timeline with tap/drag and undo. |
| Fact or Fiction Forge | Classify statements in a SATs-style multi-row board. |
| Compare & Contrast Canyon | Compare text details with access to the passage book. |

The four new modes include 24 structured rounds. Correct answers award 120 score points and feed the existing end-of-run XP/progression system; wrong answers consume one life, and three lost lives end a normal run. Automatic progression leaves a 2.6-second feedback interval for these new modes. Reset clears the current puzzle without submitting or changing lives. Skills opens the original full curriculum bank, not a reduced replacement bank.

## Shared production treatment

- Character breathing, celebration and recovery states remain confined to measured free scene space.
- Existing alternate pose artwork can contain opaque checkerboard backgrounds. Gameplay retains the transparent base character art and uses motion for reactions instead of swapping in those problematic files.
- Reactive bridge, vault, writing-scroll and rune-chamber props replace repeated foe/anvil art where appropriate.
- Book sigils distinguish reading activities. Page-turn peel effects preserve existing navigation, scrolling and annotation state.
- Quest progress is based on completed questions, with accessible progress descriptions. Encounter health/charge uses the actual quest length where provided.
- Correctness colours remain blue → yellow selection → green correct / red incorrect.
- New interactive puzzle controls have 48px minimum targets. Small landscape layouts place the question and workbench side by side, with actions in a separate bottom row.
- Reduced-motion preferences disable the new animations. No timers, backend systems or persistent animation loops for audio are introduced.

## Assumptions and limits

- Existing repository assets and reference screenshots represent the desired Matharia family aesthetic; no external project was consulted.
- The current English banks remain the curriculum source; this task does not re-audit national curriculum or test-framework coverage.
- Browser tests exercise layout and interactions; real-device testing and educator review remain useful release checks.
- Changes are local. Nothing is deployed or published by this pass.

## Files changed in this pass

- `src/components/game-ui/AdventureStageMachine.tsx` — reactive illustrated SVG props.
- `src/components/game-ui/WordClassDragBoard.tsx` — drag-only word sorting, highlighted targets, one-word chambers, swaps and keyboard drag support.
- `src/components/game-ui/GameExperienceContext.ts` — per-game environment and prop mapping.
- `src/components/game-ui/GameScreenLayout.tsx` — shared progress rail and selected-answer scene signal.
- `src/components/game-ui/GameEncounterScene.tsx` — prop rendering, reactions, reward effects and quest-aware health/charge.
- `src/games/english/AdventurePuzzleGame.tsx` — sorting, clause selection, phrase ordering and letter repair engine.
- `src/games/english/ClauseKeepGame.tsx` — clause-bridge mode with retained Skills access.
- `src/games/english/WordWardenGame.tsx` — rune-sorting mode with retained Skills access.
- `src/games/english/VoiceSwitchVaultGame.tsx` — voice reconstruction with retained Skills access.
- `src/games/english/FormalFixerGame.tsx` — live letter repair with retained Skills access.
- `src/games/english/EnglishGameShell.tsx` — shared progress, scene selection and accurate gesture hints.
- `src/games/english/EnglishAssessmentGame.tsx` — shared progress using correctly answered question count.
- `src/games/english/SpellingDictationGame.tsx` — entered-letter runes and speech-state visualisation.
- `src/systems/content/english/adventurePuzzles.ts` — 24 structured interaction rounds.
- `src/adventure-gameplay.css` — production treatment, prop animation, responsive puzzle layout and reduced motion.
- `src/legends-gameplay.css` — removes unsafe alternate-pose swaps that revealed opaque checkerboard artwork during selection/feedback.
- `src/main.tsx` — registers the new stylesheet.
- `qa/verify-adventure-games.ts` — content, viewport, interaction and completion checks for new modes.
- `qa/verify-word-class-drag.ts` — drag-only interaction, reordering, return-to-bank, keyboard and responsive regression checks.
- `qa/verify-english-iphone.mjs` — existing shared-cast checks use Cohesion Connector now that Clause Crusher has a distinct mechanic.
- `docs/GAMEPLAY_PRODUCTION_PASS.md` — this change record.

## Verification commands

```powershell
npm run lint
npm run build
npx tsx qa/verify-adventure-games.ts
$env:ENGLISH_QA_URL='http://127.0.0.1:4175'; node qa/verify-english-iphone.mjs
$env:ENGLISH_QA_BROWSER='webkit'; npx tsx qa/verify-adventure-games.ts
```

Screenshots and the local gallery are generated under ignored `qa-artifacts/`; no generated screenshots are application source assets.

### Verified results

- TypeScript checking and the Vite production build pass.
- Existing content checks pass for 159 English questions and the expanded GPS, reading and spelling banks.
- The 23-game regression passes at 320×568, 390×844, 768×1024, 1440×900, 844×390 and 667×375 in Chromium, including reading-book navigation, shared drag/cast interactions and Punctuation Phantom feedback.
- The four new interaction modes pass initial/answered layout checks at all six sizes in Chromium and WebKit. Their 24 shuffled rounds reach the shared completion results in both engines; incorrect answers, three-life failure, reset, Skills access and reduced motion are checked.
- Dictation checks pass for en-GB speech requests, cancellation, no autoplay/loop, adult-reader fallback and compact keyboard layouts.
- Selection/feedback screenshots exposed opaque alternate-pose artwork; the gameplay pose swap is removed, and the final showcase uses the transparent base character art.
- Final screenshots are available in the local all-game gallery and `showcase.html` alongside it. These are real browser captures, not concept mock-ups.

## Word Class Wars drag-only follow-up

Scope: Word Class Wars only. The shared engine delegates sorting to its own drag board; the other play modes retain their existing interactions. Words move out of the bank into chambers rather than appearing as copied labels. Dropping onto an occupied chamber swaps the words, or returns the displaced word to the bank when the source was unplaced. Invalid/cancelled drops preserve the previous placement. Submit still checks the completed arrangement.

Touch and mouse use pointer dragging. Keyboard access uses Space to lift, arrows to choose a chamber, Home to target the bank, Enter to drop, and Escape to cancel. Chamber panels are not buttons and have no tap-to-place handlers.

Changed files for this follow-up: `WordClassDragBoard.tsx`, `AdventurePuzzleGame.tsx`, `adventure-gameplay.css`, `adventurePuzzles.ts`, `verify-adventure-games.ts`, `verify-word-class-drag.ts`, and this document (full paths appear in the file list above). Assumption: the requested change applies to the pictured Word Class Wars activity. No external or legacy assumptions are used.
