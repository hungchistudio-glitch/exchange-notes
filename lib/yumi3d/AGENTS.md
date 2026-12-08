# lib/yumi3d: Yumi in three.js

Every piece Yumi can wear is built in code. There are no model files.

- **Where things are**
  - `scene.ts`: renderer, studio lighting, `setOutfit`.
  - `sceneCache.ts`: keeps her alive between screens instead of rebuilding
    her.
  - `outfit.ts`: slots, mount points, and `buildForSlot`, which dispatches to
    each collection.
  - `outfitKit.ts`: shared materials and geometry helpers. Reuse them; don't
    copy them.
  - Collections: `culturalOutfit.ts`, `station33Outfit.ts`.
  - `livingSkins.ts`: the sixteen Living Specimens (Chi, 2026-12-07), the
    only skins on sale. Each hides the shell's own material and brings its
    own body and what lives in it, all ticking from one clock. Its header
    says what each texture is made of.
  - `prepareWhenIdle.ts`: the landing page builds its scenes one at a time,
    after load, during idle time.
- **Trying on in the shop: the scan ring** (Chi, 2026-12-07: 掃描環切換,
  方向跟著配件, 舊配件化成光點, 台座發射掃描光, 掃描音效). `dressScan.ts`,
  turned on by the scene's `dressScan` option (the shop's stand only, never
  under reduced motion). A piece put on waits out of sight; a ring fired from
  the pad passes over it, and one clipping plane shows the new piece on the
  side it has passed and the old one on the other, so it changes exactly
  where the ring is (in her reflection too). The outfit rig keeps a piece
  taken off until then (`leaving`) and hands over a copy of the shell's old
  look (`shellChanging`).
  - **Every material the scan may cut carries one clipping plane from birth**
    (`adopt`, before the compile; the shell from the scene's start), parked
    out of the way when no scan runs. A scan therefore never changes a
    program. Adding a plane to a material later would recompile it mid-scan.
  - A custom `ShaderMaterial` in a piece must set `clipping: true` and
    include the four `clipping_planes` chunks, or the ring cannot cut it
    (see the tracking marks in `livingSkins.ts`).
  - The ring, the points and the seam's overlay materials live in the scene
    from the start, so `ready()` compiles them.
  - Measure bounds in her own frame (`addMesh`), never with
    `Box3.setFromObject` and the inverse: her turn inflates a world box.
  - `tests/yumiDressScan.test.ts` checks the order of it all.
- **The water on the shop's plinth** (Chi, 2026-12-07: 完整水環＋邊緣反彈).
  `ground.ts` draws each ripple as a whole ring across the plinth's face
  (`water`), with its echo off the rim, behind her as well as in front.
  It is drawn after her reflection and before her, so she hides the rings
  behind her. It needs the ground's `clip` and `water`. Rings start
  from a touch, her landing from the beam, a piece going on, and every few
  seconds her breath while she floats (`breathing`).
- **The homes' endless floor** (Chi, 2026-12-07: 透視無邊地面). A ground
  with `endless` (and no `clip`) is a floor seen in perspective, back to a
  horizon at her eye and off the screen; `floorWater.ts` holds its
  arithmetic twice, for the CPU and as GLSL (`floorWaterChunk`): keep them
  alike. Only the box the living rings reach is drawn (`ringBounds`). Crests
  light, troughs shade, her reflection bends, and a ring leaves a fading
  line of light where it meets the screen's own edge (`GroundFrame.view`
  says which canvas sides are the screen's). Rings start from a touch, a
  capsule landing, a key tapped (`rippleFloorUnder`), her landing from a
  flight (`landed`) and her breath. Keys marked `data-floor-float` ride the
  rings (`createFloorFloat` in `lib/home/floorRipple.ts`, reading
  `floorWaveAt`): the dial on the Standard home, the six rooms on Cosmic.
- **Disposal while compiling.** `setOutfit` compiles with `compileAsync`. A
  piece removed before its compile settles must not be disposed yet: its
  disposal waits on `settling` (see `remove()` in `outfit.ts`). Disposing
  early makes three.js throw from `checkMaterialsReady` on rapid try-ons.
- **Living skins: detail without jank** (Chi: 無敵細緻，但不影響整體 app 使用順暢度)
  - The detail is in fragment shaders, faded to its average where it is
    finer than a pixel (`fwidth`). Instanced geometry is thinned by her size
    on screen: `update(time, shellPx)` and `livingDetail(shellPx)`, so a
    key-sized Yumi draws a quarter of the hairs and none of the tracking
    marks.
  - Specks, hairs and tracking marks are placed by the GPU (in the shell's
    u, φ space), so their geometry's own bounds mean nothing.
    `placedOnTheGpu()` gives them the shell's box instead, or three.js culls
    them, and `object.userData.frame` is the box a thumbnail frames by.
  - A skin's uniforms are on `material.userData.livingUniforms` from the
    start: `onBeforeCompile` runs only once the program is built, and the
    test reads them before that.
  - **Never paint a heavy texture on a page canvas.** Chrome rasterizes a
    2D canvas on the GPU, and the X-ray veins (a few hundred soft strokes)
    froze every frame for 1.7–5.7 s on the first try-on while the main
    thread sat idle. They are painted in a worker (`veinWorker.ts`, an
    `OffscreenCanvas` with `willReadFrequently`, which keeps it on the CPU)
    and arrive as a `DataTexture` (`flipY`, since `getImageData` is top
    down). A piece whose texture comes later puts a promise on
    `object.userData.ready`; `setOutfit` and the thumbnails wait for it.
    Resizing a texture that was uploaded needs `dispose()` first.
- **The ground's own programs.** The plinth draws her reflection into a
  render target, and three.js builds a separate program for a render target
  (no tone mapping, linear output). `compileAsync` only compiles for the
  target current when it is called, so every compile is followed by
  `ground.compile(object)`; without it the first frame of her reflection in
  a new piece built its programs mid-frame.
- **What the tests enforce** (`tests/yumiStation33.test.ts` and the other
  `tests/yumi*` files):
  - Each piece stays under 20,000 triangles.
  - Hanging pieces have their top ring at the origin.
  - Earrings are single-sided, on her left.
  - A full outfit goes on and comes off cleanly.
- **Shop pictures**
  - Every piece ships as `public/shop-thumbs/<id>.webp`. They are rendered by
    `scripts/render-shop-thumbnails.mjs` (run `npm run dev` and a headless
    Chrome first; the script's header has the commands). Use
    `--collection <name>` to redo only one collection, and check the results
    at `/yumi-shop-thumbnails-review`.
  - `thumbnails.ts` renders on the device only as a fallback. Bump
    `THUMBNAIL_VERSION` whenever a builder or the thumbnail pose changes
    (not for new ids alone: the Living Specimens left it where it was).
  - The Living Specimens are rendered at 384, the rest at 256:
    `--collection living`.
  - `tests/shopFinishes.test.ts` reads each piece's finish (metal, glass,
    gloss, matte) from its builder's materials, by surface area, and checks
    `lib/shop/finishes.ts` against it. A builder that changes a finish fails
    it; write the table again with
    `UPDATE_FINISHES=1 npx vitest run tests/shopFinishes.test.ts`.
- **Measuring jank**
  - The Browser pane cannot time anything. Measure a production build in a
    separate headless Chrome over CDP, A/B against production.
  - A stall without a long task is GPU raster.
  - Starting a Web Animation rasterises its layer at its *largest* animated
    scale, even at opacity 0. `visibility: hidden` prevents that;
    `will-change` does not.
