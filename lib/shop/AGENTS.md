# lib/shop: Yumi's shop

- **The catalogue** is `catalog.ts`; the cultural pieces are in
  `culturalCollection.ts`. `RELEASED_ITEMS` is the 333 released before
  2026-12-07. Since then (Chi: 下架，買過的照常能穿) its 72 skins are
  `RETIRED_ITEMS`: no longer sold, still known by id, worn and shown in the
  wardrobe (`browseShop` with `ownedOnly`). The sixteen Living Specimens
  (`livingSkinCollection.ts`, ids `lv-*`) are the only skins on sale, so
  `SHOP_ITEMS` was 277 on the shelves: the 261 released pieces that are not
  skins, and the sixteen (291 since 2026-12-10, below). The database half that takes the old skins off
  sale is applied only after the deploy (see the migration's header). The
  medium chest never draws a Living Specimen. The 33
  Mythic Vault pieces (`mythicCollection.ts`), Starweaver's 17 relics
  (`starweaverCollection.ts`) and Hangyumi's 24 Nightscale pieces
  (`nightscaleCollection.ts`) are not in it. They are won in the games
  (the vault's from Wordvault's premium chest, the relics by every seventh
  Starweaver word, Nightscale by every third Hangyumi word), each drawn from
  its own `reward_pool` by name, never sold (their database rows are
  `limited` and not `available`), and every lookup by id still knows them so
  they can be worn. Every piece is built in code by `lib/yumi3d/`
  (see `lib/yumi3d/AGENTS.md`).
- **Living pieces** (Chi, 2026-12-08): thirty-nine pieces that move on
  Yumi, listed with their new prices in `livingPieces.ts` (half as much
  again, rounded to three; `catalog.ts` reads them, the shop's cards show
  活/Alive in place of the collection dot). Their migration
  (`*_yumi_shop_living_pieces.sql`) is applied after the deploy: the
  database charges its own price, so a reader is never charged more than
  the page showed. The motion is `lib/yumi3d/livingPieces.ts`.
  Since 2026-12-09 (Chi: 把商店裡更多商品改成有生命的 · 只漲動得明顯的)
  every piece has some life, and fifty-five more that move plainly joined
  the table (ninety-four in all; `*_yumi_shop_living_pieces_more.sql`).
  Only those wear 活 (`movesPlainly`); the rest kept their price.
  `tests/yumiLivingPieces.test.ts` holds that a piece with motion of its
  own is priced, and one without is not.
- **Souls** (Chi, 2026-12-10: 將更多不會動沒有生命的飾品改成有靈魂有生命的飾品).
  The last 167 still pieces each have a character of their own, so nothing on
  the shelves is still. Prices in `soulPieces.ts` (`SOUL_PIECE_PRICES`, half
  as much again, rounded to three), read by `catalog.ts`; `hasSoul(id)` marks
  the card 靈 (`data-alive="soul"`), where the older living pieces wear 活.
  `*_yumi_shop_souls.sql` is applied after the deploy, like the living pieces'.
  What they do is `lib/yumi3d/souls/`.
- **Yumi's gift for the first seven days** (`lib/journey/gift.ts`, `reward_pool =
  'journey'`): in `LIMITED_ITEMS`, refused by `buy`, given only by
  `open_yumi_journey_gift()`.
- **Companions, the egg, the word locket** (`companionCollection.ts`, the same
  day: 活體夥伴系列, 會孵化的蛋, 今日單字墜子). Fourteen more on the shelves
  (`SHOP_ITEMS` is 291): twelve `pal-*`, `word-locket`, `egg-yumi`. Seven
  `hatch-*`, one for each language (the parrot since 2026-12-11), come only out of an egg: known by id, never sold, like the games'
  pieces (`reward_pool = 'egg'`).
  - **No chest ever draws one**: `yumi_shop_items.in_chest` says what a chest
    may hold. A new line that should not be won sets it false.
  - An egg's words go by threes (Chi, 2026-12-11: 孵化規則要以3進位為基準):
    3 for a reader's first, 9, 27, and 81 for every one after (`eggNeeds`,
    `private.yumi_egg_needs`: how many have hatched says which it is). The
    database counts them from the energy ledger's `save` entries and decides
    (`private.hatch_yumi_egg`); the page only asks. One egg at a time; it
    leaves the wardrobe when it hatches, until all seven have come.
  - **The first egg is a gift, to everyone** (Chi, 2026-12-28: 每個新帳號都
    送第一顆蛋 · 沒拿過蛋的舊帳號也補送): the database lays it as onboarding
    is finished (`private.give_first_egg`, a trigger on `profiles`), never
    twice, charging nothing; `yumi_eggs.gift` says how an egg came. Whoever
    was hatched on the landing page moves into it while it waits
    (`public.claim_landing_egg`, 2026-12-25). The tour's first step fills it
    (`components/tutorial/CoachWords.tsx`: six words, a tap keeps one, the
    third opens it); a reader whose tour is long over is shown the same cards
    once on Home (the `egg` tip in `PageTip.tsx`). The egg on the shelf, at
    its price, is the second. `*_first_egg_for_everyone.sql` goes in
    **before** the merge; `supabase/tests/first_egg.sql` checks it and rolls
    back.
  - **Who is inside is drawn when it is laid, and let out by thirds** (維持
    隨機，加上線索): after a third of its words the shell begins to take their
    colour (`egg.tone`), after two their voice can be heard (`egg.voice`,
    `listenToEgg`). `EGG_CLUES` and `private.yumi_egg_clue` are the same seven
    lines (`tests/yumiEgg.test.ts` compares them). The database never sends a
    clue before its time, nor the id before it has hatched.
    `ShopWallet.hatch()` in `wallet.ts`, the shelf and its states in
    `YumiShop.tsx` (`eggShelf`, `eggCard`), the hatching itself is the games'
    reveal (`RelicReveal` over `lib/starweaver/hatching.ts`). **Nothing on the
    page may say who is inside before it opens**: the answer waits in
    `unopened` until the reveal's `onHatched` (its name stood on the bar behind
    the egg while the scene loaded, 2026-12-10).
  - **The moment it can be opened** (Chi, 2026-12-20: 最後一個字飛進蛋裡 ·
    最後 3 個字才倒數 · 左下角爪印鍵加一顆會搖的小蛋 · 維持在首頁打開).
    `eggMoment.ts` compares the egg before and after each answer `tellFamily`
    takes (a full egg on opening the app is not a moment); the protected
    layout's `components/family/EggMoment.tsx` shows it: a light carrying the
    word kept flies from the cookie card into the egg in a note, the crack
    runs and lights, it knocks three times and says 可以打開了, its key
    pointing at the egg beside Yumi (`pointAtEgg`, which `EggAtHome` answers
    with knocks and a ring, on arrival too). The two words before it get a
    short 還差 N note with nothing to press. Then nothing more is said: the
    paw key carries a rocking egg until it is opened, on the homes even before
    she wears anyone. Review: `/standard-home-review?frame=1&egg=8&needed=9&next=1`
    (or `window.__eggWord()`); `tests/eggMoment.test.tsx`.
  - `*_yumi_shop_companions.sql` goes in just **before** the merge (the page
    would sell what the database does not know); `supabase/tests/companions.sql`
    checks it and rolls back. `*_yumi_shop_seventh_egg.sql` goes in just
    **after** the deploy: a page before it would not know who came out.
- **What the pieces are told** (`soulSigns.ts`, written by
  `components/shop/SoulWorldSync.tsx` on every signed-in page): the words kept
  today, in which languages (the parrot's tail) and the last of them
  (`keptToday.ts`), how far the egg has come, and
  the weather, only where the reader has already let the shop use it. It
  reads the outfit this device remembers (`useKeptOutfit`) and asks the server
  for nothing. In the shop the sky she stands under is hers (`tellSky`), and
  the real weather read meanwhile waits behind it; the day's words start again
  at midnight with the app left open. Learning only ever adds life: a day without words is an
  ordinary day, never a sad one.
- **What Yumi's little ones remember** (Chi, 2026-12-10: 會長大、記得你 ·
  專屬友誼). `family.ts` holds who lives with her and since when, the
  friendships found, the egg, and what has been said already; every answer of
  the shop's database goes through `tellFamily`, and the device keeps a copy
  (`exchange-notes:yumi-family`, forgotten on sign-out) so that the first
  frame shows them as big as they are.
  - **They only ever grow.** Five forms at 9, 33, 99 and 333 words
    (`growth.ts`; Chi, 2026-12-12: 寶寶 → 少年 → 成年 → 完全體 → 究極體,
    each a new look like a Digimon's, one path each), counted by the
    database from the ledger's `save` entries since each came: deleting a
    word makes nobody smaller, and a day away costs nothing. The stages are
    the page's arithmetic; the database only counts words. **Reviewing feeds
    them too** (Chi, 2026-12-28: 複習也讓寵物長大): the database also counts
    the words answered in review since each came (`reviewed`), and three of
    those are one word more (`growthOf`, `REVIEWS_A_WORD`). A size is always
    counted from `growthOf`, never from `words` alone. An egg still counts
    kept words only. What each form
    looks like is `lib/yumi3d/forms/`. What each form is called is
    `formNames.ts` (the preview sheet's names, in seven languages; the first
    form is the shop's piece): the close-up is titled by it, shows the five
    forms as steps with the next as a shadow, and the bubble its words come
    out in has its form's shape (`components/family/PetBubble.tsx`, fed by
    `watchPetSaying` in `petSpeech.ts`). `tests/petFormsCloseUp.test.tsx`.
  - A friendship is found by seeing it (`metFriends`, in the shop's trials
    too), kept here at once and sent when it can be (`meet_yumi_friends`).
    What the device knows and what the account knows are put together, never
    one over the other. It is worth no cookies.
  - News (`familyNews`: it grew, day 7, 33, 100, a year) is told once a
    device, one at a time, and nothing that happened before this device knew
    them is news.
  - The word a companion says is `companionWords.ts`: one that is due, saved
    as an ordinary review. Forgotten, it is never sad.
  - **Its words grow with it** (Chi, 2026-12-11: 成長後說的單字越來越難，但一
    開始就要有些難度). The reader's own words are ranked by their own trouble
    with them (`hardness`: lapses, share got wrong, length) and a companion
    passes over the easiest quarter small, half grown, three quarters at its
    biggest (`PASSED_OVER`). Every third word, and whenever none of the
    reader's own is waiting, it brings one from the built-in dictionary,
    every line of which was marked A1–C1 by hand
    (`lib/vocabulary/coreLexiconLevels.ts`, server-only; a new dictionary
    line needs its digit): A2–B1 small, B1–B2 grown, B2 at its biggest
    (`petWordLevels.ts`), through `/api/companion-words`
    (`companionNewWords.ts`). Kept with one key, through createEntry like
    any save, so it counts toward its growing.
  - **What each keeps** (`petWords.ts`, on the device, forgotten on
    sign-out, no database): words not remembered, asked first the next
    visit (`HOLD_MS`); today's wish, one word a day seeded by the day and
    its id (the same on every phone); and its diary. Shown by
    `components/family/PetWords.tsx` on the close-up: the word it is asking
    first and never pushed out of sight, the wish one row under it, the
    diary a book over the close-up (a page a day, paws and stars stamped, a
    line from it, a word heard or asked again), levels said in plain words
    (`LevelLabel`), and a word kept moving the growth count at once (Chi,
    2026-12-11: A · C · D).
  - **Everything said on the close-up is in its own voice** (Chi approved
    the audition the same day): `sayAsPet`/`petSpoken` in `petSpeech.ts`,
    its call only before a word said anew, its body on every syllable
    (`speakPiece`), awake and looking at the reader while a word waits
    (`attendPiece` → the soul's `attending`), a hop when a word comes back,
    and a word not remembered flying into it (`TuckedWord`).
  - **Its mouth says what it says** (Chi, 2026-12-20: 對準真實聲音＋依字母換
    嘴型 · 用身體別的部分跟著念): `petMouth.ts` cuts the text into syllables,
    each in its vowel's shape (closed for m, b, p; open, round, wide), and
    lays them over the voice as the engine reports it (`onSound` from
    `playSpoken`: the first word boundary is when the sound begins, or
    ONSET_MS after `start`; each boundary puts it back on its word; `end`
    shuts it), learning each language's pace from the words it finishes.
    The call's mouth comes from its own score (`petCallNotes`). The soul
    turns each syllable into `f.mouth`/`f.shape` (`Mouth.say`, a beak's
    `beakOpen`); the jellyfish's bell, the jar's lights and the fawn's ears
    and nose speak for those with no mouth (the fawn's face is never
    changed). Measure all of them with a recorder, not by eye: a mouth on a
    card is a few pixels.
  - **The close-up's proportions are the stylesheet's** (Chi: 把 UI 比例做
    好): `--panel-need` (in rem, so the font-size preference counts) gives
    the panel its room first, the creature is centred in what is left
    (`--piece-y`, `--piece-r`), and the camera reads those through a probe,
    never a second sum in TypeScript. What hides on a short screen is a
    container query in rem on the close-up, which sees the reader's size of
    type where a media query cannot.
  - `*_yumi_growing_companions.sql` goes in just **before** the merge;
    `supabase/tests/growing_companions.sql` checks it and rolls back.
  - `family.ts`, `growth.ts` and `pictures.ts` are on the homes' first
    render: no three.js and no database client in them.
- **A constellation for each little one** (Chi, 2027-01-01: 每種寵物有自己的星座，
  可以收集). `constellations.ts`: the stars of each and the lines between them, in
  a square from -1 to 1. One is found by learning the seventh move (`STARS_AT`),
  which the bond kept in `petCare.ts` already says, so it needs no database and
  is the same on every phone. A new little one needs its own, or
  `tests/petShows.test.ts` fails.
- **What reviewing pays** (Chi, 2026-12-28: 每答一個字都有能量，忘記也有 ·
  做完整輪再加碼; `*_review_pays.sql`, `supabase/tests/review_pays.sql`).
  Three capsules for every word answered, remembered or not, once a day a
  word (`word:<day>:<item>` in the ledger); a finished round adds three for
  every three words it paid for; at most 333 a day from reviewing. The grade
  itself never depends on it: what the credit could not write is not a
  failed review. The page is told what each answer paid (`gradeCard`:
  `energy` 3, 0 once the day is full, null for a word answered already
  today; `bonus` on a round's last card) and **never works it out**. The
  review page says it itself (`components/review/ReviewEarned.tsx`), so the
  reward card waits: `tellReviewEnergyHere()` in `energy.ts` holds it, and
  what was shown is left out of it. Both homes carry the key to today's cards
  (`ReviewKey` in `YumiRingOverlay.tsx`, `reviewKey` in `CommandDeck.tsx`).
  A saved word played in a game is a word reviewed and pays the same three
  (`paid.review`, `*_games_deal_own_words.sql`), beside what the game pays and
  outside its 333; the game shows it, so its ledger row is written as told.
  So is a letter capsule answered at her mouth (Chi, 2026-12-30: 餵食就是複習):
  one of the day's 333, said there (`components/pet/CapsuleQuestion.tsx`).
- **Ids are permanent.** Ownership, the worn outfit and the database's price
  list are all stored by id. Names are display text, never keys.
- **The database charges, not the client.** Prices live in
  `public.yumi_shop_items`, and the purchase function
  (`private.buy_yumi_item`) reads them from there. Adding a piece or changing
  a price therefore needs a migration that upserts rows, as well as the
  catalogue change. Follow `supabase/migrations/README.md`.
- **`tests/yumiShopCatalog.test.ts` checks the two agree.**
  - It only reads migrations whose filename matches `*_yumi_shop*.sql`.
  - It only parses rows written as `('<id>', '<slot>', <price>)`.
  - A migration that doesn't follow both is invisible to it, and the test
    then reports a mismatch that looks like the catalogue's fault.
- **Every price is a multiple of three**, because Yumi counts on three fingers
  a hand (Chi, 2026-10-17). The same test enforces it.
- **The same test also requires:**
  - a picture for every piece in `public/shop-thumbs/`;
  - a builder for every piece (`buildableIds()`);
  - a name in all five interface languages, with the Chinese one in
    Traditional characters.
- **The way in** (Chi, 2026-11-12; made smoother the same day):
  - `components/shop/HoloEntrance.tsx` is a soft-light holographic scan, about 1.2 s.
    - The veil slides down while the blueprint inside it slides up by the same amount. Only the soft edge sweeps; the outlines (one SVG of the parts marked `data-holo-frame`) stand still.
    - It is rendered with the page, and the sweep waits for hydration (`data-go`).
  - `ShopStage` builds Yumi's scene only after the scan (`holdScene`), then beams her down; `StationDock`'s `landing` prop pulses the pad.
  - A tap, a scroll or a key ends the scan. It never shows under reduced motion; `?entrance=0` on the review screen leaves it out.
  - Keep it to transforms and opacity on a few layers, with no filter, backdrop-filter or blur.
  - Don't bring back the old rise: when it came back on at the scan's end, it played a second time (the flash).
- **Browsing** (Chi, 2026-12-07: 一條導航, 常駐快篩列, 依質感和光澤篩, 名稱搜
  尋, 記住篩選＋即時預覽):
  - One bar: departments with their counts, search, filters. Under it, a
    quick row: shop or wardrobe, affordable, not owned, new, the
    collections, the six colours.
  - `filters.ts`: price bands are cut from the prices in view
    (`priceBandsFor`: quartiles, plus a band above a jump in price, so the
    Living Specimens have their own). Texture is the living family; finish
    is `finishes.ts` (generated, see `lib/yumi3d/AGENTS.md`). The search
    (`matchesQuery`) reads all seven names and a skin's texture, ignoring
    case, accents and simplified characters.
  - `rememberedView.ts` keeps the department, collection, wardrobe and
    filters on the device (never the search). A test that renders the shop
    calls `forgetShopView()` first.
  - A piece tried on comes on under a scan ring, exactly where the ring
    passes (`lib/yumi3d/dressScan.ts`; Chi, 2026-12-07), and the plinth's
    water rings run over its whole face (`ground.ts`). See
    `lib/yumi3d/AGENTS.md`.
  - **The cards play** (Chi, 2026-12-10: 商品卡自己動): once the page has come
    to rest, the whole card nearest the middle does what its piece does for
    three seconds, then a few round it, one at a time; a mouse over a card
    plays that one (`components/shop/LiveCards.tsx` chooses,
    `lib/yumi3d/liveCard.ts` draws). Nothing plays while the reader scrolls,
    turns Yumi, has just tapped a card or has a sheet open, nor under reduced
    motion; a phone that draws it slowly is left alone for the visit. A card
    needs `data-live-card`, and its picture `data-card-picture`.
  - The friends' key under the egg's shelf opens the album
    (`components/family/FriendsAlbum.tsx`): shadows until they are found.
  - Review: `/yumi-shop-review?entrance=0`, with `&egg=20&hatched=2` for an
    egg's states and `&wear=pal-fox,bagel` for an outfit already on.
  - A long press on a card, or the compare key, stands two of her side by
    side (`ShopStage`'s `compare`). The stand takes the light of the skin she
    wears (`light`), in CSS only, with the scan line the one thing that
    moves.
- **The shop's scroll** (Chi, 2026-12-15: 目前很卡，像是主頁商店頁). In
  WebKit, an iPhone's engine, a flick went at fourteen frames a second:
  - A shelf with `content-visibility: auto` was laid out as it came in, all of
    it in one frame. `components/shop/useLaidShelves.ts` lays them out a few
    at a time from the moment there are pieces, behind the doors, and never while
    somebody scrolls. It only asks where a shelf's first piece is: made visible
    for good (`data-laid`, until 2027-01-01) they were all the browser's to
    carry at every scroll. Measure the day's second visit too, with
    `exchange-notes:shop-doors-day` already today's: its way in is the short one.
  - A sealed piece's outline was a CSS filter over its picture, dozens at
    once. They are pictures of their own now, `public/shop-thumbs/sealed/`,
    from `sealedPicture(id, night)`, written by
    `UPDATE_SEALED=1 npx vitest run tests/shopSealedPictures.test.ts` whenever
    a sealed piece is added or its picture drawn again. Never a filter on a
    shelf.
  - What a flick goes past is simply there (`isFlying` in `scrollQuiet.ts`,
    `data-revealed="flown"`): no reveal and no fade-in is played for it.
- **The shop is drawn by parts** (Chi, 2027-01-01: 檢查卡頓的原因). The shop is
  one component with a good deal of state, and each change of it drew its two
  hundred cards again, in one task: the doors being over is such a change, and
  the finger that begins to scroll is what ends them. A card is a component of
  its own (`ShopCard.tsx`, `ShopCard` and `SealedCard`) that is drawn again only
  when what it shows changes: give it values, never a function or an object made
  while the shop is drawn; what it does when touched is `CardActs`, one object
  for as long as the shop is open. The doors measure only the pieces of the
  shelves on the screen (`piecesInSight`, `BoutiqueEntrance.tsx`): asking where a
  piece of another is lays that shelf out on the spot, and seventeen at a stroke
  held them for seven tenths of a second on a slow phone. `tests/shopBoutiqueEntrance.test.tsx`.
