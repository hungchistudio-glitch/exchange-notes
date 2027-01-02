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
- **Living pieces** (Chi, 2026-12-08: 至少 29 樣有生命感的飾品; all 39,
  all three kinds of life; 2026-12-09: 把商店裡更多商品改成有生命的, every
  group and the game rewards too). `livingPieces.ts`. A builder marks what
  moves with `life(object, …marks)` (spin, rock, bob, breathe, flicker,
  level, ripple, emit, slide, tick, blink; `glow` and `voice` are not
  motion). Every piece now has life on her, marked or not:
  - **With her motion**: a mount marked `userData.lifeHang` swings as a
    damped pendulum driven by how its point accelerates (`hangingAnchor`,
    earring drops; a necklace from the line through its studs, only out
    from her, `xRange`; a hat sits loose and tips, `above`). A scarf's
    front is `userData.lifeCloth`: its ends trail and flutter (`Cloth`,
    vertices moved on the CPU, the knot held).
  - **Her eye follows you**: with a pupil or an iris on, the shop's stand
    turns her gaze to a hovering mouse or a dragging finger (scene.ts
    `lookAt`, ShopStage's pointer handlers) and eases back after it goes.
    A pupil or iris without marks turns and breathes slowly (`SLOT_LIFE`).
  - **A sound under a finger**: each piece has a `voice` (a mark, or its
    slot's, `SLOT_VOICE`); the rig calls `onPieceTouch` and the stand plays
    `interfaceSounds.piece`, under the interface sounds' setting.
  - **Light at night**: `glow` marks and every strongly emissive part
    (`glowFromEmissive`) get an additive sprite that shows only as the
    scene goes into Yumi Cosmic (`setNight`, from the scene's eased
    `cosmicNow`).
  - **A glint** on a piece with no motion of its own: one star sprite
    flaring on one of its shiny vertices every few seconds.
  `bringPieceToLife` reads the marks when the piece goes on; the rig ticks
  it, and a finger or the scan ring passing over it (the side of the
  clipping plane its `probe` material carries) nudges it. Emitters are
  sprites with a `DataTexture` dot, never a page canvas; ripples move the
  piece's own vertices (fresh geometry per piece, never shared).
  Transforms only: never touch a material a builder may share. A mark
  must not change where a part rests: wrap a part in a group to move its
  pivot, and keep the built pose, or the shop's thumbnails no longer match.
  Collection 03's own motion (`collection03Motion.ts`) writes absolute
  rotations, so new motion there goes on an inner group. Reduced motion
  holds every part where it was built. What costs more is
  `lib/shop/livingPieces.ts`; `tests/yumiLivingPieces.test.ts` holds that
  every piece moves on her and rests as built, and that a piece with motion
  of its own is priced and one without is not.
- **Souls** (Chi, 2026-12-10: 有靈魂有生命的飾品; all eight groups, all four
  kinds of depth: 有自己的作息, 彼此認識, 跟著真實世界, 跟著你學習).
  `livingPieces.ts` is a piece's physics; `souls/` is what it does of its own
  accord. 167 pieces, in `SOUL_GROUPS` (`souls/registry.ts`, each group loaded
  on demand the first time one of its pieces goes on).
  - A soul is `piece => f => {…}`: the builder finds its parts by name
    (`piece.part("crust")`, named in the outfit builder with `named`) and
    brings what is its own (`piece.bring`, hidden at rest); the function runs
    every frame with `f` (`SoulFrame`): `awake` (it naps and wakes), `joy`
    (touched), `act(id, every, lasts)` (a habit, every so often), `friend(id)`
    (who else she is wearing), `look` (the pointer), `world` (`souls/world.ts`:
    hour, moon, rain, snow, study, word, egg).
  - Move parts only through `piece.move/turn/size/soft`, which remember the
    rest, and change a material only with `piece.whenStill` to put it back.
    Reduced motion, the shop's pictures and `tests/yumiSouls.test.ts` all want
    the piece exactly as it was built.
  - Allocate nothing per frame. Lights (`Glow`) stay weak by day: on the pale
    Standard page an additive light is a white blob.
  - `souls/creatures.ts` (animals, birds, fish, insects, `MiniEye`,
    `Tendril`), `souls/props.ts` (`Motes`, `Ripple`, `Puffs`, `Glow`) and
    `souls/toys.ts` are shared: look there first.
  - The companions (`companions.ts`), the egg and the hatchlings
    (`hatchlings.ts`) and the word locket (`wordLocket.ts`) are built alive:
    `alive(object, soul)`.
  - Watch them: `/yumi-souls-review?group=lodgers` or `?ids=bagel,pal-fox`,
    with `&hour=21&moon=0.5&rain=1&snow=1&words=12&egg=0.5&cosmic=1&with=…`
    and `&strip=1,4,9.3` for stills side by side, `&grown=1` to `4` for those who
    grow. Both homes' close-up, notes, egg and album:
    `/standard-home-review?frame=1&wear=pal-fox,beret&words=120&days=34&egg=27&friends=a+b&grew=1[&mode=cosmic]`.
- **Forms** (Chi, 2026-12-12: 5 個形態, 像數碼寶貝一樣大變身, 不分支).
  `forms/`: one builder for each form after the first (stages 1–4 of
  `lib/shop/growth.ts`), worn in the same slot; `buildStation33` takes the
  stage and builds the form where one is made (`formFor`, any slot), and the rig then
  skips `growUp`. A form not made yet is the first, grown as before (old
  stages 1 and 2 are now 2 and 3). Each form keeps the piece's colours and
  what it is known by, stays out of her eye, is bigger than the one before
  and under 20,000 triangles even with its soul's lights out, and rests as
  built (`tests/yumiSouls.test.ts` plays every made form through a day).
  The fox is the first (`forms/fox.ts`); since 2026-12-13 all nineteen
  have their four forms, one file each, registered in `forms/index.ts`.
  Stage 1 has a body and a pose of its own (Chi, 2026-12-25: 不應該有相似的
  進化): seen as a silhouette it must not be taken for the baby or for
  stage 2 (the dragon hangs from its chain with its wings open, the fawn
  stands on a swing). Only the parrot's is still its baby's builder with a
  hook (`Young<parts>` in `companions.ts`). A part added to a piece changes
  its count of parts, which is how its baked skin is found: bake it again, or
  it is worked out on the phone, a second at a time (2026-12-26). Stages 2,
  3 and 4 are on her ring (`ringForm`), beside her (`besideForm`) and behind
  her (`behindForm`). `forms/kit.ts` has only what they all share (tails,
  the three places, `formLife`); bodies, heads and armour are each animal's
  own. A soul that changes a material (a
  phoenix's fire) puts it back with `piece.whenStill`. Count a form's
  triangles before showing it: Tendrils and lathes add up fast. See them at
  `/yumi-souls-review?ids=pal-fox&grown=1` … `&grown=4`, or on Home with
  `/standard-home-review?frame=1&wear=<id>&words=12|40|120|400&days=34`
  (the review strip frames a necklace's spot, so stage 2+ is hard to see
  there).
  Worn together (Chi, 2026-12-13: 分散，太擠才疊 · 排成半圓守在後面): several worn
  forms never share a spot. `crowd.ts` gives each its own place, on the
  ring, on four lanes of ground or in a half circle of guardians, and a
  small one rides a bigger one only when there is no room; a `Seat` group
  around each form moves it there and springs, so the form itself rests
  as built. `outfit.ts` makes them push apart, look at whoever speaks and
  speak one at a time, touch noses, nap together, and hop when her eye is
  tapped (`cheer`). `tests/yumiCrowd.test.ts`.
- **One skin** (Chi, 2026-12-13: 一體成形皮膚 · 19 隻一次全做 · 皮膚材質, 臉和眼睛,
  比例和姿勢, 表面細節; after an axolotl whose tail was a cylinder stuck on).
  `skin/`: `realise()` calls `fuse(animal)` before anything is furred. The
  coat's parts (`isCoat`: fur, wet, scales, feather; `coatMaterial()` marks
  one by hand) become signed distance shapes (`field.ts`: ellipsoid,
  capsule, cone, lathe, torus, box, and a `Sweep` of rings for a `Tendril`
  or a `taperedTube`, rooted at its thick end), joined by a smooth
  minimum and meshed by surface nets (`mesher.ts`) into one `SkinnedMesh`
  named `skin`. The parts stay in the tree as its bones, with
  `layers.disableAll()` and `userData.fused` (cameras and rays skip them;
  their children still draw), so every soul moves them as before and the
  skin bends with them; a Tendril gets a bone per ring (`rig()`).
  - A tube fillets only at its root (`ROOT_REACH`), so legs side by side
    and an arm by a flank stay apart. A head that floats over its body (a
    guardian's) gets a neck (`neckBetween`), from the body's bone to the
    head's.
  - Colour is in its points (each part's map sampled), with soft shade in
    its folds (`shade`) and where anything sits on it (`nearness`: eyes,
    nose, armour sit in it). Its fur reads `furFlow` (each part's way of
    lying, down a tube to its tip), `furSize` (short over an ear, as on the
    part) and `furKeep` (bare under what sits on it) from its points.
  - Its triangles are worked out from what the piece has left
    (`PIECE`, `HARD`, `BROUGHT` in `skin/index.ts`); a part finer than the
    grid stays itself. Skins are cached by their shapes.
  - Review at `/pet-skin-review?id=pal-fox&stage=2` (before and after;
    `&only=1` close, `&only=bare` the parts as before, `&all=1` all
    nineteen, `&wire=1`). `tests/yumiSkin.test.ts` holds that it covers
    every coat, is one piece where it should be, rests as built and bends.
- **Each its own animal, grown up** (Chi, 2026-12-14: 把每個寵物一一做完美 ·
  神獸感 · 帥氣但溫和 · 同一隻長大了).
  - **The last form** has a deep chest, a long neck, and the legs, coils,
    arms or wings of its kind. With too long a neck a face goes up behind
    Cosmic's readings (its height is checked by eye on
    `/standard-home-review?frame=1&wear=<id>&words=400&days=34&mode=cosmic`).
  - **A knight stands as its kind**: on a beast's legs, on hooves, or as a
    bird, an insect or a crab does.
  - **Eyes** are open and calm from the adult on (`calmFor` in
    `forms/eyes.ts`; the eyes themselves are in each `souls/*Shape.ts`). The iris
    is lit by its own colour: lit by the form's glow, a yellow one came out
    white. Brows only where they are asked for.
  - **On its own** (its evolution, the next form's shadow) a form is stood up
    by `standAlone` (`forms/stand.ts`): `userData.stands` for one built
    leaning on her side, `userData.hangs` for the chrysalis,
    `userData.holdsUp` for a chain and cords that are left on her (the young
    fawn's). Its parts keep their order, so both ways share one baked skin.
  - Mark a body that is not fur, skin, scales or feather (an insect's case)
    with `coatMaterial()`, or it stays separate balls and costs twice the
    triangles.
- **Finer, the fox first** (Chi, 2026-12-15: 我要細緻，但是不影響整個app流暢度 ·
  毛皮和邊緣, 盔甲和寶石, 臉和眼睛, 身體和四肢). The fox's five forms were the
  sample, and passed (通過，照這個水準做). The others follow an element at a
  time, each shown to Chi before the next.
  - **Its shape** is `souls/foxShape.ts` (`foxHeadShape`, `foxFoot`, the two
    glass eyes), sculpted once and worn by every form. `forms/fox.ts` and
    `buildFoxScarf` only dress it. Another animal gets a file of its own.
  - **Its skin** is marked `finerSkin(root)`: drawn out eight times over and
    thinned where it is plain (`skin/simplify.ts`, only when skins are made
    ahead), for the same triangles. Worked out on the spot it is even, its
    folds opened (`skin/unfold.ts`) and some of its finest parts left loose.
    Both must be sound and under 20,000: the tests build the second, pages
    use the first.
  - `carved(part)` is cut out of the skin, `growsIn(part)` joined on after
    the cuts (hair in an ear), `growsOut(part)` comes out through the fur
    without flattening it (a claw, a whisker).
  - **Its fur** asks for `fur: { fine: true }` (`realism/fineFur.ts`): lying
    strands, soft edges, the skin under it sunk (`underFur`) so it never
    shows through. The skin itself is coarser there, its triangles going to
    the hull.
    It must stay cheap close up, where it fills the screen (31 frames a
    second in WebKit at first, 58 since): never write `gl_FragDepth` in it
    (the GPU then runs every layer of fur behind the first), few steps, and no
    noise where `fwidth` says it is finer than a pixel. How the coat rounds
    away (`rounds`) is what frays its edge.
  - **Its armour** is `forms/jewels.ts`: stones cut from an outline
    (`cutStone`, `bladeCut`, `featherCut`, …), solid and lit from within
    (the `gem` kind in `realism/skin.ts`), set in a metal `rim`. No uv and no
    twin of a material there, or it is no longer drawn together.
  - **Armour by element, each pet its own cut** (Chi: 元素材質＋各自造型): fire
    is molten amber and gold. No shared breastplate or shoulder spikes.
  - **A guardian** has its best known feature made larger and grown on its
    body (nothing floats beside it), light inside it, and the build of a
    creature of legend (招牌特徵放大 · 身體裡有光 · 體態更像傳說神獸).
  - **A bird** is `souls/birdShape.ts` (head, beak, feet, `plumage` for its
    coat, `vane` for its long feathers), dressed for the phoenix in
    `souls/phoenixLook.ts`; **an insect** is `souls/insectShape.ts` (lacquer
    cases, a hood, gauze wings, jointed legs, feelers, a segmented tail),
    dressed for the firefly in `souls/fireflyLook.ts`. Their shaders are in
    `realism/skin.ts`. A sheet of plate, wing or feather carries its own
    `realRest`: how far along and across it is, and which picture it wears.
    GLSL ES 3 keeps `long`, `short`, `half` and `input` for itself: a
    parameter so named stops the shader, and the part is not drawn.
  - **An animal of the water** (2026-12-15) is dressed in sea glass, ice and
    brass; `souls/seaShape.ts` has what they share (`veil` and `ridge`, the
    silk of a fin or a gill; `seatEyes`; `smile`), and each
    has its own file: `fishShape.ts` with `fishLook.ts`, `jellyShape.ts`,
    `octoShape.ts`, `axoShape.ts`. Their shaders are the kinds `koi`, `ice`,
    `fin`, `jelly` and `slick` in `realism/skin.ts`. An octopus has eight arms
    in every form, counted, and none is wound round anything or crosses
    another (Chi: 這個部分真的很怪, of two arms knotted round her ring): each
    opens to its own side and ends in its own curl.
  - **An animal of grass** (2026-12-15) is dressed in jade leaves veined in
    gold; `souls/leafShape.ts` has what they share (`leaf`, `leafBlade`,
    `petal`, `blossom`, `vine`, `glassWing`, and `laid`, which turns a leaf to
    lie along one way with its face to another), and each has its own file:
    `butterflyShape.ts` (stained glass for wings, kind `pane`),
    `hummingbirdLook.ts` over `birdShape.ts` (its feathers throw one colour
    back and another as they turn: `shine`), `chameleonShape.ts` (kind
    `chroma`). Leaves carry their own colours in their points (`blush`), so
    all of one pet's are one material.
  - **An animal of wood** (2026-12-16) is dressed in lacquered wood and gold;
    `souls/woodShape.ts` has what they share (`wood`, `painted`, a plate
    carved from an outline, bamboo `slats` bent round a body), and each has its
    own file: `pandaShape.ts` (bamboo, a moon), `deerShape.ts` (cherry wood,
    its antlers a tree that flowers). The shader is the kind `wood`: its grain
    runs along the part's own long way, and a part carries its own stain in its
    points, so every wooden part of a pet is one material. Give each a `color`
    and delete its `uv`, or it is drawn by itself.
  - **An animal of stone** (2026-12-16) is dressed in struck obsidian edged in
    gold and in geodes; `souls/stoneShape.ts` has what they share (`flaked`, a
    plate struck from an outline; `geode` and `druse`, the mouth of a cave with
    crystals standing in it; `growths`; `whorl`, a shell that grows by the same
    number each turn, and `alongWhorl`, a cord laid on it; `nightOpal`,
    turned by `skyTurns`), and each has its own file: `crabShape.ts` (a city of
    obsidian on its shell), `snailShape.ts` (a shell that is a clock, then a
    galaxy), `batShape.ts` (an amethyst cave in its chest, wings of sliced
    agate). Their shaders are the kinds `geode`, `whorl` and `hide`; the
    hundreds of a part's `realRest` z say which picture it wears.
  - **A bat that hangs** has its mouth drawn the other way up (`batHead`'s
    `hung`): the smile of one the right way up is a sad one upside down. Its
    cloak is `BatWing`, posed on the CPU from shut (0) to open (1); a wing held
    open for good is `spreadWing`, its bones and skin one piece.
  - **An animal of the divine** (2026-12-16) is dressed in white silver, star
    sapphire and enamel; `souls/silverShape.ts` has what they share (`plate`,
    `edge`, `framed`, `line`, `gemStar`, `moon`, `galaxy`, `constellation`),
    and each has its own file: `whaleShape.ts` (kind `night`: the sky is in its
    back, a galaxy in its breastplate), `lambShape.ts` (kind `fleece`: wool that
    is cloud, with lightning in it), `dragonShape.ts` (kind `dragon`: scales
    edged in gold, plates down its front), `parrotShape.ts` (`plumage` with
    `barred`; what it is known by is speech, so its silver is speech bubbles, a
    quill for a sword and a scroll in seven colours for a shield). Silver needs
    a horizon to reflect, or it is grey clay: the kind `silver` brings its own.
  - **The dragon is warm** (Chi, 2026-12-16: 龍想換暖色系): coral red to amber,
    gold at the edges of its scales, cream plates. The phoenix keeps orange. It
    carries no pearl (Chi: 拿掉龍珠), and no cord of its nest crosses its face.
  - A parrot's seven tail feathers are the app's seven languages, `TONGUES`, in
    that order in every form; nothing may stand in front of a guardian's fan of
    them. A hooked beak hides the mouth from the front, so it speaks with its
    lower beak and its crest.
  - Plates laid on a belly need to stand out from the skin by some seven tenths
    of their base (`lift`), or the skin shows through them in specks.
  - Nothing inside a shell's mouth carries the lines of its growing: squeezed
    into a few triangles they were teeth of a saw. A patch of colour in an opal
    goes out toward its edges; cut off short it looked like torn paper.
  - An animal with two skins (one bent on her ring, one standing by itself: the
    young snail) pays for both in its file, which must stay under 160 kB: give
    `finerSkin` a number.
  - A guardian whose eyes stand on stalks is made a little smaller
    (`behindForm(front, 1.86)`), or Cosmic's readings lie over them.
  - **The fawn's face is Chi's own dog's, Honey's** (Chi, 2026-12-16: 可以讓小鹿的臉
    更像我的狗的臉，但要保持小鹿的型; from nine photographs of her, 2026-12-26: 更像
    Honey，但身體要同一顏色): chocolate, a white line a few hairs wide between
    her eyes that opens into a white muzzle, a cream almond over each eye,
    tan cheeks with a dark patch round the eye, a broad liver nose, almond
    eyes of dark amber, long hair falling from her ears and cheeks, whiskers,
    a white chest. Head and body are one chocolate (`DEER`,
    `souls/deerShape.ts`) in all five forms, with the pale rounds, the white
    throat and belly and the scut; keep the deer under them: its wedge of a
    face, leaf ears, antlers and plum blossoms.
    - The markings are not in the skin's points: a whole deer is two to five
      thousand triangles, and a line in them came out as dashes. A head asks
      for them (`faceMarked`), a round in the coat is a `coatSpot`, and the
      fur's shader works them out for every pixel (`realism/faceMarks.ts`).
    - Hanging hair is ribbons of five triangles (`sheaf`, `hairOf`). As round
      tubes it was twelve thousand, and past some thirteen thousand of what
      is not coat no skin is made at all: the plain parts show, its eyes
      among them.
  - **The chameleon changes** (Chi: 會慢慢變色的鱗甲): `changing` runs a colour
    of what she wears along its grain from its nose to its tail, its edge
    every colour at once, lets go of it again, and dyes its mail's four rows
    one after another. It writes uniforms and the mail's own colours, and
    `whenStill` puts all of it back. A material marked `userData.keeps` (the
    guardian's rainbow tail) takes no colour but its own.
  - A rolled tail's tip must not lie against the turn outside it, or the two
    are made one skin and tear into a web as it opens (`coiledTail`).
  - A skin, a leaf or a feather is lit where its shader says, so it is no lamp:
    `glowFromEmissive` (`livingPieces.ts`) passes it by. Given a light the
    size of the part it had a patch of fog beside it at night.
  - Close up, a water animal costs what its fragments cost, and clear parts
    are drawn once for each skin one sees through. `jelly({ near: true })`
    draws only the side turned to the reader, for a skin under another; a spot
    reads eight cells (`skinSacs`), not twenty-seven; `skinNoise` works out its
    corners four at a time. Measure one kind of shader at a time before
    cutting: on the goldfish it was the scales, not the fins.
  - A curl needs its `sweep` rings closer together toward its tip, and no tip
    is thinner than its skin can be drawn (`thickness`'s `tip`), or it comes
    out torn. Judge it only after its skin is written again.
  - A point whose light leans away from its own triangles shines like a chip
    out of the skin: a fillet that fades quickly (a short thick neck) makes
    such points, and `righted` (`skin/unfold.ts`) puts them right. A narrow
    cleft (behind an arm) is filled with a ball, not left to the grid.
  - `finerSkin` may be marked on the animal itself, inside its stand or its
    jar; with a number it takes no more triangles than that.
  - **No skin is made** when what is not coat is over about 13,000 triangles:
    the animal comes out as loose balls with its eyes covered. Count a form's
    metal first; small beads and claws add up.
  - A nestling's eyes are round and wide (`lid` below 0, `slant` outward);
    level lids on a small round face look cross.
  - **Its lids** are real: an eye with a part named `LID` (`souls/lids.ts`)
    has it turned down to blink and to sleep; one without is pressed flat. A
    round, wide eye (`low`) is shut by a whole half ball, so it closes to its
    corners: look at every new face with `&shut=1` too.
  - **A dragon's, a chameleon's and a bird's eyes** (Chi, 2026-12-26, from a
    film of a crocodile's: 以真實性為主; `souls/lids.ts`, `FoxEyes.wild`). The
    iris has grain, spots and cracks and a bright rim round its pupil, which is
    a slit in the light from the dragon's adult on and opens in the dark and
    when it is touched (`dark`); the young ones' stay round, or they look
    cross. The third lid is a film one can see through, drawn from the corner
    by its nose: the dragon's slowly, every second or third blink, after a
    touch and first of all as it falls asleep; a bird's with every blink, in a
    third of a second. Both are drawn by the ball itself (`glass-eye`,
    realism/skin.ts; its `flow` is how far the film has come and which side
    its nose is), so they cost no triangle, no draw and no new program. A
    chameleon has neither: its two lids are one, a cone of its own scales open
    only at the tip (`open`), and it blinks by closing that. The other animals
    keep the eyes they had. `tests/wildEyes.test.ts`.
  - `/pet-skin-review?id=pal-fox&stage=3&only=1&still=1` takes `&film=0.5` (the
    third lid half across), `&dark=1` (pupils wide), `&zoom=3`,
    `&aim=0,0.25`, `&yaw=0.7`, `&fur=0`, `&shut=1`, `&mode=cosmic`.
    `SKINS_OF=pal-fox` with `UPDATE_SKINS=1` writes one animal's skins only.
- **Hairs, and a light of its own** (Chi, 2026-12-27: 所有毛髮應該可以做的更細節
  更質感; 自然, 腳掌和臉上修短、修整齊; 影子、暗處、金屬反光，加上夜間專屬的光). The
  fox, the red panda, the fawn and the bat first (PR #409); then, the next day,
  the lamb's wool, the three birds' feathers, the small animals souls bring,
  whatever is knitted, woven or felted, and the light for the other fifteen.
  - **Hairs** (`realism/hairs.ts`): ribbons of three hairs each, grown through
    the down (`fineFur.ts`) of an animal whose fine fur lies over one skin.
    They are as long as the down says (`groomed`) unless the part says so
    itself: `hair` in its fur, from `HAIR` in `souls/foxShape.ts` (`none`,
    `paw`, `ear`, `brush`, `ruff`, `mane`, `tail`). None lies over an eye.
    `blunt` is for what ends round (a red panda's tail), whose skin was cut
    flat there. Seven thousand close to, a thousand on a home, none in the
    mirror. They are worked out once for a skin (`userData.from`), a slice at a
    time as it is put on (`realising`); a piece's 20,000 triangles are counted
    without them. What walks a pet's meshes skips `life-` names (a coat is
    `HAIRS`): their points are not where they are drawn.
  - **Wool and feathers** (`realism/tufts.ts`): a coat laid piece by piece, each a
    small card showing one lock of wool, one feather or one tuft of fur, drawn
    fibre by fibre once for the page (`tuftPictures.ts`: which way each pixel
    faces and how deep it lies, never its colour). Where they lie is worked out
    once for a skin, down the coat, the last over the first. From afar there are
    fewer and bigger (`least`), and each is more like the next (`calm`), or a
    small animal across the room looks crocheted. A long feather is a sheet
    (`birdShape.ts`, `featherMaterial`): alpha to coverage with one-and-zero
    blending, since any other left a dark line round it. The alpha that says how
    many samples it covers is written with them, so the page showed through
    each edge and the floor's mirror lit it up in red and green: `wholeEdges`
    (`layers.ts`, one square over each bird, twice as far from its middle as it
    reaches at rest) makes whole every sample something solid is on, before
    anything soft is drawn. The cards of a coat are one plain mesh: as instances
    of four points they were half as dear again.
  - **What a part says of its coat**: `lying(part, { from | way | round, long,
    apart, bald })` (`skin/field.ts`): away from a point of it, one way, or along
    a ring; how long; a skin of its own (a paw on an edge); none. `naked`
    (`souls/creatures.ts`) is bare skin in the same skin, `stained` a patch of
    another colour, `bares` how bare each ring of a joined limb is. A cone is
    not one of the shapes a skin is made of: a cylinder drawn in to almost
    nothing is. **How fur lies and where it is bare is in the skin's file**
    (`furFlow`, `furKeep`): change any of these and nothing shows until the
    skins are written again.
  - **A length of its body wound round her** (the young foxes): `wound(band,
    triangles)`, one skin of its own with `FLANK` for its fur, bare only where it
    lies on her, lit by its animal's light and filled with no balls of its own.
  - **The small animals souls bring** (`coating`, `realism/index.ts`): one skin
    each (kept as `guest-<piece>`; `SKINS_OF` takes the piece's id, or the name
    of one that goes between two friends), 2,600 tufts at most, a light of its
    own. What grows on it is said on any part of it, `userData.tufts` (without
    it, fur). It is made over many frames, and is in sight only while
    something is worked out from it (`inSight`): never across a `yield`, or it
    stands there bare and in pieces for a dozen frames.
    `/yumi-souls-review?ids=beret&near=1&strip=3.2&poke=1.4`.
  - **Knitted, woven, felted** (`realism/yarn.ts`): a builder says what a cloth is,
    `yarn(material, { kind, size?, turned?, strays? })`, and `spinning` does the
    rest: a picture drawn fibre by fibre (`yarnPictures.ts`), as many stitches
    round it and up it as fit where it is worn, and a few hundred stray hairs
    that stand up at the outline only. None on ends that flutter (`Cloth` moves
    those). A fleece is locks (tufts.ts) in gold, and its scarf is `heavy`: it
    swings as one. What a scene puts on by itself (her earmuffs) goes through no
    `realise`, so it runs `spinning` itself.
  - **Drawn in this order**: what is solid, her own body (`BODY_ORDER`,
    `realism/layers.ts`), then every coat. Coats are laid over what is behind
    them, and three.js draws whatever is `transparent` after all that is not: she
    was, so she was painted over every hair that stood out past its animal. What
    fades and is otherwise solid takes `solidThatFades`, never `transparent`.
    **The nearest `THREE.Group`'s order goes before a mesh's own**, and a
    group's 0 counts too: a group with an order takes all in it away from
    where it belongs (`ordered`, `livingSkins.ts`, gives one only to what is
    clear). The scan skins' tracking marks had been under her body for that
    reason since the first day. They lie on the flat of her front: she never
    hides them, what stands before her does.
  - **Its light** (`realism/light.ts`): no shadow map. Its skin is filled with a
    dozen balls carried by its bones (`ballsOf`), and each point of it works
    out what they hide of each lamp and of the room, and what its metal
    mirrors of them. `lightPet(objects)` comes after `drawTogether` (it lights
    what is drawn) wherever one is built: the rig, `buildCreature`, the
    pictures. What the room is like is `scene.userData.room` (night, time,
    floor), set by whoever draws it. Eyes (`glass-eye`) are left alone, and
    what faces the lamp stays as bright as it was, so Honey is Honey's colour.
    A light added to one scene is added to all (`LAMPS`).
  - **Its shade on her floor** (`realism/floorShade.ts`): a patch from the same
    balls, by day only. `realism/layers.ts`: her own camera alone sees
    `ON_FLOOR`; the camera of her floor's mirror has `IN_MIRROR` on. It is not
    counted with a piece's 20,000 triangles, as the hairs are not.
  - What it costs: close up as much as before it (the down has fewer layers
    now), and three pets on a home half a millisecond more a frame (Chrome,
    this Mac; the same in WebKit within its noise). The second batch's was
    earned back in draws: each costs WebKit a tenth to a sixth of a
    millisecond, and each change of program a thirtieth.
    - Parts alike but for colour or lacquer are one mesh (`drawTogether.ts`
      looks a point's tone up by its number, because a phone hands only fifteen
      things from one shader to the other); her C with its round ends, and her
      three beads, are one mesh each; solids are drawn a program at a time
      (`programByProgram`). One kind of surface is one program however many
      colours it comes in, one colour too: written apart, each was compiled
      twice.
    - A surface takes its program before it is lit (`lightPet`), and a stone's
      light counts each of its colours, though they are drawn as one.
  - **Worked out off the page, and kept** (2026-12-28). What a coat is drawn
    from and where its pieces lie are numbers (`tuftPictures.ts`,
    `yarnPictures.ts`, `laying.ts`), a tenth to a third of a second of them for
    a beret. A worker does them (`elsewhere.ts`, `coatWorker.ts`) and the device
    keeps them, with the skin's own file (`kept.ts`, IndexedDB). None of these
    may import three.js (`tests/routeImportWeight.test.ts`).
    - Whoever makes a piece goes through a `Making` (`making.ts`): it `yield`s
      every few milliseconds, and a promise where it cannot go on yet.
      `unhurried` waits for that; `runOut` works it out where it stands, and it
      comes out the same to the last bit (`tests/coatWorker.test.ts`).
    - Change one of those three files and `tests/coatsKept.test.ts` says what to
      write at `MADE_BY`, or devices go on showing what they kept.
    - A new piece of wool, felt or feathers goes in the table of `woollens.ts`:
      its pictures are asked for before her scene's code has even come.
    - While a home opens it is the number of waits that makes a piece late, not
      the length of a slice. A hat is put on before its small animal is made
      (`soulsAfter`, outfit.ts; `giveSouls`, scene.ts).
  - Traps, each met on the way:
    - **What a vertex shader holds at once has a limit.** With its light worked
      out four balls at a time, in matrices, the hull's stopped an Intel
      graphics card on the first picture of a fresh browser, four times in
      ten: the canvas goes, or she comes out black, and the system's log says
      `GPURestartBegin`. A ball at a time, never. Try a new shader in a few
      dozen fresh browsers, not in one.
    - A vertex shader costs what its length is, also where a branch is never
      taken. A thing drawn costs that much again for being one draw more:
      `layers.test` says no where nothing of it would show.
    - Uniforms are dear to send in WebKit: one list, not a name each.
    - A home at rest runs at 30 fps and the graphics card slows down with it:
      compare two versions only at full speed. `readPixels` waits for the card
      only once the render target is back to the canvas.
    - A skeleton no frame has posed yet is all zeros: a light read from it is
      NaN, and the pet stands still for good (`lightPet` poses it).
    - What is mostly not there must hide nothing: a coat's soft edge wrote its
      depth, and a line of the page showed along the outline, in front of the
      hairs behind it (`fineFur.ts`, under half there is not drawn).
    - Two eyes and a note's ink may be one material (`shareMaterials`): what is
      lit as itself gets its own first (`ownMaterials`).
    - `/yumi-souls-review` is where to look at these, but the live site's never
      loads kept skins: to compare, use `/pet-skin-review` or a home.
  - After a change to a builder, a part's `hair` or `bareness` in
    `skin/index.ts`, write the skins again. A change to the hairs, the light or
    the floor needs none, but new pictures.
- **The studio's light is lost with the WebGL context** and was not painted
  again: she came back black (2026-12-27). Hang it with `hangStudioLight`
  (`scene.ts`), never with a bare `makeStudioEnvironment`, wherever a canvas
  stays.
- **A copy of a shape is `again(shape)`** (`shapes.ts`), not `shape.clone()`:
  three.js works out that class's default shape first each time and throws it
  away, which was half of what the baby fawn cost to put on.
- **A form close up** (Chi, 2026-12-12: 點到寵物時應該要 zoom in; 2026-12-13:
  the guardian over her shoulder, and a tap on a pet before a capsule).
  `formLife` marks the form's head with its skull's radius
  (`userData.closeLook = SKULL`); `souls/ends.ts` (`portrait`) frames from
  that alone, the face and a little below it, the chest. Never measure what
  the head wears: a guardian's crown, crest or mane framed with it came out
  bigger than all of her, and the camera went back instead of forward. A
  piece whose framed middle is behind her (a guardian) is seen over her
  shoulder: `stepClose` turns her aside, away from its face, and looks a
  little down past her (`OVER_YAW`, `OVER_PITCH` in `scene.ts`). On the
  Standard home a capsule tapped over one of her little ones asks the stage
  first (`yumi-piece-tap`, answered by `YumiRingOverlay` with the scene's
  `petUnder`, the exact point only, which asks the collection behind the
  scene's import so Home's first load stays inside its ceiling); a drag
  still takes the capsule, and a key on it still opens its word.
- **It greets, speaks from its mouth, and shows what it becomes** (Chi,
  2026-12-13: 三個都做).
  - **A greeting before it speaks**: `scene.greetPiece(id)` → `soul.greet()`
    sets `SoulFrame.greet` (0..1 over `GREET_SECONDS`, else -1) and hops;
    `greeting(f.greet)` is its envelope. `formLife` turns it into each form's
    gesture: a knight's salute (`SALUTE`: the arm up and the weapon turned
    upright in the hand, never levelled at the reader), a guardian's wings
    raised and opened, lights and jets flaring, orbits widening. The fox has
    its own life and does the same in `forms/fox.ts`. The close-up greets a
    little one once the camera has come, and again before a word said anew.
    `tests/yumiSouls.test.ts` greets every piece in its day: it must still
    rest as built.
  - **Its mouth**: `Mouth` marks its group `userData.speaksFrom`;
    `OutfitRig.mouthOf` gives the mouth, the head's middle and its radius in
    her frame (its top, middle and half size for one without a mouth), and
    `scene.mouthOf` the same in the window's px, for
    `components/family/PetBubble.tsx`.
  - **The next form's shadow**: `scene.formShadow(id, stage)` draws a form
    in one flat colour with the scene's own renderer into a small target,
    between frames, once a visit (`formShadow.ts`), never a second WebGL
    context, and never disposing a geometry the scene is drawing.
- **Ready to evolve, and waiting** (Chi, 2026-12-15: 該寵物應該保持尚未進化的樣子 ·
  點牠才進化 · 進化膠囊). A pet that has had its words does not change by
  itself: `formOf(id)` (`lib/shop/family.ts`) is the form it is shown in
  everywhere, and stays the last one this device has seen until its evolution
  has been watched (`seen[id].stage`, so it is per device). `ripePets` are
  those waiting.
  - Its capsule, `components/family/EvolutionCapsule.tsx` (mounted in the
    protected layout, pictures and CSS only), says so once for each form on
    whatever page the word was kept, after the word's own reward card, then
    waits half out of the right edge. The shadow in it is
    `public/pet-shadows/`, made ahead:
    `UPDATE_PET_SHADOWS=1 npx vitest run tests/petShadows.test.ts`.
  - On the home `scene.setRipe` makes it tremble where it is worn, its
    element's light gathering at its feet (`ripe.ts`). A tap on it goes
    through `callEvolution` (`components/family/evolveCall.ts`) before the
    close-up is thought of; the capsule's tap and the close-up's key too.
  - The film covers the page, then puts the new form on her (`coverForm`,
    `scene.catchUp`) and stops the home being drawn (`setCovered`) while it
    plays. Left before its name is said, it is as it was.
  - Review: `/standard-home-review?frame=1&wear=pal-fox&words=120&grew=1&from=2[&mode=cosmic]`.
    `tests/petEvolutionFlow.test.tsx`, `tests/yumiFamily.test.ts`.
- **The bond's seven, played out** (Chi, 2027-01-01: 照推薦的做, 1A 2A 3B 4A 5A
  6A 7A). `souls/shows.ts` is each move as a pose by its own seconds (`TIMES`,
  which the page's light and sounds read too), `souls/stage.ts` the place it
  performs in (in front of her, upright, as tall as she is, however it is worn)
  and `souls/limbs.ts` the real paws, wings and head that do it. `scene.playShow`
  begins one, `guideShow` is the reader's finger in the two that wait for it
  (`WAITS`), `showSight` says where everything is on the screen. The rest (light
  on two canvases, one of them behind hers, words, sounds, the strip) is
  `components/family/show/`. The small moves (`souls/moves.ts`) are still what
  it does by itself and where no scene plays.
  - A builder says what its limbs are: `asLimb`, `asArms`, `asWings`,
    `foldedPair`, and `rides` for what goes along with one. **Only a mark in
    `userData`**, never a part more or a group round one, or its baked skin is no
    longer found.
  - How it stands is worked out from its box, and a builder says so where that
    is wrong: `lengthwise` (its length is across the screen: it lies down on its
    back, never on its nose), `onFeet`, `hangs`. What only holds it on her is
    left behind: `holdsUp` (a chain), `holdsOn` (a hoop, a swing), `wound` (the
    young fox's tail round her).
  - **While it performs it has no habits** (`f.act` begins none, `f.onStage`):
    the bat flew off in the middle of its song, and the caterpillar was a
    butterfly by the end of it. A soul with a life of its own clock asks
    `f.onStage`.
  - **The page under it stands still meanwhile** (`performing()`): the
    Standard home wrote where her eye is on its stage for each pixel the camera
    moved, and `showSight` measured the canvas in every frame, so some 370
    elements had their styles worked out again sixty times a second (32 to 40
    frames a second on a slow phone, 56 to 59 since). The canvas is measured
    once, as a show begins. Its sounds are made ready in the tap that opens the
    bond's page (`wakeForPetVoice`): made at the first note, they held the
    page for a third of a second as the reader's finger met its paw.
  - Look at a new pet or form in all seven, at every stage, on
    `/standard-home-review?frame=1&wear=<id>&words=12|40|120|400&days=34&bond=210`
    (its close-up, then the bond's key). `tests/petShows.test.ts`,
    `tests/petShowCloseUp.test.tsx`.
- **Evolution by element** (Chi, 2026-12-13: 每系不同的進化動畫 · 元素之繭 ·
  全螢幕攝影棚 · 每次都播，越後面越盛大). Each pet belongs to one of six
  elements (`lib/shop/elements.ts`: fire, water, grass, wood, stone,
  divine). When it is ready and the reader taps it on Home, its evolution
  plays full screen (`components/family/EvolutionStage.tsx`, from
  `HomeFamily`, which gets `from` from `ripePets`). It can be skipped,
  and it ends on the new form's name and the pet flying home to her mouth.
  - The studio is `evolution/studio.ts`, in its own WebGL context, closed
    when it ends: the old form breaks into grains (`grains.ts`, an
    instanced field, phases worked out on the GPU), and the element
    gathers them into its cocoon (`cocoons.ts`). Each cocoon borrows one
    of Chi's five reference clips: fire is lava in a glass membrane, water
    glitter drops, grass ink tendrils, stone obsidian lobes, wood a pin
    face with growth rings, divine silver pins that burst and fall back.
  - `timeline.ts` is the one clock: `momentAt`, `skipTo`, `grainCount`,
    and `grandeur`, which grows with the stage.
  - Both forms are built fresh from their builders and never changed.
  - Compiled is not ready (2026-12-26): the first draw with each program
    still makes a pipeline in the graphics driver, 40 to 190 ms apiece, and a
    film met for the first time stood still for 0.8 s on its first frame and
    0.4 s at its reveal. So behind the opening light everything it draws is
    drawn once, one at a time, the driver drained by a fence in between
    (`evolution/warm.ts`, `studio.warmed`; three seconds at most), and then
    her new form on the home the same way (`drawAhead` on her scene). The system keeps pipelines,
    so a second showing never has the stall: to measure it, change the
    shaders' source each run (a constant in it), or it will look mended.
  - The first opening is short because the studio's programs are the home's,
    to the letter (2026-12-26; 4.3 s to about 2): the same count of each
    light, the same environment, and antialiasing on a phone too (a
    pipeline is made for a number of samples). A light added to one is added
    to the other, or every pipeline is made twice again. The new form's are
    compiled on the home while the pet waits to be tapped (`compileAhead`,
    from `prepare.ts`), and the film's component is a `readyLazy`: React
    holds back a plain `lazy` for 300 ms even when its code is here.
  - A home does the same for whatever is new on her (2026-12-26: the first
    pet a device ever drew held the landing for 2.7 s and the homes for up to
    4.3; now most stops are under a quarter of a second): `compileNew` in
    `scene.ts` compiles a piece, then
    `drawnFirst` draws one of each look into a small copy of the screen and
    one of her reflection's target, with a rest after each the driver did not
    know. A look (`lookOf`) is what makes a pipeline, never a colour. The copy
    must match the canvas: four samples **and a stencil**, or all are made
    again at the first real frame. One little one at a time, and one canvas at
    a time (`inTurn`), because a draw waits behind every compile in the
    driver's queue. What a device has drawn is kept in localStorage, so a
    later visit skips it all. The letter capsules (`lib/home/capsules3d.ts`,
    `ready`) do it too. Measure with shader sources salted per run: the system
    keeps pipelines, and an unsalted second run shows nothing. Clear
    localStorage and IndexedDB too, or the device remembers what it drew and
    draws nothing ahead.
  - So do the games' stages, the shop's playing cards and a piece shown whole
    (2026-12-28), through `dressing.ts`: `madeReady` compiles what is drawn,
    then `drawnAhead` draws each new look once, remembered by the stage's
    `place`. Before that a first win in Hangyumi held the page for eight
    seconds, the other two games' opening for three to four and a half, an egg's
    for two to three. Nothing of a stage is drawn before its `ready`.
    `tests/gameStages.test.ts`.
  - **What is seen comes first** (2026-12-28): the driver takes one thing after
    another, and a device's first visit waits for all of them. A little one put
    on her is there as soon as the screen's own are made; its image in the floor
    waits until the last of them is on (`unmirrored`, `scene.ts`), and what a
    fast turn needs comes after that (`readyToTurn`). While she is being dressed
    a home at rest keeps to thirty frames, whose time those things need.
    `tests/gameStages.test.ts`.
  - The small copy of the screen is `likeTheCanvas` (`spinBlur.ts`): four
    samples, a stencil, `RGBA8`, drawn with the screen's programs. The motion
    blur of a fast turn draws into one as well: in half floats, as it was, every
    look she has got a pipeline of its own at the first flick (2.8 s).
  - Under reduced motion, or where it cannot play, the note shows instead.
  - Since Chi's second look (2026-12-13: 更好更逼真), on top of that: glossy
    grains with a shutter's blur and simple physics (water falls and
    splashes, obsidian shards are flung on gravity's arcs and bounce);
    stone is black volcanic glass with no thin film, cracks running out
    from one point; the burst plays at a third of its speed (`playRate`,
    the studio's clock integrates it); the camera swings round the cocoon
    while the table makes one whole turn, ending facing (it used to stop
    side on); a contact shadow; the new form leaps, turns and lands as it
    is named. On a computer, `post.ts` adds bloom and depth of field and
    tone-maps the picture itself (three's bokeh pass would make the clear
    canvas opaque), so a colour meant as seen goes through `beforeAces`.
  - Review at `/yumi-evolution-review?id=pal-fox&to=2[&from=1&mode=cosmic&loop=1&at=4.2]`.
    `tests/petEvolution.test.tsx` holds it.
  - **科技神話感** (Chi, 2026-12-19: 封印解除, 神獸星圖, 渾天儀反應爐, 古文字編譯,
    天門降臨＋登錄卡). One made-up script runs through all of it,
    `evolution/glyphs.ts` (seeded strokes on a 10×10 grid, never a real
    writing system). The capsule wears a turning ring of it with three seals
    that break as the shell cracks, a 進化許可 stamp and the five forms as a
    constellation. In the film, `evolution/armillary.ts` closes three engraved
    rings round the cocoon as it gathers, swings them into one plane to lock
    (the `lock` cue, `interfaceSounds.lock`) with a pillar of light, and
    flings them out as it opens; `evolution/scripture.ts` orbits glyphs of the
    script (one instanced quad each, an atlas drawn once) and draws them into
    the cocoon at the lock. Both are in the studio from its compile, mirrored
    in `mirrorTable`, and only on the review screen is a glyph's clock still.
    The name is decoded out of the same glyphs (EvolutionStage's
    `CompiledName`). The form then flies up into a gate over its place
    (`components/family/evolutionGate.ts`), comes down in a beam, greets as it
    lands, and a registry card is printed where the capsule was
    (`components/family/EvolutionArrival.tsx`, mounted by HomeFamily from
    `onHome`). Its picture is the shadow made ahead, which every form now
    has, the last too. `tests/evolutionTechMyth.test.tsx`.
- **Cosmic: her canvas reaches up behind the readings** (Chi, 2026-12-13:
  不會被上面的 UI 擋到). `CosmicHomeYumi` makes her canvas `SKY_ROOM` of her
  radii taller above the stage, fading in at the top (a mask), so a
  guardian's head and crown are not cut flat at the stage's top edge;
  `corner.y` says how far down the stage starts in it. The readings over it
  are thin glass (`CommandDeck.module.css`), their words haloed.
- **Growing up** (Chi, 2026-12-10: 會長大). `keepsakes.ts`: a builder wraps a
  companion or a hatchling in `grows(object, { keep, size?, hung?, fixed? })`,
  and the rig calls `growUp` before its soul starts, at the stage
  `soulWorld().grown` says. `keep(stage)` adds what is new (a bell, a hat, a
  friend) and may return what it does each frame. Grown up it is still under
  20,000 triangles and rests as built (`tests/yumiSouls.test.ts`). Pictures
  in the shop are of them as they came. `outgrown()` and the scene's
  `dressAgain` put one on again at its new size while she is on the screen.
- **Friendships** (Chi, 2026-12-10: 專屬友誼 60 組, and
  three more with the parrot). `souls/friends.ts` is who
  and what (small, and its ids are permanent); `souls/together.ts` is the
  performance (a `Bond` in her frame between two `Ends`, `souls/ends.ts`),
  fetched the first time a pair is worn and compiled before it is shown. Ten
  kinds of doing, twenty-four travellers. `itself` means the piece's own
  animal goes, so it is not at home meanwhile. `tests/yumiFriends.test.ts`
  plays all sixty-three.
- **Close up** (Chi, 2026-12-10: 首頁靠近看). `scene.lookClosely({ id, x, y, r })`
  flies the camera to a piece she wears and keeps it there while she breathes;
  `null` flies home, and `closeness()` is 0 once it is back. `turnClose`,
  `stirPiece`. The home lends her own canvas to
  `components/family/PieceCloseUp.tsx`, so it is the same animal, mid-nap. A
  necklace is framed by its pendant.
- **A piece on its shop card** (Chi, 2026-12-10: 商品卡自己動). `liveCard.ts`
  plays three seconds over the card's picture, in the pictures' own studio
  (`openStudio`, `frameInStudio` in `thumbnails.ts`), so the still and the
  moving piece are the same view. A soul is told it is being shown (`show()`,
  `f.act` then does its habit at once). `tests/yumiLiveCards.test.ts` holds
  that every piece on sale is seen to move there: a new piece needs something
  that happens within three seconds. There is one little studio for all the
  cards: whoever waited while the reader scrolled on asks whether it is still
  wanted before it makes anything (two pieces had stood in one picture).
- **Her clothes on a game's stage** (`dressing.ts`, `wardrobe`; 2026-12-28).
  They change in one frame, as she turns edge-on or drops in, so they are laid
  out behind what she has on, a slice at a time, and only the change is left for
  that frame. Hangyumi's are laid out while the word is being played, in the
  page's quiet moments. A coat throws no shadow there (its skin does).
- **Little ones must stay smooth** (Chi, 2026-12-15: 目前很卡…徹底檢查出問題來源).
  A grown one is a hundred to four hundred parts, and each was set up and
  drawn by itself, twice a frame. Three guardians were over six hundred draws
  and took an iPhone's engine from sixty frames a second to thirty.
  - `drawTogether.ts` draws the parts as a dozen meshes, each part a bone of
    the mesh its kind is in (`bones.ts`). The parts stay in the tree, moved by
    their souls as before and drawn by no camera; anything that measures or
    touches must not skip a part for its layers alone. Their colour, light,
    opacity, gloss and metal are read each frame, so a soul may change them; a
    soul that swaps a whole material or a geometry is not followed.
    `tests/yumiDrawTogether.test.ts`.
  - **Skins are made ahead** (`skin/baked.ts`, `public/skins/`, one file a
    form, named for its contents). A builder that changes a form fails
    `tests/yumiBakedSkins.test.ts` until it is written again:
    `UPDATE_SKINS=1 npx vitest run tests/yumiBakedSkins.test.ts`. One that is
    missing or stale is worked out on the spot, a fifth of a second on a
    computer and much more on a phone. A form put on is dressed over several
    frames (`tests/yumiDressSlices.test.ts`).
  - `pace.ts`: where frames come late her resolution goes down a step, and
    back up if that did not help. Only the two homes ask for it (`keepUp`).
- **Many pieces on at once must stay smooth** (measured 2026-12-10, a phone's
  speed). What made it so:
  - A vertex is worked out once (`weld.ts`). Extruded and lathed geometry
    keeps three corners a triangle; `Soft`, `Cloth` and `Ripple` move its
    points instead, a sixth to a tenth of the work.
  - Still parts are one mesh a material: `bake(group(…))`. Every chain,
    seed, perforation and gauge mark is. Never bake what a soul moves.
  - Alike solid materials are shared (`shareMaterials`; companions and what a
    soul brings): each material is set up twice a frame, for the screen and
    for her reflection. A soul that changes a material's colour or light must
    not leave a twin of it that should stay as it was.
  - Fewer kinds of material: each kind is a program to compile, twice, the
    first time it is drawn (a phone's first try-on waits for it). `phys` without
    a physical option gives the standard material, which draws the same.
  - WebKit is slower than Chrome here. Time it there too, twice: the first run
    compiles, the second reads the system's cache.
  - A texture painted as it goes (the caterpillar's leaf) works out what never
    changes once, and only the rest when it does.
- **`taperedTube` was inside out** until 2026-12-10 (its triangles wound the
  wrong way): nine older pieces had been showing their far side. A new tube
  needs no `DoubleSide`.
- **The plinth's reflection is a mirror of its whole face** (Chi,
  2026-12-08: 真實鏡面, then 整個台面當鏡子). Her reflection is drawn by
  a camera mirrored about the floor and orbited about the point below her
  (so she is seen from below, not flipped flat), and pressed from the
  plinth's back rim to its front rim: all of her, at any zoom, hidden where
  she stands in front of it. A gap under her, or a squashed smudge, are
  the two looks Chi turned down. It is kept inside the face's ellipse
  (Chi, 2026-12-09: 應該只限定反射在舞台上), which ShopStage measures
  against the stand, never against the canvas's on-screen rect: the canvas
  rises from scale 0.94 and drops in on her beam, and measured mid-rise the
  ellipse came out too high and the reflection spilled onto the sky.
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
  - The SEM fur (Chi, 2026-12-08: 上方的長長的刺，改成短的會不斷動的絨毛)
    has no threads above any more: its short fur is cilia (`LV_CILIA`,
    a power stroke and a curled recovery in waves along the C). It parts
    under a finger (`OutfitRig.touch(ray)`, from the scene's pointer
    handlers, into `LivingSkin.touch`) and stands where the scan ring
    cuts, read from the clipping plane `dressScan.ts` gives its material
    (a plane parked at ±1e5 is no ring). Both are uniforms in the skin's
    own space, carried over by the CPU once a frame.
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
- **Her reflection draws with the screen's programs** (2026-12-18). Into a
  render target three.js builds a second program for every material (no tone
  mapping, linear output): twice the programs to link for each pet, a stall
  the first time one was reflected (a quarter to a third of a second a pet in
  WebKit), and every pass switched her materials to them and back. The
  ground's target is marked as WebXR's (`isXRRenderTarget`, sRGB), which
  three.js draws exactly as the screen, so the on-screen `compileAsync`
  builds all she needs and there is no `ground.compile` any more. The
  composite in `ground.ts` takes the pass back to the light she was lit with
  (`shown`: sRGB to linear, then three.js's ACES undone, `unmapped`), so it
  is darkened, faded and tone mapped as before; faded after the tone mapping
  the obsidian floor came out lighter. A new render target that should
  share the screen's programs is made the same way; one that must stay
  linear (the evolution studio's, `formShadow.ts`) must not be.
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
  - `thumbnails.ts` renders on the device only as a fallback. A page never
    imports it: which pictures are wanted, and the pause while she is turned,
    are `lib/shop/thumbnailQueue.ts`, which fetches the renderer when it has
    to (three.js was in the shop's and the games' first load until
    2026-12-27; `tests/routeImportWeight.test.ts` holds it out). Bump
    `THUMBNAIL_VERSION` (`lib/shop/pictures.ts`) whenever a builder or the thumbnail pose changes
    (not for new ids alone: the Living Specimens left it where it was).
  - They are drawn at three times their size and brought down (`OVER` in
    `thumbnails.ts`): at their own size a coat's hairs came out as thorns.
  - The Living Specimens and the companions are rendered at 384, the rest at
    256: `--collection living`, `--collection companions`. `--ids a,b,c`
    redoes only those.
  - Her own two photos stand among them, `yumi.webp` (Standard) and
    `yumi-cosmic.webp`: what Home shows on a phone that draws no 3D
    (`lib/home/stillYumi.ts`). A change to how she looks, or to either home's
    light, has them taken again: `--ids yumi`, then bump `THUMBNAIL_VERSION`.
  - `tests/shopFinishes.test.ts` reads each piece's finish (metal, glass,
    gloss, matte) from its builder's materials, by surface area, and checks
    `lib/shop/finishes.ts` against it. A builder that changes a finish fails
    it; write the table again with
    `UPDATE_FINISHES=1 npx vitest run tests/shopFinishes.test.ts`.
- **Measuring jank**
  - The Browser pane cannot time anything. Measure a production build in a
    separate headless Chrome over CDP, A/B against production, turn about, with
    both versions' code already in the browser's cache and no other headless
    Chrome left running. `pace.ts` lowers her resolution where frames come late:
    a version that draws fewer pixels is not a faster one.
  - A stall without a long task is GPU raster.
  - Starting a Web Animation rasterises its layer at its *largest* animated
    scale, even at opacity 0. `visibility: hidden` prevents that;
    `will-change` does not.
