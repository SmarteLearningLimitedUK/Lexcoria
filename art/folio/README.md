# Lexcoria scenery

The iOS app ships the GLBs, texture maps and fallback artwork in `src/folio`. The build reads those files directly. Blender and the Matharia checkout are used only for art production. No art server is required.

## Source art

The four heroes, Warden, five island miniatures and six Calm Grove models are local copies of the requested Matharia assets. The original Matharia button frame, HUD, artwork and level navigation remain in the existing shell. This folder holds the Blender recipes for the new Lexcoria pieces. `kit.py` and `studio.py` adapt Matharia’s geometry and rendering helpers. `craft.py` and `scenery.py` describe the objects.

Use Blender 4.5 with its Python environment or a Python environment with the matching `bpy` module. Run commands at the root of the repository. The examples replace the corresponding generated assets. The default build does not run any of these commands.

```sh
python -B art/folio/build.py -- arch balance battlement causeway codex coffer evidence forge galleon keep lock orrery power press reliquary scriptor sigil span spyglass steps tower --save
python -B art/folio/build.py -- asleep battery blocks cup die gallery imprint nursery redbook slipper surge tablet toy --image --save
python -B art/folio/poses.py --
node art/folio/vistas.mjs
```

For an installed Blender executable, use `blender --background --factory-startup --python art/folio/build.py -- power --save`. Rebuild one prop at a time when changing pivots. Blender saves editable scenes in `qa-artifacts/folio/editable` with `--save`. The gallery and effects use transparent renders. `poses.py` supplies intermediate states for five mechanisms and Grove images. The scenery preview script uses installed Playwright Chromium to prepare local WebP thumbnails from the scene catalogue.

## Interaction and rendering

* Use the X axis across the Blender stage and Z for height. Put pivots on the axle, hinge or stamp. The exporter batches geometry by motion group. Group names bind to `src/folio/mechanisms.ts`.
* `direction.ts` maps the existing game key to the model. `directionScene.ts` positions the hero, scenery and contact shadows. Track real player actions, revealed progress and submitted outcomes only. Answer keys stay in each game controller.
* `Folio.tsx` supplies the initial still and the reduced-motion version. The lazy renderer uses WebGPU where available, then WebGL2. Controls and scoring remain available without a GPU. Keep the still and the animated piece aligned on the same base.
* A selected tile, completed action, failed attempt and reset should all have legible states without relying on animation, colour, sound or drag alone.

## Local game QA

After `npm run lint` and `npm run build:ios`, use `node qa/folio-pass.mjs all` for the full group of local UI tests or select a group. The GPU jobs require a compatible Chromium driver. The browser fixtures simulate the account locally, set device cutouts, and cover touch, mouse and keyboard input. They do not sign, upload, invite testers or contact a live billing system. Output goes into `qa-artifacts/folio/candidate` by default. Set `FOLIO_OUTPUT` to a new directory to keep evidence from a prior bundle. Check the hash recorded by each job before combining results.

Use an actual iPhone and iPad to check the signed app, graphics driver, real voice, thermal behaviour, physical orientation and motion settings before distribution.
