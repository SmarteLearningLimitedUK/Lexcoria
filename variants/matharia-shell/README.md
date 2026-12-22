# Matharia iOS presentation, locally owned by Lexcoria

The owner requested a direct copy of the documented Matharia iOS presentation. This directory contains that copy and its English integration adapters. It has no runtime dependency on the Matharia checkout and must keep Lexcoria's independent app identity, content, account state and save namespaces.

Original source locations and SHA-256 hashes are under `reference/`. Source files with English adaptations retain the original hash as provenance, not as a claim that the local file is byte-identical. The entry point is `src/presentation.ts`.

The copied components own HUD/dock geometry, original frame and control art, fonts and presentation bounds. `lexcoria-adapter.css` connects English controllers and overlays without a parallel website shell. Game-specific layouts and campaign consequences live in `src/design/campaign-performance.css` and `src/games/english/englishCampaign.ts` in the app root.

Do not reintroduce website HUD rules over this artwork. Avoid whole-screen gameplay scrolling or scaling interactive targets below 44 points. Scene art is independent from live word controls and must never reveal a correct response before submission. Actor performance and material contacts follow the game controller; they never grade or award rewards.

See `../../docs/LEXCORIA_NATIVE_CAMPAIGN.md` for scope, changed files, test commands and native-device limitations.
