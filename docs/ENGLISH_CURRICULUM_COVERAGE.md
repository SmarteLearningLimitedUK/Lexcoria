# English revision coverage

## Scope and sources

This app revises the externally tested KS2 English reading and grammar, punctuation and spelling papers in England. It does not replace teacher-assessed extended writing, handwriting, spoken language teaching or reading instruction. Difficulty labels are game progression labels, not psychometrically calibrated SATs levels.

Reference sources checked on 15 October 2026:

- [STA reading test framework](https://www.gov.uk/government/publications/key-stage-2-english-reading-test-framework).
- [STA grammar, punctuation and spelling framework](https://www.gov.uk/government/publications/key-stage-2-english-grammar-punctuation-and-spelling-test-framework).
- [National curriculum spelling appendix](https://assets.publishing.service.gov.uk/media/5a7ccc06ed915d63cc65ce61/English_Appendix_1_-_Spelling.pdf).
- [National curriculum grammar appendix](https://assets.publishing.service.gov.uk/media/5a7d913aed915d3fb959486f/English_Appendix_2_-_Vocabulary_grammar_and_punctuation.pdf).
- [2026 GPS test materials](https://www.gov.uk/government/publications/key-stage-2-tests-2026-english-grammar-punctuation-and-spelling-test-materials).

Official sources inform the domain mapping and paper structure. All new passages and questions are original practice content. No content, architecture or assets from an external legacy repository were assumed or imported.

## Reading

| Domain | Live revision entry point |
| --- | --- |
| 2a Vocabulary in context | Word Meaning Woods |
| 2b Retrieval, facts and sequence | Text Detective, Evidence Hunter, Story Sequencer |
| 2c Summarising | Summit Summariser |
| 2d Inference supported by evidence | Inference Island, Evidence Hunter |
| 2e Prediction from stated and implied details | Inference Island → Trails |
| 2f Structure and presentation | Author’s Intent Arena → Trails |
| 2g Language choices and their effects | Author’s Intent Arena |
| 2h Comparisons within text | Compare & Contrast Canyon |

`readingPaper.ts` supplies a three-text, 1,718-word practice paper: fiction, non-fiction, and a letter containing a poem. Its 40 questions total 50 marks, including one-, two- and three-mark responses. `readingRevision.ts` adds 26 topic-practice questions without changing the paper total. The book stays reopenable while answering, with page-turning and persistent evidence annotations. Text Detective excludes inference, prediction, summary and author-choice questions from its direct-retrieval bank.

Written responses have accepted answers or distinct marking points. Each point can earn credit once. Simple negated statements do not earn positive credit. Alternate wording, complicated negation and reasoning cannot be assessed reliably by pattern matching: Review displays the model and criteria for an adult to check. No automatic semantic-grading claim is made.

Uncertain reading responses show amber and label the detected credit as auto marks, rather than asserting that all other wording is wrong. The review panel includes the learner’s answer alongside the model. Adult review does not automatically change the stored practice score.

Standard mini-games keep the shared three-life challenge. Full paper modes do not consume lives. Uncertain written reading matches do not remove a life before an adult can review other wording. Opening the book temporarily gives the question card’s space to the reading panel; closing it restores the question and current answer.

## GPS Paper 1

`gpsBank.ts` contains 136 questions and a registry of all 51 detailed framework references:

- G1: nouns, verbs, adjectives, conjunctions, pronouns (including possessive and relative), adverbs/adverbials, prepositions, determiners, subject and object.
- G2: statements, questions and question tags, commands and grammatical exclamations.
- G3: main/relative/subordinate clauses, expanded noun phrases, coordination and subordination.
- G4: simple, perfect, modal and progressive forms, tense consistency, recognising subjunctives, active/passive voice.
- G5: capitals, sentence-ending marks, list/meaning/fronted-adverbial commas, direct speech, possession/contractions, parenthesis, colons, semicolons, single dashes, hyphens and bullet punctuation.
- G6: synonyms/antonyms, prefixes, suffixes/plurals and word families.
- G7: Standard English, formal vocabulary, formal structures and formal uses of the subjunctive.

Topic trails are accessible through Grammar Gauntlet → Skills, Tense Trials → Verb quiz, Punctuation Mastery → Topics, and the shared Topics controls in Sentence Surgery, Cohesion Connector, Clause Crusher, Word Class Wars, Voice Switch Vault and Formal Fixer. Spellbound Forge → Word Lab provides G6 vocabulary/word formation. Every domain has at least two authored examples and a reachable game path, checked automatically.

Each generated Paper 1 has 50 distinct one-mark items: 30 grammar/Standard English, 15 punctuation and five vocabulary items. Written transformations/insertions are included as well as MCQs. Paper selection and answer positions randomise independently while preserving correct answers. This is representative sampling, not a reproduction of a particular official paper’s exact distribution or difficulty.

## GPS Paper 2 and spelling practice

`spellingBank.ts` defines all 25 spelling-framework groups S37–S61, with four contextual entries each. Spellbound Forge → Rules exposes every rule plus both complete statutory word lists (listed variants are separate entries). Mixed practice samples rules; selecting a rule gives its full four-word set. Word-list quests sample ten words per run, rather than requiring a child to type an entire hundred-word list in one sitting.

Paper 2 samples 20 distinct contextual words for 20 marks. The learner requests an en-GB browser voice, types the spelling with browser autocorrection/spellcheck disabled, then checks the correction and teaching tip. Audio never starts or repeats automatically, and is cancelled on mode changes, navigation and unmount. Pronunciation and voice availability depend on the device. Adult reader mode provides a manual script fallback; it deliberately reveals the answer to the supervising adult and must be closed before the learner answers. Recorded human dictation is not included.

## Progress and limits

Topic attempt/correct counts are stored locally under `lexcoria-english-revision-v1`. They are revision indicators, not validated mastery or official attainment scores. Existing game completion/XP events still use the app’s shared progression contract. No new backend, subscriptions, analytics or deployment changes are introduced by this curriculum update.

The fixed paper questions reuse the same three texts between sessions; randomisation does not create new material. Paid-release readiness still requires editorial review, accessibility/device testing, more independent papers, professionally checked audio if supplied, and evaluation with learners.

## Checks

- `npm run lint` and `npm run build`.
- `npx tsx qa/verify-english-content.ts` checks existing structured content and corrected paper totals.
- `npx tsx qa/verify-english-curriculum.ts` checks all domains, playable mappings, statutory lists, shuffled answers, 100 generated papers and partial-credit regression cases.
- `npx tsx qa/verify-revision-flow.ts` exercises full reading, GPS and spelling papers on small portrait and landscape screens, including mistakes, written answers, evidence credit, annotations, review and local topic progress.
- Existing viewport, workbench and paper-puzzle suites cover all 23 routes and the retained interactive mechanics.
- `npx tsx qa/verify-spelling-audio.ts` checks user-requested speech, cancellation, unsupported-audio fallback and the keyboard-sized viewport. Speech is mocked for deterministic automated checks; actual device voice quality still needs listening tests.

## Files changed for this curriculum update

- Shared gameplay and layout: `src/App.tsx`, `src/legends-gameplay.css`, `src/components/game-ui/AnswerReviewDialog.tsx`, `src/games/english/EnglishGameShell.tsx`, `src/games/english/EnglishAssessmentGame.tsx`, `src/games/english/CurriculumQuestGame.tsx`, `src/games/english/ReadingCurriculumGame.tsx`, `src/games/english/SpellingDictationGame.tsx`.
- GPS entry points: `src/games/english/GrammarGauntletGame.tsx`, `src/games/english/TenseTowerGame.tsx`, `src/games/english/PunctuationMasteryGame.tsx`, `src/games/english/SentenceSmithGame.tsx`, `src/games/english/CohesionConnectorGame.tsx`, `src/games/english/ClauseKeepGame.tsx`, `src/games/english/WordWardenGame.tsx`, `src/games/english/VoiceSwitchVaultGame.tsx`, `src/games/english/FormalFixerGame.tsx`, `src/games/english/SpellingForgeGame.tsx`.
- Reading and paper entry points: `src/games/english/InferenceIsleGame.tsx`, `src/games/english/WordSenseGame.tsx`, `src/games/english/SummarySelectGame.tsx`, `src/games/english/AuthorIntentGame.tsx`, `src/games/english/CompareContrastCanyonGame.tsx`, `src/games/english/ReadingRescueGame.tsx`, `src/games/english/WordsmithTrialsGame.tsx`.
- Content and progress: `src/systems/content/english/assessment.ts`, `src/systems/content/english/assessmentQuestions.ts`, `src/systems/content/english/gpsBank.ts`, `src/systems/content/english/spellingBank.ts`, `src/systems/content/english/readingRevision.ts`, `src/systems/content/english/revisionProgress.ts`, `src/systems/content/english/readingPaper.ts`, `src/systems/content/english/satsSpec.ts`, `src/systems/content/english/sentenceSmith.ts`, `src/systems/content/english/nounPhrase.ts`.
- QA: `qa/verify-english-content.ts`, `qa/verify-english-curriculum.ts`, `qa/verify-english-iphone.mjs`, `qa/verify-legends-gameplay.ts`, `qa/verify-revision-flow.ts`, `qa/verify-spelling-audio.ts`.
- Documentation: `docs/BUILD_SPEC.md`, `docs/ENGLISH_RELEASE_NOTES.md`, `docs/ENGLISH_CURRICULUM_COVERAGE.md`.

Pre-existing uncommitted work elsewhere in the repository is preserved. No deployment, branch, commit or subscription changes are part of this update.

## Validation record — 15 October 2026

TypeScript, production build, structured content, curriculum coverage and shuffled-paper checks pass. Chromium viewport checks cover all 23 routes at 320×568, 390×844, 768×1024, 1440×900, 844×390 and 667×375. WebKit checks cover all routes at 390×844 and 667×375 plus the shared map, book, drag/cast and feedback flows. Some remote font requests were unavailable during QA, so those runs also exercise the existing fallback fonts; production font loading is unchanged.

Full reading, GPS and spelling papers pass at 320×568 and 667×375, including partial credit, written review, raw results, four mistakes without ending a paper, and ordinary challenges ending at zero lives. Retained workbench and matching/table interaction suites pass. Mocked dictation checks cover request-only playback, cancellation, fallback and a keyboard-sized viewport. Review text is keyboard reachable, focus remains in the dialog and Escape returns to the game.

Real iPhone testing, actual installed voice quality and educator/editorial review are still release checks. This record does not certify official assessment equivalence or paid-launch readiness.
