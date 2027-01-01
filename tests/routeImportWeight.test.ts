import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/* =========================================================
   What a tab has to parse before it can show anything

   ── Why this is a test and not a note ──────────────────────────────────

   Tapping a tab in this app felt slow, and the reason was not the tab. It
   was what the tab's module graph dragged in with it. Measured on
   2026-09-24 by walking static imports from each entry point — following
   neither `import type`, which carries no runtime cost, nor `import()`,
   which is a chunk boundary:

     /vocabulary   162 files  1075 KB
     /home         157 files  1115 KB
     /discover      72 files   518 KB
     /profile       79 files   514 KB
     /messages      27 files   210 KB

   Sixteen of those files, and a hundred and twenty kilobytes, were the
   camera — reachable from the word list because the search bar has a camera
   key, and from the home screen because the Cosmic console has the same
   one. A viewfinder that does not exist until somebody taps a button was
   being parsed by the two screens a reader opens most.

   It is loaded on the tap now (see components/lexicon/LexiconImageMenu),
   and this file is what stops it coming back. Not a byte budget, which
   would drift and be silenced: a named thing that must not be on a named
   path, which is a sentence somebody can argue with.
   ========================================================= */

const ROOT = resolve(__dirname, "..");
const EXTENSIONS = [".tsx", ".ts", ".jsx", ".js"];

