# Answer randomisation

## Scope and assumptions

Preserve wording, scoring, question difficulty, existing game mechanics, the selected artwork and the shared HUD. Prevent solved starting arrangements in ordering/sorting/matching activities; do not artificially ban correct answers from the first multiple-choice position. No external legacy assumptions were used. No deployment, persistence migration or unrelated systems were added.

## Fixes

- Clause construction now renders a shuffled bank of stone IDs instead of the original sentence order. Correct selections and the reconstructed preview still use original token identities.
- Voice ordering and noun-phrase building never display the complete correct sequence at the start.
- Word-class sorting never begins with all word tiles aligned with the correct chambers. Category identities and grading remain unchanged.
- Matching columns shuffle independently, rejecting a fully matched starting arrangement. Individual rows can still coincide by chance; the whole board cannot start solved.
- Story event cards never start in the complete chronological answer order.
- Clause-identification sentences and reading passages retain meaningful text order; these are source text, not ordering puzzles.
- Multiple-choice answers retain Fisher–Yates randomisation. The correct index is remapped by original option identity, rather than text lookup. Invalid indices throw instead of silently treating option zero as correct.
- The existing select-two shell now shuffles question and answer order while remapping both correct indices.
- Shuffles run when preparing the session, not while the player selects an answer. Source arrays are never mutated. The anti-solved helper has a bounded fallback, so a fixed random source cannot cause an infinite loop.

## Changed files

- `src/utils/questionShuffle.ts`
- `src/systems/content/english/adventureRun.ts`
- `src/systems/content/english/clauseConstruction.ts`
- `src/games/english/AdventurePuzzleGame.tsx`
- `src/games/english/ClauseConstructionGame.tsx`
- `src/games/english/EnglishPaperPuzzleGame.tsx`
- `src/games/english/StorySequencerGame.tsx`
- `src/games/english/NounPhraseBuilderGame.tsx`
- `src/games/english/EnglishSelectTwoShell.tsx`
- `qa/verify-answer-randomisation.ts`
- `qa/verify-randomisation-browser.ts`
- `qa/verify-action-adventures.ts`: select construction stones by stable token identity, not their former fixed screen position.
- `docs/ANSWER_RANDOMISATION.md`

## Verification

- `npx tsx qa/verify-answer-randomisation.ts`: 1,000 seeded sessions check unsolved arrangements, answer identities, multiple layout variants, input immutability, every GPS MCQ mapping, invalid-index errors and bounded fallback. Across 4,000 four-option samples, correct positions occur 965 / 1,002 / 1,039 / 994 times.
- `npx tsx qa/verify-english-curriculum.ts`: curriculum/content checks and 100 random papers pass.
- `npm run lint` and the normal production build pass.
- `qa/verify-randomisation-browser.ts` checks 12 live sessions each of bridge construction, word sorting, voice ordering and tense matching. It submits the reconstructed voice sentence to verify grading and loads all 23 routes to check for runtime errors. Use `ENGLISH_QA_URL` for an isolated local preview and `ENGLISH_QA_BROWSER=webkit` for Safari's engine.
- The live randomisation checks pass in both Chromium and WebKit.
- Construction regression checks pass across six viewport sizes, including drag completion of all nine shuffled checkpoints at 390px and 667px, wrong-answer life loss and retry.

The existing screenshot gallery is a static record of the previous visual review. Reload a live game to start a new randomised session.
