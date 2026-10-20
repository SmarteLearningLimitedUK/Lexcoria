# Lexcoria sound effects

## Scope and assumptions

Use the existing shared Sound/Music controls and gameplay event system. The user explicitly supplied `C:\Users\samva\OneDrive\Desktop\SFX`; only selected non-verbal effects from that folder were copied, without modifying the originals. No horror/violent dialogue, imported legacy-game audio, new music, backend or deployment is included. No external legacy assumptions were used.

The supplied audio is assumed to be cleared by its owner for the intended use. This implementation does not independently verify its distribution licence.

## Sound mapping

| Action | Repository asset | Supplied source |
| --- | --- | --- |
| UI tap / pick up word | `sounds/tap.wav` | Gemstone Pouch Handling 1.wav |
| Correct answer | `sounds/correct.mp3` | correct/correct.mp3 |
| Incorrect answer | `sounds/incorrect.wav` | Awkward Cartoon Game Beep 4.wav |
| Successful word/stone drop | `sounds/place.wav` | Quest_Game_Action_Wood_Box_Pick_Up_3.wav |
| Primary game action | `sounds/cast.wav` | Game Energy.wav |
| Level completion | `sounds/complete.mp3` | Game Win.mp3 |
| Book open / page controls | `sounds/page.wav` | Puzzle_Game_UI_Liquid_02.wav |
| Level failure | existing `sounds/levelfail.mp3` | Already in this repository |

The seven supplied clips total approximately 1.46 MB. Vite bundles the assets with deployment-relative URLs. The source folder is not required at runtime.

## Playback rules

- The first unmuted interaction resumes Web Audio and warms the eight decoded clips; nothing plays on page load.
- One SFX voice at a time. New meaningful feedback replaces the previous effect; rapid duplicate requests are suppressed. Music remains on its existing separate channel/control.
- Short, low-volume playback windows have a short fade-out, and sample sources never loop. Existing synthesised cues remain as a fallback if a file cannot load/decode.
- Muting, hiding the document, leaving the gameplay screen or unmounting cancels active and pending SFX. Unmuting does not replay old sounds.
- Pointer and keyboard drops share placement feedback. Drag-generated clicks are excluded from the global click handler so they cannot immediately overwrite the placement sound.
- Correct/incorrect/completion cues use existing session events and callbacks; there is no second grading observer.
- Spelling Listen/Stop controls stop effects instead of triggering a click sample over the spoken word.

## Changed files

- `src/audio/gameAudio.ts`: bundled samples, cached decoding, single-voice playback, volume/duration limits, cancellation and fallback.
- `src/App.tsx`: audio lifecycle, book/UI classification and level-fail cue.
- `src/layout/ScreenPrimitives.tsx`: game primary-action cue; non-game actions retain the normal tap.
- `src/components/game-ui/useDragCast.tsx`: actual successful drops and local click ownership.
- `src/components/game-ui/WordClassDragBoard.tsx`: pointer/keyboard pickup and drop cues.
- `src/games/english/AdventurePuzzleGame.tsx`: phrase placement cues without duplicate global clicks.
- Seven copied files in `sounds/`, listed in the mapping above; the existing failure clip is unchanged.
- `qa/verify-game-sounds.ts`: real browser decoding/playback instrumentation and gameplay integration checks.
- `docs/SOUND_EFFECTS.md`: source mapping, assumptions and verification instructions.

## Verification

Run `qa/verify-game-sounds.ts` with `ENGLISH_QA_URL` pointing at a local QA build; set `ENGLISH_QA_BROWSER=webkit` for Safari's engine. The harness uses actual AudioBuffers and sound files (not fake playback), verifies startup silence, cached decoding, gameplay cues, mute/visibility cancellation, finite playback and no stacked samples. Automated waveform checks establish a non-silent signal in the tested playback windows; they are not a subjective listening evaluation or a physical-iPhone test.

Results for this pass:

- TypeScript checking and the normal production build pass; sample files are present in the built assets.
- Chromium passes real decoding of all eight files and the complete sound integration test, including correct/incorrect outcomes, win/fail, actual drag placement, book controls and mute/visibility cleanup.
- The installed Playwright WebKit build exposes neither `AudioContext` nor `webkitAudioContext`. Its unsupported-audio path passes gameplay and mute-control checks without errors. Real Safari/iPhone playback is therefore not verified by this environment and needs a device listening check.
- The separate spelling-audio regression reaches and passes its initial speech startup/cancel checks, then fails its keyboard-reduced-viewport layout assertion in both engines. No spelling layout or CSS was changed in this audio pass; that layout issue remains outside this task's scope. The full spelling regression is not reported as passing.