function resolveLocal(specifier: string, fromFile: string) {
  let base: string;
  if (specifier.startsWith("@/")) base = join(ROOT, specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(fromFile), specifier);
  else return null;

  for (const extension of ["", ...EXTENSIONS]) {
    const candidate = base + extension;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  for (const extension of EXTENSIONS) {
    const candidate = join(base, `index${extension}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/** Static imports only: `import type` is erased and `import()` is a chunk. */
function staticImports(source: string) {
  const specifiers: string[] = [];
  const named = /(?:^|\n)\s*import\s+(?!type\s)([\s\S]*?)\s*from\s*["']([^"']+)["']/g;
  let match: RegExpExecArray | null;

  while ((match = named.exec(source))) {
    if (/^\s*\{\s*type\s/.test(match[1]) && !/,/.test(match[1])) continue;
    specifiers.push(match[2]);
  }

  const bare = /(?:^|\n)\s*import\s+["']([^"']+)["']/g;
  while ((match = bare.exec(source))) specifiers.push(match[1]);

  return specifiers;
}

function graphFrom(entry: string) {
  const files = new Set<string>();
  const queue = [join(ROOT, entry)];

  while (queue.length) {
    const file = queue.pop()!;
    if (files.has(file)) continue;
    files.add(file);

    for (const specifier of staticImports(readFileSync(file, "utf8"))) {
      const local = resolveLocal(specifier, file);
      if (local && !files.has(local)) queue.push(local);
    }
  }

  return new Set([...files].map((file) => relative(ROOT, file)));
}

const TABS = {
  vocabulary: "app/(protected)/vocabulary/page.tsx",
  home: "app/(protected)/home/page.tsx",
} as const;

describe("what the heaviest tabs drag in with them", () => {
  it.each(Object.entries(TABS))(
    "keeps the camera off %s's first render",
    (_tab, entry) => {
      expect(graphFrom(entry)).not.toContain("components/camera/TargetCamera.tsx");
    },
  );

  /*
   * Eight files of headroom over what these graphs measure today — 150 and
   * 145 — which is deliberately not much. The camera was twelve, so a
   * regression that size fails here rather than being absorbed into a
   * generous budget and noticed a year later.
   *
   * This number is meant to be raised by hand, with a sentence about what
   * was added and why it belongs on a tab's first render. That is the whole
   * point of it: a ceiling nobody ever has to think about is a ceiling that
   * measures nothing.
   *
   * Raised: home 153 → 154 (2026-10-01) for lib/pwa/reloadHolds.ts, a
   * dependency-free file the voice key needs so the app does not reload onto
   * a new build while the microphone is live. It has to be on the path of
   * anything that can listen, and home's search can.
   * Raised home 154 → 156 (2026-10-04) for two dependency-free guards:
   * shared scroll-style ownership and translation compare/merge. Both protect
   * the first-render home/search state; push cleanup remains dynamically loaded.
   * Raised home 156 → 161 and vocabulary 158 → 159 (2026-10-09): the
   * home mode switch adds its visible control and CSS, the Cosmic canvas host
   * and CSS, and a dependency-free timing helper used by the shared mode
   * provider (the eclipse that first carried these is now the veil in
   * HomeModeTransitionScene, the same count). These belong on the initial
   * shell; the WebGL engine must still stay behind import(), which is
   * asserted separately below.
   * Raised home 161 → 165 (2026-10-09): the corner star is part of the
   * Standard home's first frame now rather than of the lazily loaded cookie
   * field, so it is never missing (Chi: "星星icon按鈕應該一直都存在"). Its
   * component and CSS, the request channel to the field, and the field's
   * five-language copy file it takes its label from — none with imports of
   * their own beyond what home already loads.
   * Raised home 165 → 168 (2026-10-11): voice translation. The microphone's
   * level ring and caption (component and CSS), the one fetch that turns a
   * recording into text, and Yumi's reading of a sentence under its
   * translation. All four render from home's own search field, none imports
   * anything home does not already load.
   * Raised home 168 → 171 and vocabulary 159 → 160 (2026-10-11): only
   * Traditional Chinese (Chi: "只能有繁體中文"). Every query is tidied to
   * Traditional where it is normalised (lib/lexicon/normalize.ts), which
   * brings the character table, its word list and the tidy step into home;
   * vocabulary already had the table. Data and pure functions, no imports
   * beyond each other.
   * Raised home 171 → 172 and vocabulary 160 → 161 (2026-10-12): the copy
   * and share of a saved word moved out of the copy key into one file
   * (lib/vocabulary/share.ts), so the share key can say it copied and stop
   * overwriting the clipboard when the share sheet is closed. Both tabs
   * already rendered the copy key; the file imports nothing but a type.
   * Raised home 172 → 173 (2026-10-12): the Yumi shop. Both homes put on
   * what Yumi was bought (lib/shop/wornOutfit.ts) before her first frame, so
   * she never changes clothes in front of the reader. The file imports React
   * and a type; the catalogue, the 3D pieces and the database client all
   * stay behind import().
   * Raised home 173 → 176 (2026-10-12): the shop's key in Home's top corner
   * (Chi: "在主頁的右上角加入一個商城icon") — its component and CSS, and the
   * scroll tuck it shares with the mode switch, moved out of the switch into
   * hooks/home/useTuckOnScroll.ts. None imports anything home does not load.
   * Raised home 176 → 177 and vocabulary 161 → 162 (2026-10-13): energy
   * cookies from saving and reviewing (Chi). Saving a word now tells the
   * cookie-landing card to look (lib/shop/energy.ts: two event names and a
   * constant, no imports). The card itself and the ledger query load with
   * the app's layout, not with either tab.
   * Raised home 177 → 179 (2026-10-15): one Yumi (Chi). Both homes hold her
   * place with components/yumi3d/YumiLoading — a component and its
   * stylesheet, importing nothing else — instead of the old flat mark. The
   * mark is still loaded by home's other Yumi drawings, so the two files
   * are net.
   * Raised home 179 → 180 (2026-10-16): the precision dial (Chi: "可以，
   * debug，合併上線"). components/home/yumi/PrecisionDial and its own
   * stylesheet replace LiquidRingButton, which styled itself from the
   * overlay's CSS — two files for one. It imports React and nothing else.
   * Raised home 180 → 181 (2026-10-19): Yumi hellos (Chi's hello brief: a
   * word "from saved cards or a new lookup"). A looked-up word's "Send with
   * Yumi" hands the word to the editor through lib/hello/draft.ts — the
   * lookup-to-sides conversion and a sessionStorage write, importing only
   * the language table home already loads. The editor, the 3D picture and
   * the share image all stay on their own route.
   * Raised vocabulary 162 → 165 (2026-10-24): each word's status in its own
   * colour with a ring for how far it is from mastered (Chi chose it from
   * the audit). components/vocabulary/MasteryRing, its stylesheet, and
   * lib/vocabulary/mastery.ts, the pure function both the ring and its test
   * read; none imports anything but React's types and a type.
   * Raised home 181 → 183 (2026-10-25): Hangyumi's key beside the shop's
   * (Chi: a minimal line icon next to the shop). components/home/
   * HomeHangyumiKey and components/hangyumi/HangyumiGlyph, an SVG with no
   * imports; the key shares the shop key's stylesheet and scroll tuck. The
   * game, its 3D studio and the word service stay on /hangyumi.
   * Raised home 183 → 184 and vocabulary 165 → 166 (2026-11-12): the sea
   * that listens (Chi: "非常液態，並隨著收音改變液態波動"). The microphone's
   * meter, which both tabs' search can open, writes the voice's level and
   * its low and high bands each frame into lib/voice/signal.ts, a file with
   * no imports. The sea itself, its shader and its Cosmic read load behind
   * import() from each surface.
   * Raised home 184 → 186 (2026-11-12): the Cosmic home as the obsidian
   * bridge (Chi). Two files with no imports, lib/cosmic/homeArrival.ts (the
   * one flag that tells the first home of a runtime, which wakes in full,
   * from the ones after it) and lib/cosmic/disclosure.ts (the signal that
   * keeps the home's orbit of six and the star core's rail from both being
   * open), and the notes panel's own stylesheet in place of its utility
   * classes. hooks/useInView.ts left the graph with the old deck's stars.
   * Raised vocabulary 166 → 170 (2026-11-12): the way into Yumi's features
   * (Chi: Yumi 領航, and Daily Focus as 任務 HUD). lib/motion/
   * featureFlight.ts, which flies the key that was tapped to its page's
   * title, imports nothing; components/features/FeatureMark and its
   * stylesheet are the mark it lands on (the halo now takes its glyphs
   * from there); Daily Focus's own stylesheet replaces its utility classes.
   * Raised vocabulary 170 → 171 and home 186 → 187 (2026-11-12): Yumi
   * Pocket Lookup's share extension saves words on the server, and the row
   * a new word becomes is now built in one place for both doors
   * (lib/vocabulary/entryRow.ts, imported by createEntry.ts, which both tabs
   * already load). Types only, and the function moved out of createEntry.
   * Raised vocabulary 171 → 173 (2026-11-12): the library's dictation
   * answers the voice (Chi: 發聲時收音動畫並沒反應). Its key is now the
   * home field's microphone, components/lexicon/VoiceCapture and its
   * stylesheet, whose ring swells with the voice; it imports only React,
   * the icons and the translation hook the tab already loads.
   * Raised home 187 → 188 (2026-11-13): the tour's third edition (Chi:
   * 重新更新實際教學介紹) says the iPhone's widget and share sheet only
   * inside the iPhone app, and asks lib/pocket/device.ts, which imports
   * nothing, whether it is there.
   * Raised home 188 → 192 (2026-11-13): a first reader's feedback (Chi chose
   * each fix). lib/spokenWords.ts lights the word being said and says a
   * sentence one word at a time — it imports only lib/speech.ts, which home
   * already loads. lib/lexicon/themeWords.ts, today's theme under the empty
   * search (ten themes of eight words in five languages, about 6 KB, built
   * in so they cost no AI and show with no signal), imports a type; and
   * components/lexicon/ThemeWords draws them on home's first paint, from
   * hooks and contexts the field already uses. hooks/home/useRiseClearOfCoach
   * lifts Yumi clear of the tour's card at the foot; it imports React only.
   * Raised vocabulary 173 → 175 and home 192 → 194 (2026-11-14): every
   * speaker in the app lights the word it is saying (Chi: 念到哪亮到哪).
   * Two files each: components/speech/Spoken.tsx, the one play key, lit text
   * and word-by-word switch every speaker shares, and the one file it reaches
   * that the tab did not load already — lib/spokenWords.ts, which imports
   * only lib/speech.ts, or hooks/useCosmicMode.ts, which imports only React.
   * Raised vocabulary 175 → 177 (2026-11-15): the library wears the page
   * title every page does (Chi: 單字庫加標題). components/foundation/layout/
   * PageTitle, which imports only React, next/link and the icons, and
   * lib/motion/pageArrival.ts, whose decodeElement runs the title's letters
   * into place; it imports nothing.
   * Raised vocabulary 177 → 182 and home 194 → 199 (2026-11-16): Japanese
   * and Korean (Chi: 七種語言). Every lit text draws furigana over Japanese
   * kanji, and every word card prints Korean romanization and IPA, so the
   * shared speaker file reaches components/speech/Furigana.tsx and the four
   * small files it needs — lib/japanese/kana.ts, lib/korean/romanize.ts,
   * lib/pronunciation/localReadings.ts and lib/preferences/readingDisplay.ts
   * — none of which imports anything outside them. Kept off pinyin-pro on
   * purpose (lib/pronunciation/index.ts stays behind useLocalPhonetics).
   *
   * Raised vocabulary 182 → 183 and home 199 → 200 (2026-11-27): the
   * microphone's audio session (Chi: Allow 了還是不能收音). Both search
   * fields record, and on an iPhone a recording must ask for the record
   * session in the tap, before the interface's ticks or a speaker can have
   * left it with no input; the one owner of that session,
   * lib/audio/session.ts, imports nothing, and lib/speech.ts and the sounds
   * already on both graphs now go through it.
   *
   * Raised vocabulary 183 → 193 (2026-11-28): the library's own Yumi and
   * its stones (Chi: 把yumi換成自己的yumi; 像石頭般從四面八方到定位). Her 3D
   * figure stands in the flat mark's shell — components/vocabulary/pet/
   * YumiOwnFigure, components/yumi3d/Yumi3DFigure and YumiLoading with their
   * stylesheets, lib/shop/wornOutfit.ts (what she wears) and
   * lib/yumi3d/prepareWhenIdle.ts; the scene, three.js and her pieces stay
   * behind import(), as asserted above. The arrival is components/motion/
   * StoneStage, lib/motion/stoneArrival.ts (pure physics and a canvas) and
   * lib/discover/newsWindDay.ts (the day); its director loads behind
   * next/dynamic. (The book replaced the stones on 2026-12-01; their files
   * were deleted on 2026-12-14.)
   *
   * Raised home 200 → 201 (2026-11-28): Word Yumi's light entry on both
   * homes (Chi: 一般：Yumi 旁提示列；Cosmic：字庫房間旁小鍵). Its mark,
   * components/vocabulary/WordYumiGlyph.tsx, is an SVG that imports
   * nothing; the sculpture and three.js stay behind the library's
   * next/dynamic, so the homes build no renderer for it.
   *
   * Raised vocabulary 193 → 194 (2026-11-29): the library's own key now
   * opens Word Yumi and wears her mark (Chi: star map 可以刪掉). The same
   * WordYumiGlyph, which imports nothing; the star chart it replaced was
   * behind next/dynamic, and so is Word Yumi.
   *
   * Raised home 201 → 202 (2026-11-29, later): Word Yumi is Cosmic's alone
   * and its one way in is the Cosmic home's top-right key (Chi: 只保留 cosmic
   * 模式下的 word yumi，按鈕改到最右上角). components/home/HomeWordYumiKey
   * imports the same glyph and the shop key's own sheet; the library's key
   * and the orbit's went, which leaves the library's graph lighter.
   *
   * Raised home 202 → 204 (2026-11-30): the tour's bookmark raises an
   * HtmlMarker flag so Cosmic's deck name can give it its corner without a
   * :has() on <html> (components/tutorial/TutorialCoach.tsx): HtmlMarker and its InlineScript.
   *
   * Raised home 204 → 205 (2026-11-30): keys that act out their word
   * (lib/motion/keyActs.ts). Home's save key spells its label with
   * components/motion/ActText, which imports nothing.
   *
   * Raised home 205 → 206 (2026-12-04): Yumi's mark draws its moving eye
   * as layers the compositor moves (components/ui/MarkEyeLayers.tsx, which
   * imports only React), so an idle page no longer repaints the mark every
   * frame.
   *
   * Raised home 206 → 207 (2026-12-07): the homes' floor is endless water
   * (Chi: 透視無邊地面). A key tapped starts a ring and the keys float on the
   * rings, so the Cosmic deck and its Yumi import lib/home/floorRipple.ts,
   * which imports nothing; the water itself is in the scene, behind import().
   *
   * Raised home 207 → 208 (2026-12-11): what Yumi's little ones remember
   * (Chi: 會長大、記得你). The homes draw them as big as they are from the
   * first frame, so lib/shop/wornOutfit.ts reads lib/shop/family.ts and
   * growth.ts with her outfit: small, and neither imports three.js or the
   * database client. Their close-up, their notes, the egg and the album
   * (components/family) are behind lazy().
   *
   * Raised home 208 → 209 (2026-12-11, later): her scene's code and what is
   * built with it are two tasks now, not one long stop (Chi: 打開 App 不再定格).
   * Both homes ask for her through lib/yumi3d/prepareWhenIdle.ts, which
   * imports nothing; the library had it already.
   *
   * Raised home 209 → 212 (2026-12-15): what makes Home smooth and what makes
   * a pet wait. Its skins are fetched by name before the scene's own code has
   * come (lib/yumi3d/skin/baked.ts and its table of 3 KB, no three.js in
   * either), and a tap on one that is ready to evolve asks for that first
   * (components/family/evolveCall.ts, which imports nothing).
   *
   * Raised vocabulary 194 → 196 (2026-12-18): Japanese and Chinese titles
   * break between phrases (components/foundation/text/Phrased.tsx over
   * lib/i18n/phrases.ts, pure functions with no imports), worn by
   * PageTitle and the Daily Focus card.
   *
   * Raised vocabulary 196 → 199 and home 212 → 215 (2026-12-18): the words
   * part of the 2026-12-17 audit. The library keeps the device's copy when
   * an expired token cannot be refreshed offline, which needs to know whose
   * device it is (lib/supabase/deviceUser.ts, over the client both tabs had
   * already); the due count reads the clock once a minute
   * (hooks/useMinuteTick.ts, React only); and the detector tells Japanese
   * kanji from Chinese by the forms only Japan writes
   * (lib/japanese/traditional.ts, which imports nothing).
   *
   * Raised home 215 → 217 (2026-12-18): at most three of her little ones
   * beside her, the rest at home (Chi: 身邊最多 3 隻，其他在家). The homes
   * choose them with her outfit (lib/shop/besideHer.ts), so the scene is
   * never handed the others to build; it reads which pieces are little ones
   * from lib/shop/companionCollection.ts, a table that imports only types.
   * The key and the sheet to choose them are behind lazy().
   *
   * Raised home 217 → 218 (2026-12-20): the moment an egg can be opened
   * (Chi: 最後一個字飛進蛋裡 · 最後 3 個字才倒數 · 左下角爪印鍵加一顆會搖的小蛋).
   * The family store tells lib/shop/eggMoment.ts how the egg moved with every
   * answer, and the paw key reads it for its rocking egg; it imports React
   * and a type only. The note itself is the protected layout's.
   *
   * Raised vocabulary 199 → 201 and home 218 → 222 (2026-12-21): four files
   * of a few lines each. lib/review/away.ts hears "last opened" from the row
   * both tabs read anyway; lib/ai/regionClient.ts says whether AI is off
   * where the reader is; home's trial and lookup count a step
   * (lib/analytics/funnel.ts, lib/http/sendAndForget.ts). None imports
   * anything heavier than React; the notes themselves (components/stay) are
   * the protected layout's, behind lazy().
   *
   * Raised vocabulary 201 → 203 and home 222 → 224 (2026-12-27): two files
   * that import nothing. lib/review/today.ts is what "due today" means now
   * (all there is to review, and ten new words a day; Chi: 新字每天最多 10 個),
   * which both tabs count; lib/supabase/allRows.ts is the paged read that was
   * written out inside the library's repository, shared with the review page.
   *
   * Raised home 224 → 225 (2026-12-28): lib/yumi3d/realism/kept.ts, which
   * imports nothing. It opens the device's own store of coats already worked
   * out as soon as the page knows what she wears; asked only once her scene's
   * code was here, it answered after the whole home had opened, and her pets
   * were seen that much later.
   *
   * Raised vocabulary 203 → 204 (2026-12-28): lib/vocabulary/starterWords.ts,
   * which imports nothing. The first word a new library offers was written
   * out in FirstWordCard; it is in one table now with the cards the tour
   * hands a new reader.
   *
   * Raised vocabulary 204 → 205 and home 225 → 226 (2026-12-29):
   * lib/review/schedule.ts, sums that import nothing (Chi: 沒訊號也能複習).
   * An answer waiting to be sent gives the library's row on this phone its
   * new place, and both tabs read the library with what is waiting laid
   * over it (applyPending).
   *
   * Raised vocabulary 205 → 206 (2026-12-30): the clock that asks for the
   * examples kept words lack once the library has been open a while (Chi: AI
   * 有空時，替沒有例句的字補上例句). hooks/useVocabularyExampleFill.ts belongs to
   * the library's provider and brings nothing with it; which words lack one
   * and how they are asked for (lib/vocabulary/askForExamples.ts) come behind
   * import(), ten seconds later.
   *
   * Raised vocabulary 206 → 210 and home 226 → 229 (2026-12-30, later):
   * feeding her is reviewing (Chi: 餵食就是複習 · 嘴邊先問一次). Which words are
   * capsules is worked out from what is due (lib/pet/capsules.ts, sums over
   * lib/review/today.ts, and hooks/pet/useCapsules.ts), so the capsules are
   * there with the words themselves; and components/pet/useCapsuleQuestion.tsx
   * takes the one she is given. The card she asks on, its review and its
   * speakers come behind import(), in a quiet moment. The library also says
   * that a word was fed (lib/home/homeMoments.ts, no imports), as Home did.
   *
   * Raised vocabulary 210 → 211 and home 229 → 230 (2026-12-31):
   * lib/review/quickSort.ts, sums over lib/review/today.ts (Chi: 快速分類). A
   * word sorted a moment ago is waiting to be sent, and both tabs read the
   * library with what is waiting laid over it (applyPending). The page it is
   * sorted on, and saving one (lib/review/saveSort.ts), are not here.
   *
   * Raised home 230 → 231 (2026-12-31): lib/shop/petCare.ts, what each of her
   * little ones is called and how close the two are (Chi: 幫牠取名字 · 默契). It
   * imports nothing that was not here, and is told with the family's answer,
   * so nobody is first called by another name. Everything done for them comes
   * behind import(): the test below.
   *
   * Raised home 231 → 240 (2027-01-01): today's story and the quick sort under
   * the review key (Chi: 做首頁的快速分類和今日故事). components/home/TodaysWays
   * and its stylesheet, hooks/home/useTodaysWays.ts, and what says whether
   * there is a story to offer: which of today's words it would be made of
   * (lib/story/pick.ts and types.ts, over lib/review/getTodaysReview.ts and
   * hardness.ts, so that Home and the story's own page count the same), and
   * the one this phone has (lib/story/todaysStory.ts, row.ts). Sums and one
   * read of the device's storage, about 20 KB with their comments. They come
   * with the page because the card they stand in is measured as it appears: a
   * moment later, she would be seen to move up for them. Both pages
   * themselves stay on their own routes.
   */
  it.each([
    ["vocabulary", TABS.vocabulary, 211],
    ["home", TABS.home, 240],
  ] as const)(
    "keeps %s's static graph inside its ceiling",
    (_tab, entry, ceiling) => {
      expect(graphFrom(entry).size).toBeLessThan(ceiling);
    },
  );

  it("keeps looking after the little ones out of Home's first load", () => {
    const graph = graphFrom(TABS.home);
    for (const later of ["components/family/HomeCare.tsx", "components/family/PetHelp.tsx", "components/family/PostcardBook.tsx", "lib/shop/petSituations.ts", "lib/shop/postcards.ts", "lib/yumi3d/souls/moves.ts"]) expect(graph, later).not.toContain(later);
  });

  it("keeps the 3D engine behind a chunk boundary in both shells", () => {
    for (const entry of Object.values(TABS)) {
      expect(graphFrom(entry)).not.toContain("lib/yumi3d/scene.ts");
    }
  });

  /*
   * The shop and the games ask whether a card's picture may be drawn on every
   * one of their first renders. That question lived in the file that draws
   * them, and brought three.js and every builder into the first load (the
   * 2026-12-27 audit); lib/shop/thumbnailQueue.ts asks it without them.
   */
  it.each(["shop", "games", "hangyumi", "wordvault", "starweaver"])("keeps three.js off the first load of %s", (page) => {
    const files = [...graphFrom(`app/(protected)/${page}/page.tsx`)];
    const heavy = files.filter((file) => staticImports(readFileSync(join(ROOT, file), "utf8")).some((name) => name === "three" || name.startsWith("three/")));
    expect(heavy).toEqual([]);
  });

  /*
   * What is worked out off the page (lib/yumi3d/realism/elsewhere.ts, 2026-12-28)
   * is worth it only while its worker is there at once: numbers, and not three.js
   * read a second time beside a home that is opening.
   */
  it.each(["realism/coatWorker", "skin/bakedWorker"])("keeps three.js out of the worker %s", (worker) => {
    const files = [...graphFrom(`lib/yumi3d/${worker}.ts`)];
    expect(files.length).toBeGreaterThan(1);
    expect(files.filter((file) => staticImports(readFileSync(join(ROOT, file), "utf8")).some((name) => name === "three" || name.startsWith("three/")))).toEqual([]);
  });

  /*
   * The key itself still has to be there. Loading the camera lazily is only
   * an improvement while the button that opens it is drawn exactly when it
   * was before — otherwise this would be a feature removal with a
   * measurement attached.
   */
  it("still reaches the camera key from both", () => {
    for (const entry of Object.values(TABS)) {
      expect(graphFrom(entry)).toContain("components/lexicon/LexiconImageMenu.tsx");
    }
  });
});
