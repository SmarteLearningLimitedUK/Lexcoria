# Grounded scene composition

## Scope and assumptions

Keep the approved artwork, four islands, curriculum, untimed rules, lives, answer controls, book access and shared HUD. This pass changes scene presentation, not the question banks or progression rules. No production deployment or save migration. No external legacy assumptions were used: all artwork and mechanics come from the current repository.

## Scene purpose

| Existing scene | Purpose and staging |
| --- | --- |
| Clause Crusher | Restore the canyon crossing. The traveller follows the deck as real spans are built; the saboteur stands at the far end. One proportional bridge coordinate system controls both artwork and foot positions. |
| Word Class Wars | Load the quill towers and defend the garden. The defender and advancing wave share a stone terrace. Entrance, firing and breach motion remain gameplay-driven; standing enemies no longer bob vertically. |
| Grammar Gauntlet | Restore the royal storybook. The guide stands beside the manuscript, with the magical Ink Imp opposing the restoration. On small displays, learning controls take priority over decorative actors. |
| Punctuation Panic | Recover the phantom's stolen punctuation. The guide is bottom-aligned; the phantom remains an intentionally magical apparition. Sentence editing and health feedback are unchanged. |
| Formal Fixer | Rewrite and deliver royal letters. Courier and outbox share the dispatch shelf; delivery remains tied to correct answers. |
| Reading games | The guide accompanies the passage book and clue rewards. The book remains an interactive reading object, not an enemy. |
| Remaining workshops | The selected guide and relevant press, vault or forge share a work surface. Correct responses drive the existing restoration/unlock effects. |
| Other encounters and papers | The existing encounter and quest progress remain tied to correct responses. Actor staging is limited to the measured space not occupied by questions or controls; paper layouts continue suppressing decorative encounters where required. |

## Composition rules

- Crop transparent margins at render time, using cached alpha measurements, without modifying source assets. Selected heroes, opponents and workshop props use bottom-aligned SVG framing.
- Never stretch the bridge to fill an arbitrary rectangle. Preserve its 1600:530 ratio and derive traveller foot position from that same frame.
- Ground planes and standing actors use a shared foot baseline. Head motion, attacks, build effects and wave entrances remain; idle whole-body hovering does not.
- Remove arbitrary maximum scene heights where spare room is available. Compact portrait and landscape rules preserve the existing 48px controls and HUD boundaries.
- Respect reduced-motion preferences. No timers, new bosses, backend, analytics or unrelated game systems are added.

## Changed files

- `src/app/AppRouter.tsx`: pass the current selected avatar through the existing game experience context.
- `src/components/game-ui/GameExperienceContext.ts`: optional avatar identity for shared scene rendering.
- `src/components/game-ui/LegendActionHero.tsx`: reuse cached alpha framing and shared avatar identity.
- `src/components/game-ui/GroundedArtwork.tsx`: bottom-aligned, alpha-framed opponent/prop renderer.
- `src/components/game-ui/AdventureStageMachine.tsx`: ground existing workshop artwork.
- `src/components/game-ui/GameEncounterScene.tsx`: use grounded heroes, opponents and forge art.
- `src/components/game-ui/ClauseBridgeScene.tsx`: parent actors to the bridge deck frame.
- `src/components/game-ui/RuneDefenceArena.tsx`: alpha-frame the enemy wave.
- `src/components/game-ui/RoyalMailScene.tsx`: use the selected, alpha-framed courier.
- `src/games/english/GrammarGauntletGame.tsx`: use the shared selected hero.
- `src/games/english/PunctuationPatrolGame.tsx`: use the shared selected hero.
- `src/design/scene-composition.css`: scene baselines, proportional composition and compact viewport rules.
- `src/main.tsx`: load the scoped scene composition stylesheet.
- `qa/verify-scene-composition.ts`: 23-route geometry review, six viewport sizes and actual screenshot gallery.
- `qa/verify-word-class-drag.ts`: wait for fonts, scene entrance and React drag feedback before asserting WebKit pointer state.
- `docs/SCENE_COMPOSITION.md`: scope, staging decisions and verification record.

## Verification

Run the composition script against a loopback-only QA preview using `ENGLISH_QA_URL`. `ENGLISH_QA_BROWSER=webkit` selects Safari's engine; `ENGLISH_QA_SIZES` optionally filters viewport widths. The script checks all 23 routes, prepared artwork, bottom alignment, bridge proportions, hero containment and document overflow. Screenshots and a browsable gallery are written to `qa-artifacts/scene-composition/`.

These geometry checks supplement, rather than replace, visual inspection and the existing action, story and shared-HUD interaction tests. Browser emulation is not a physical-device test.

### Results for this pass

- TypeScript checking and the normal production build pass; production access gates remain unchanged.
- Composition: all 23 routes pass at 320×568, 390×844, 768×1024, 1180×820, 667×375 and 844×390 in Chromium. All 23 also pass at 390×844 and 667×375 in WebKit.
- Construction/defence layout checks pass at all six action-test sizes; Chromium completes all nine bridge checkpoints at 390px and 667px, including a wrong-answer retry and drag construction.
- Story interactions pass in Chromium and WebKit across their six viewport sizes: grammar dragging, page restoration, life loss, punctuation damage and letter delivery.
- WebKit defence tests pass all six viewport sizes, keyboard drag, wrong-loadout breach and all nine waves at 390px and 667px. The harness now waits for font/layout readiness and React's drop feedback rather than assuming immediate WebKit state updates.
- The shared-HUD review covers all 23 routes at 320px, 390px and 667px, plus notch/home-indicator simulations, passage access and global controls.
- The screenshot gallery contains 46 actual game captures: every route at phone and desktop sizes. All 46 files decode successfully. Representative bridge, defence, grammar, reading and courier captures were visually inspected.

## Voice Switch Vault readability follow-up

The subsequent Matharia parity request supersedes the font sizes below with the measured 17/19/22px role scale; see `docs/MATHARIA_TYPOGRAPHY.md`. The earlier results are retained as the history of the first readability pass.

The reported small text is addressed with scoped typography in `src/design/scene-composition.css`: the source sentence is 20–26px, answer tiles and sentence slots are 18–24px, and supporting labels are 14px. Compact phone/landscape layouts retain 16px primary text, tighter spacing and 48px resting touch targets rather than reverting to the former 11–13px text. Small screens suppress redundant guidance, slot numbers and the detailed inline feedback explanation; corrected sentence slots and visual/points feedback remain. Regular layouts retain the full explanation.

Changed files for this follow-up: `src/design/scene-composition.css`, `qa/verify-voice-readability.ts`, and `docs/SCENE_COMPOSITION.md`. Assumptions: scope this fix to the reported Voice Switch Vault screen, retain gameplay, artwork and randomisation. No external legacy assumptions were used.

`qa/verify-voice-readability.ts` exercises all six voice sentences before selection, after selection and during feedback at six viewport sizes. It checks font sizes, clipping, playfield containment and resting touch target size, and captures screenshots in `qa-artifacts/voice-readability/`. Selection animations settle before touch-target geometry is measured.

Results: all six viewport sizes pass in Chromium and WebKit, including all six sentences and selection/feedback states. WebKit also passes simulated notch/home-indicator layouts at 390×844 and 667×375 (`ENGLISH_QA_SAFE=true`). TypeScript checking, the normal production build and scoped whitespace checks pass. Phone and desktop screenshots were visually inspected; this is browser verification, not a physical-device test.
