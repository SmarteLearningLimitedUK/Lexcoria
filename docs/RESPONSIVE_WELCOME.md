# Responsive Lexcoria starting screen

## Scope and assumptions
- Starting screen means the game splash at `/` (or `#/` in the website-embedded build), not the public `/english` marketing page.
- The live website was inspected read-only. Matharia's game launch requires a parent login, which was not bypassed.
- The current Matharia reference is explicitly documented in this repository at `docs/MATHARIA_SHELL_PARITY.md`: `D:\BrainZilla\GitHub\SATsLegends`. Its current `src/app/AppRouter.tsx`, `src/App.tsx`, `src/design/desktop-welcome.css` and `src/website/SplashLogo.tsx` were consulted read-only for the welcome format.
- Preserve Lexcoria artwork, wording, access checks, saved-player data and the existing Start → character-selection flow. No external legacy assumptions were used.

## Implementation
The splash now joins the full-viewport stage rather than retaining a scaled 390×844 portrait canvas on larger screens. Desktop and tablet use a wide English scene with left-aligned branding, welcome heading, copy and a gold launch button. Short landscape has a compact version of that composition. Phone portrait keeps the illustrated splash and a readable bottom launch panel. Returning players receive a saved-name greeting and Continue adventure label.

The existing SATs Legends badge is displayed from the existing splash asset using the reference's clipped-SVG approach; no new artwork or external media dependencies were introduced. Other screens' stage-selection logic is unchanged.

## Changed files
- `src/App.tsx`
- `src/app/AppRouter.tsx`
- `src/screens/WelcomeScreen.tsx`
- `src/screens/welcome-screen.css`
- `qa/verify-welcome-screen.ts`
- `docs/RESPONSIVE_WELCOME.md`

## Verification and release
`npm run lint` and `npm run build` check the normal release. `npx tsx qa/verify-welcome-screen.ts` accepts `ENGLISH_QA_URL`, `ENGLISH_QA_HASH=true` and an optional `ENGLISH_QA_BROWSER=chromium|webkit` for a QA preview. It checks full viewport bounds, welcome-block separation, 48px launch targets, image loading, Start navigation, saved-name greetings and keyboard launch across eight phone/tablet/desktop viewports.

Screenshots and logs live under `qa-artifacts/start-screen/`. Browser emulation is not a physical-device certification.

Results: TypeScript lint and the normal production build pass. Chromium passes all eight viewports in both the standalone preview and a `VITE_SITE_EMBED=true` QA build served under `/english/play/#/`; the latter also passes saved-name greeting and keyboard-launch checks. See `embed-verification.log` for the completed run. The default combined-browser run completes Chromium but cannot launch WebKit: the required executable is unavailable, and the official browser installer is blocked by Windows file-access denial. Safari/WebKit is therefore not claimed as verified.

This change is local source/build output only. The website's deployed English bundle must be rebuilt and republished through its existing release process; neither the SATs Legends repository nor the live site was changed by this task.
