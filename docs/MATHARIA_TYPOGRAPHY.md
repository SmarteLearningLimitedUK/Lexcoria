# Matharia typography parity — Voice Switch Vault

## Reference and scope

The user explicitly requested Matharia as the reference. Its current project at `D:\BrainZilla\GitHub\SATsLegends` was inspected read-only, including `src/design/legend-theme.css`, the shared gameplay components and actual running `/game/3/1` and `/game/3/3` screens. No external legacy assumptions were used.

Apply the measured typography to the pictured Voice Switch Vault screen and its HUD. Other mini-games retain their existing per-game layouts and type overrides; this is not a claim that every individual game-specific label in the suite has been migrated. A trial of global enlargement was reverted because it overflowed other English activities. No Matharia source was edited or copied wholesale.

## Type roles

| Role | Reference | Lexcoria mapping |
| --- | --- | --- |
| Font | Fredoka Variable, weight 600 | Same existing bundled family and weight |
| Essential label | 17 rendered px | HUD labels, dock labels, workbench caption and supporting text |
| Body | 19 rendered px | Original sentence and reconstructed sentence slots |
| Question / answer | 22 rendered px | Conversion instruction and selectable phrase tiles |
| Text shadow | None | None on gameplay controls and question copy |

Use Matharia's scale compensation when the stage is transformed. Comparing CSS `font-size` alone is insufficient on a scaled phone stage; the QA script compares rendered pixel sizes. The earlier arbitrary 20–26px source sentence and 18–24px tile clamps are superseded by these roles.

On the smallest portrait layout the original sentence moves into the question card, duplicate captions/progress text are hidden, and the phrase bank reflows into two columns. Compact spacing is reduced, not the reference font sizes. The source sentence remains visible and grading, randomisation, scenes, colours, sounds and interactions are unchanged.

## Changed files

- `src/design/matharia-typography.css`: reference-matched roles scoped to Voice Switch Vault and its HUD; compact layout adaptation.
- `src/design/scene-composition.css`: remove superseded Voice Vault font-size overrides while retaining scene composition and compact spacing rules.
- `src/main.tsx`: load the scoped typography stylesheet last.
- `src/games/english/AdventurePuzzleGame.tsx`: a concise Active/Passive voice label on short landscape screens; the full instruction remains available to assistive technology.
- `qa/verify-matharia-typography.ts`: compare real reference/target font family, weight and rendered size; capture reference and target screens.
- `docs/MATHARIA_TYPOGRAPHY.md`: scope, reference, assumptions and verification record.
- `docs/SCENE_COMPOSITION.md`: point to the superseding reference scale.

Assumptions: the screenshot identifies Voice Switch Vault as the target; preserve the existing palette, content, gameplay and artwork. The existing Fredoka font package is already the same family as Matharia, so no new font assets or dependencies are necessary.

## Verification

`qa/verify-matharia-typography.ts` compares the running reference and Lexcoria at 320×568, 390×844, 1180×820 and 667×375. Family and weight must match exactly; rendered sizes must differ by less than 0.2px to allow measurement rounding. Measurements and phone/desktop screenshots are written to `qa-artifacts/typography-comparison/`, with an HTML comparison gallery.

`qa/verify-voice-readability.ts` checks all six sentences before selection, after selection and during feedback at six phone, tablet, landscape and desktop sizes. These browser checks do not replace physical-device testing.

Final results: lint and production build passed. Direct font comparisons passed at all four reference sizes. All six Voice Vault sentences passed interaction, feedback and containment checks in Chromium at all six viewports, and in WebKit at 390×844 and 667×375 with simulated safe areas. The existing Latin variable-font binaries in the two projects have identical SHA-256 hashes. Short landscape phrase tiles use proportional widths based on phrase length to preserve the reference text sizes without clipping.
