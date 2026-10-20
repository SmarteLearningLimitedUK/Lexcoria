# Matharia-inspired gameplay shell

## Scope and assumptions
- The user's three attached screenshots are the visual reference. No external repository or legacy assumptions were used.
- Apply a consistent gameplay shell to the existing 23 routes; do not change map navigation, subscriptions, question data or game rules.
- Preserve the existing English scenes, shared characters, typography, animations, untimed adventures, touch targets, safe areas and answer-state colours.
- Match the purple HUD/question/dock framing, teal activity surfaces and restrained gold edging, not the thumbnails' reduced text size.

## Changed files
- `src/design/matharia-inspired.css`: scoped visual layer; no layout sizing or new animations.
- `src/main.tsx`: imports the layer after the existing responsive and typography styles.
- `qa/verify-matharia-aesthetic.ts`: all-route palette, control-content, target and image checks, screenshots and distinct answer-state checks.
- `docs/MATHARIA_AESTHETIC_REFRESH.md`: scope, assumptions and verification record.

## Verification
Run `npm run lint`, `npm run build` and `npx tsx qa/verify-matharia-aesthetic.ts`. The visual script accepts `ENGLISH_QA_URL` for an isolated QA preview. Screenshots are written to `qa-artifacts/matharia-aesthetic/index.html`.

Use `qa/verify-variety-missions.ts` for real play, feedback, safe-area and keyboard-viewport regressions. Browser emulation does not replace physical iPhone testing.

Verification results:
- TypeScript lint and the normal production build pass.
- All 23 opening game screens pass the visual/control audit at 320×568, 667×375 and 1180×820: 69 screenshots, no clipped controls, broken images, undersized targets or runtime errors.
- Default answers remain blue/teal; selected answers remain yellow; correct answers green; incorrect answers red. The generated report records the actual computed gradients.
- The additional WebKit play regression covers the four adventure activities, safe-area changes, completion, feedback and keyboard access; its log is `qa-artifacts/aesthetic-webkit-play.log`.
