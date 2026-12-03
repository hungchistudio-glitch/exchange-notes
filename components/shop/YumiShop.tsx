"use client";

import { TitleText } from "@/components/foundation/layout/PageTitle";
import { ArrowLeft, BookmarkPlus, Check, ChevronRight, Globe, Layers, Lock, Moon, SlidersHorizontal, Sun, X } from "lucide-react";
import Link from "next/link";
import RollingNumber from "@/components/foundation/motion/RollingNumber";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import useReducedMotion from "@/hooks/useReducedMotion";
import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import HangyumiGlyph from "@/components/hangyumi/HangyumiGlyph";
import AppLanguageSheet, { prefetchAppLanguages } from "@/components/settings/AppLanguageSheet";
import useTranslation from "@/hooks/i18n/useTranslation";
import useOnline from "@/hooks/useOnline";
import { REWARDS } from "@/lib/hangyumi/rules";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { fill, plural } from "@/lib/i18n/format";
import { getInterfaceLanguageMeta } from "@/lib/languages";
import {
  sameOutfit,
  shopItem,
  toggleInOutfit,
  unownedIn,
  type ShopItem,
  type YumiOutfit,
} from "@/lib/shop/catalog";
import { COLLECTION03_COPY, type ShopCollection } from "@/lib/shop/collection03Presentation";
import {
  SHOP_DEPARTMENTS,
  browseShop,
  collectionOf,
  departmentFor,
  isNewArrival,
  outfitToKeep,
  shelfPicks,
  type ShopDepartment,
} from "@/lib/shop/browsing";
import { QUIET_SCENE, sceneFor } from "@/lib/shop/atmosphere";
import {
  getQuarterHour,
  getSceneChoice,
  getServerQuarterHour,
  getServerSceneChoice,
  subscribeToQuarterHour,
  subscribeToSceneChoice,
  useShopWeather,
} from "@/lib/shop/useShopWeather";
import {
  COLOUR_SWATCHES,
  NO_FILTERS,
  activeCount,
  applyFilters,
  choose,
  priceBandLabel,
  type FilterGroup,
  type ShopFilters,
} from "@/lib/shop/filters";
import {
  ENERGY_LANDED_EVENT,
  ENERGY_PER_REVIEW_ROUND,
  ENERGY_PER_SAVED_WORD,
  ENERGY_PER_USD,
  SUPPLY_PACKS_USD,
} from "@/lib/shop/energy";
import { MYTHIC_ITEMS, isMythic } from "@/lib/shop/mythicCollection";
import { NIGHTSCALE_ITEMS, isNightscale, nightscaleItem } from "@/lib/shop/nightscaleCollection";
import { STARWEAVER_ITEMS, isStarweaver, starweaverItem } from "@/lib/shop/starweaverCollection";
import { markScrolling } from "@/lib/shop/scrollQuiet";
import { ShopClosedError, type ShopWallet, type WardrobeState } from "@/lib/shop/wallet";
import { setWornOutfit } from "@/lib/shop/wornOutfit";

import EnergyCookie from "./EnergyCookie";
import EnergyReward from "./EnergyReward";
import BoutiqueEntrance from "./BoutiqueEntrance";
import ShopStage from "./ShopStage";
import ShopCollectionSwitch, { SHOP_COLLECTION_TILES } from "./ShopCollectionSwitch";
import ShopFilterSheet from "./ShopFilterSheet";
import ShopIntroduction from "./ShopIntroduction";
import ShopThumb from "./ShopThumb";
import useShopReveal from "./useShopReveal";
import styles from "./YumiShop.module.css";

/* =========================================================
   The Yumi shop

   Chi's Yumi Atelier (2026-10-12): a stand with Yumi on it, the catalogue
   under it, and a bar at the bottom for the piece in hand. Tapping a piece
   tries it on, free, and tapping it again takes it off; nothing is charged
   until the reader confirms a purchase, and nothing they have not bought
   reaches the Yumi on their home screen.

   Three outfits are in play, and keeping them apart is most of this file:

     worn    what she has on, saved; what the home screen shows
     draft   what she has on here, while the reader tries things
     owned   what the reader may save into `worn`

   Owned pieces save when tapped, including an explicit removal. Unbought
   trials never replace saved clothing. Writes are single-flight, and the
   back key waits for an active save. A failed save leaves the trial visible
   with a retry action instead of pretending it was persisted.
   ========================================================= */

/** How small the stand gets as the catalogue scrolls; YumiShop.module.css agrees. */
const STAND_SMALLEST = 0.6;

/** How many pieces a shelf shows before "See all". */
const SHELF_SIZE = 12;
const NEW_SHELF_SIZE = 16;

const EMPTY_STATE: WardrobeState = { earned: 0, paid: 0, game: 0, spent: 0, balance: 0, owned: [], outfit: {} };

/** Takes one choice back out of the filters in force. */
const without = (group: FilterGroup, option: string) => (current: ShopFilters) => choose(current, group, option);


type Availability = "loading" | "open" | "closed" | "failed";

export default function YumiShop({
  wallet,
  isCosmic,
  onToggleMode,
  preview = false,
  startCollection = "all",
  entrance = true,
}: {
  wallet: ShopWallet;
  isCosmic: boolean;
  onToggleMode: () => void;
  preview?: boolean;
  startCollection?: ShopCollection;
  /** The holographic way in; the review screen can leave it out. */
  entrance?: boolean;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.shop;
  const collectionCopy = COLLECTION03_COPY[language];
  const [collection, setCollection] = useState<ShopCollection>(startCollection);
  const router = useRouter();
  const online = useOnline();

  const [state, setState] = useState<WardrobeState>(EMPTY_STATE);
  const [availability, setAvailability] = useState<Availability>("loading");
  const [draft, setDraft] = useState<YumiOutfit>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [category, setCategory] = useState<ShopDepartment | "all">("all");
  const [filters, setFilters] = useState<ShopFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  /** Bumped on each opening, so the sheet starts from the filters in force. */
  const [filterSheetKey, setFilterSheetKey] = useState(0);
  const leaving = useRef(false);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [newOnly, setNewOnly] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const pendingWrite = useRef<Promise<boolean> | null>(null);
  const wardrobeRevision = useRef(0);
  const [confirming, setConfirming] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [supplyOpen, setSupplyOpen] = useState(false);
  /** Bumped when cookies land, to make the balance answer. */
  const [landedKey, setLandedKey] = useState(0);
  /** The review screen's look at the cookie-landing card. */
  const [demoReward, setDemoReward] = useState(0);

  // ------------------------------------------------------------ the sky
  const { weather } = useShopWeather();
  const sceneChoice = useSyncExternalStore(subscribeToSceneChoice, getSceneChoice, getServerSceneChoice);
  /* The hour moves the sky (morning, day, dusk, night). Null on the server,
     which does not know the reader's clock: a quiet sky until it does. */
  const quarter = useSyncExternalStore(subscribeToQuarterHour, getQuarterHour, getServerQuarterHour);
  const scene = useMemo(
    () => (quarter === null ? QUIET_SCENE : sceneFor(sceneChoice, weather, new Date(quarter))),
    [sceneChoice, weather, quarter],
  );
  const pageRef = useRef<HTMLDivElement>(null);
  /* The way in (Chi, 2026-11-12): a soft-light holographic scan, every
     visit (BoutiqueEntrance since 2026-12-03, the scan before). Drawn with the page from the
     first paint, the server's too, so it never starts late; reduced motion
     hides it by CSS before this takes it away. */
  const [holo, setHolo] = useState<"scan" | "done">(entrance ? "scan" : "done");
  const reducedMotion = useReducedMotion();
  const scanning = holo === "scan" && !reducedMotion;
  /* Ending the scan re-renders the whole catalogue: as a transition, which
     gives the screen its frames while it runs, so the sign's scramble and
     Yumi's beam are not held up by it (2026-11-29). */
  const endHolo = useCallback(() => startTransition(() => setHolo("done")), []);
  /* Yumi's scene waits for the doors (BoutiqueEntrance): built under the
     velvet once they are open, so its compile never lands on their frames. */
  const [doorsOpen, setDoorsOpen] = useState(false);
  const openDoors = useCallback(() => setDoorsOpen(true), []);
  const topRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLElement>(null);
  useShopReveal(catalogRef, `.${styles.grid} > li, .${styles.shelfRow} > li`);
  const signRef = useRef<HTMLHeadingElement>(null);

  // The brass sign responds to collection choices only; no idle timer or
  // scroll listener. Its animation never changes the stage's dimensions.
  useEffect(() => {
    const sign = signRef.current;
    if (!sign?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = sign.animate(
      [{ transform: "rotate(-1.2deg)" }, { transform: "rotate(1deg)" }, { transform: "rotate(-1.2deg)" }],
      { duration: 650, easing: "cubic-bezier(.22,.7,.3,1)" },
    );
    return () => animation.cancel();
  }, [collection]);

  // ----------------------------------------------------------- loading
  useEffect(() => {
    let cancelled = false;
    wallet.load()
      .then(loaded => {
        if (cancelled) return;
        /* The wardrobe arriving re-renders every piece (owned, prices): as a
           transition, so it lands between the entrance's frames. */
        startTransition(() => {
          setState(loaded);
          setDraft(loaded.outfit);
          setAvailability("open");
        });
        if (!preview) setWornOutfit(loaded.outfit);
      })
      .catch(error => {
        if (cancelled) return;
        setAvailability(error instanceof ShopClosedError ? "closed" : "failed");
      });
    return () => { cancelled = true; };
  }, [wallet, preview, attempt]);

  /* Cookies earned elsewhere (a word saved in another tab, a review round
     passed) land while the shop is open: read the balance again and let it
     answer the card that announced them. */
  useEffect(() => {
    const landed = () => {
      setLandedKey(key => key + 1);
      if (preview) return;
      const revision = wardrobeRevision.current;
      void wallet.load().then(loaded => {
        if (revision === wardrobeRevision.current && !pendingWrite.current) setState(loaded);
      }).catch(() => {});
    };
    window.addEventListener(ENERGY_LANDED_EVENT, landed);
    return () => window.removeEventListener(ENERGY_LANDED_EVENT, landed);
  }, [wallet, preview]);

  useEffect(() => {
    if (!demoReward) return;
    const timer = window.setTimeout(() => setDemoReward(0), 2600);
    return () => window.clearTimeout(timer);
  }, [demoReward]);

  // --------------------------------------------------------- catalogue
  const owned = useMemo(() => new Set(state.owned), [state.owned]);
  /* The Mythic Vault: 33 limited pieces from Wordvault's premium chest,
     apart from the 333 (Chi, 2026-10-26). Owned first, then the sealed. */
  const vaultOwned = useMemo(() => MYTHIC_ITEMS.filter(item => owned.has(item.id)), [owned]);
  const vaultShelfItems = useMemo(
    () => [...vaultOwned, ...MYTHIC_ITEMS.filter(item => !owned.has(item.id))],
    [vaultOwned, owned],
  );
  /* Starwoven Relics: 17 more, from Yumi Starweaver's seventh voyages
     (2026-11-10), on a shelf of their own. Owned first, then the sealed. */
  const relicsOwned = useMemo(() => STARWEAVER_ITEMS.filter(item => owned.has(item.id)), [owned]);
  const relicsShelfItems = useMemo(
    () => [...relicsOwned, ...STARWEAVER_ITEMS.filter(item => !owned.has(item.id))],
    [relicsOwned, owned],
  );
  /* Nightscale: 24 more, unlocked by every third word won in Hangyumi
     (2026-11-11), on a shelf of their own. Owned first, then the sealed. */
  const nightscaleOwned = useMemo(() => NIGHTSCALE_ITEMS.filter(item => owned.has(item.id)), [owned]);
  const nightscaleShelfItems = useMemo(
    () => [...nightscaleOwned, ...NIGHTSCALE_ITEMS.filter(item => !owned.has(item.id))],
    [nightscaleOwned, owned],
  );
  /* Where the reader is, then what the filter sheet narrows it to. */
  const here = useMemo(() => browseShop({
    department: category, collection, newOnly, ownedOnly: onlyOwned, owned,
  }), [category, collection, newOnly, onlyOwned, owned]);
  const piecesHere = useMemo(() => here.flatMap(group => group.items), [here]);
  const holdings = useMemo(() => ({ owned, balance: state.balance }), [owned, state.balance]);
  const groups = useMemo(
    () => here.map(group => ({ key: group.key, items: applyFilters(group.items, filters, holdings) })).filter(group => group.items.length > 0),
    [here, filters, holdings],
  );
  const shownCount = groups.reduce((count, group) => count + group.items.length, 0);
  const filterCount = activeCount(filters);
  /* The filters in force, each a chip under the tabs that takes itself off. */
  const refine = copy.browse.refine;
  const appliedFilters: { key: string; label: string; swatch?: string; remove: (current: ShopFilters) => ShopFilters }[] = [
    ...(filters.sort === "recommended" ? [] : [{
      key: "sort", label: refine.sorts[filters.sort], remove: (current: ShopFilters) => ({ ...current, sort: "recommended" as const }),
    }]),
    ...filters.price.map(band => ({ key: band, label: priceBandLabel(band), remove: without("price", band) })),
    ...(filters.ownership ? [{ key: filters.ownership, label: refine.ownerships[filters.ownership], remove: without("ownership", filters.ownership) }] : []),
    ...filters.colour.map(family => ({ key: family, label: refine.colours[family], swatch: COLOUR_SWATCHES[family], remove: without("colour", family) })),
    ...filters.origin.map(country => ({ key: country, label: copy.countries[country], remove: without("origin", country) })),
  ];
  /* The shop window (Chi, 2026-10-24: "先看櫥窗，再看全部"): with no
     department chosen, each department shows a shelf of its range, the new
     arrivals first, and "See all" opens the department's full grid. A
     filter turns it into that grid: the sheet promised a number of pieces,
     and the grid is where all of them are. */
  const showcase = !onlyOwned && !newOnly && category === "all" && filterCount === 0;
  const newShelf = useMemo(
    () => showcase ? shelfPicks(groups.flatMap(group => group.items).filter(isNewArrival), NEW_SHELF_SIZE, item => departmentFor(item.slot)) : [],
    [showcase, groups],
  );
  const newCount = useMemo(() => groups.reduce((count, group) => count + group.items.filter(isNewArrival).length, 0), [groups]);

  /* A choice made from the stuck navigation, far down the page, brings its
     results up to meet it rather than leaving the reader in the middle of
     something that is no longer there. */
  function browse(change: () => void) {
    change();
    requestAnimationFrame(() => {
      const results = resultsRef.current;
      const under = navRef.current?.getBoundingClientRect().bottom ?? 0;
      if (results && results.getBoundingClientRect().top < under) results.scrollIntoView({ block: "start" });
    });
  }
  /* The chosen department's tab, brought into the strip's view: "See all"
     can choose one that is scrolled off its end. Only the strip scrolls. */
  useEffect(() => {
    const strip = navRef.current?.querySelector<HTMLElement>(`.${styles.tabs}`);
    const tab = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!strip || !tab) return;
    const left = tab.offsetLeft - strip.offsetLeft;
    if (left < strip.scrollLeft || left + tab.offsetWidth > strip.scrollLeft + strip.clientWidth) {
      strip.scrollTo({ left: left - (strip.clientWidth - tab.offsetWidth) / 2 });
    }
  }, [category, newOnly]);

  function chooseDepartment(key: ShopDepartment | "all") {
    browse(() => { setCategory(key); setNewOnly(false); });
  }
  function chooseView(owned: boolean) {
    browse(() => { setOnlyOwned(owned); setCategory("all"); setFilters(NO_FILTERS); setCollection("all"); setNewOnly(false); });
  }

  // ------------------------------------------------- the stand shrinking
  /* The stand shrinks as one picture (Chi, 2026-10-13: "原比例縮放"): a
     scale from its top, following the finger down to 60%, while its 3D
     canvas keeps its size. Where the browser can tie that to the scroll
     itself (CSS scroll-driven animations, YumiShop.module.css) this only
     says when the faded keys stop taking taps; elsewhere it also sets the
     scale, once a frame. Nothing here re-renders. */
  useEffect(() => {
    const top = topRef.current;
    if (!top) return;
    // The app's one scrolling viewport (AppViewport), or the window on a review screen.
    const scroller: HTMLElement | Window =
      document.querySelector<HTMLElement>("[data-app-scroll-viewport]") ?? window;
    const read = () => (scroller instanceof Window ? scroller.scrollY : scroller.scrollTop);
    const tied = typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()");
    let frame = 0;
    const apply = () => {
      frame = 0;
      const stage = top.querySelector<HTMLElement>(`.${styles.stage}`);
      // Side by side, the stand has its own column and never shrinks.
      const span = window.innerWidth >= 900 || !stage ? 0 : stage.offsetHeight * (1 - STAND_SMALLEST);
      const shrink = span > 0 ? Math.min(1, Math.max(0, read() / span)) : 0;
      if (!tied) top.style.setProperty("--shrink", shrink.toFixed(3));
      top.dataset.shrunk = shrink > 0.5 ? "true" : "false";
    };
    const onScroll = () => {
      markScrolling();
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // ------------------------------------------------------------ derived
  const worn = state.outfit;
  const selected = shopItem(selectedId);
  const draftChanged = !sameOutfit(draft, worn);
  const unowned = unownedIn(draft, owned);
  const canTrade = availability === "open" && online && !busy;
  const name = (item: ShopItem) => item.names[language];
  const cookies = (count: number) => plural(count, locale, copy.cookiesOne, copy.cookiesOther, { count });

  // ------------------------------------------------------------ actions
  function runWrite(work: () => Promise<void>) {
    if (pendingWrite.current) return pendingWrite.current;
    wardrobeRevision.current += 1;
    setBusy(true);
    const task = (async () => {
      try {
        await work();
        return true;
      } catch {
        setNotice(copy.failed);
        return false;
      } finally {
        wardrobeRevision.current += 1;
        pendingWrite.current = null;
        setBusy(false);
      }
    })();
    pendingWrite.current = task;
    return task;
  }

  function tryOn(item: ShopItem) {
    if (pendingWrite.current || availability !== "open") return;
    setSelectedId(item.id);
    if (draft[item.slot] !== item.id) announceHomeMoment("shop-tried");
    const next = toggleInOutfit(draft, item);
    if (!owned.has(item.id)) {
      // Taking a trial off reveals the saved item underneath, if there was one.
      if (draft[item.slot] === item.id && worn[item.slot]) next[item.slot] = worn[item.slot];
      setDraft(next);
      return;
    }
    setDraft(next);
    if (!online) { setNotice(copy.offline); return; }
    const keep = { ...worn };
    if (next[item.slot]) keep[item.slot] = next[item.slot];
    else delete keep[item.slot];
    void runWrite(() => save(keep, state, copy.saved));
  }

  function resetOutfit() {
    setDraft(worn);
  }

  async function save(outfit: YumiOutfit, after: WardrobeState, message: string) {
    const saved = await wallet.wear(outfitToKeep(outfit, after.outfit, new Set(after.owned)));
    setState(saved);
    if (!preview) setWornOutfit(saved.outfit);
    setNotice(message);
  }

  function putOn() {
    if (!canTrade) return;
    void runWrite(() => save(draft, state, copy.saved));
  }

  function buy(item: ShopItem) {
    setConfirming(null);
    if (!canTrade || pendingWrite.current) return;
    void runWrite(async () => {
      const result = await wallet.buy(item.id);
      setState(result.state);
      if (result.status === "insufficient") {
        setNotice(plural(item.price - result.state.balance, locale, copy.shortOne, copy.shortOther, {
          count: item.price - result.state.balance,
        }));
        return;
      }
      const withItem = { ...draft, [item.slot]: item.id };
      setDraft(withItem);
      setCelebrateKey(key => key + 1);
      await save(withItem, result.state, fill(copy.bought, { item: name(item) }));
    });
  }

  /* The display language is one setting with Settings' (Chi, 2026-10-12):
     this key opens the very sheet Settings opens. */
  function openLanguages() {
    prefetchAppLanguages(language);
    setLanguageOpen(true);
  }

  async function goBack() {
    if (leaving.current) return;
    leaving.current = true;
    if (pendingWrite.current && !(await pendingWrite.current)) { leaving.current = false; return; }
    if (window.history.length > 1) router.back();
    else router.push("/home");
  }

  // -------------------------------------------------------- bottom bar
  let primary: { label: string; action?: "buy" | "save"; disabled: boolean; done?: boolean };
  let shortBy = 0;
  if (selected && !owned.has(selected.id) && draft[selected.slot] === selected.id) {
    shortBy = Math.max(0, selected.price - state.balance);
    primary = {
      label: copy.buy,
      action: "buy",
      disabled: !canTrade || shortBy > 0,
    };
  } else if (!sameOutfit(outfitToKeep(draft, worn, owned), worn)) {
    primary = { label: copy.putOn, action: "save", disabled: !canTrade || sameOutfit(outfitToKeep(draft, worn, owned), worn) };
  } else {
    const isWearing = !!selected && worn[selected.slot] === selected.id;
    primary = { label: isWearing ? copy.wearingNow : copy.browse.notWorn, disabled: true, done: isWearing };
  }

  const keeperMessage = busy ? copy.boutique.saving
    : selected && draft[selected.slot] === selected.id
      ? fill(worn[selected.slot] === selected.id ? copy.boutique.wearing : copy.boutique.trying, { item: name(selected) })
      : selected ? copy.boutique.removed : copy.boutique.welcome;

  const status =
    availability === "closed" ? copy.closed
      : availability === "failed" ? copy.failed
        : !online ? copy.offline
          : null;

  /** One piece: its picture on its collection's light, the new mark, what
   * it costs or that it is owned. Tapping tries it on, or takes it off. */
  function card(item: ShopItem) {
    const trying = draft[item.slot] === item.id;
    const wearing = worn[item.slot] === item.id;
    return (
      <button
        type="button"
        className={styles.card}
        data-holo-frame=""
        data-collection={collectionOf(item)}
        data-mythic={isMythic(item.id) ? "owned" : undefined}
        data-relic={isStarweaver(item.id) ? "owned" : undefined}
        data-nightscale={isNightscale(item.id) ? "owned" : undefined}
        data-coach-target="shop-item"
        aria-pressed={trying}
        disabled={busy || availability !== "open"}
        onClick={() => tryOn(item)}
      >
        <ShopThumb item={item} className={styles.thumb} />
        {isNewArrival(item) && !trying && !wearing && <span className={styles.newBadge}>{collectionCopy.newItem}</span>}
        {isMythic(item.id) && !trying && !wearing && <span className={styles.limitedBadge}>{copy.vault.limited}</span>}
        {isStarweaver(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-relic="true">{copy.relics.limited}</span>}
        {isNightscale(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-nightscale="true">{copy.nightscale.limited}</span>}
        {(trying || wearing) && (
          <span className={styles.tag} data-wearing={wearing ? "true" : "false"}>
            {wearing ? copy.wearing : copy.tryingOn}
          </span>
        )}
        <span className={styles.cardName}>{name(item)}</span>
        <span className={styles.price}>
          {owned.has(item.id)
            ? <><Check size={13} strokeWidth={2.2} aria-hidden="true" />{copy.ownedBadge}</>
            : <><EnergyCookie className={styles.priceCookie} />{item.price}</>}
        </span>
      </button>
    );
  }

  /** A vault piece not yet won: its shadow on the shelf, never its name or
   * a try-on. Tapping says where it is found. */
  function sealedCard(item: ShopItem) {
    return (
      <button
        type="button"
        className={styles.card}
        data-holo-frame=""
        data-mythic="sealed"
        aria-label={`${copy.vault.locked} · ${copy.vault.title}`}
        onClick={() => setNotice(copy.vault.hint)}
      >
        <ShopThumb item={item} className={`${styles.thumb} ${styles.sealed}`} />
        <span className={styles.cardName} aria-hidden="true">? ? ?</span>
        <span className={styles.price}><Lock size={12} strokeWidth={2.2} aria-hidden="true" />{copy.vault.locked}</span>
      </button>
    );
  }

  /** A relic not yet found: its silhouette and its seal number, never its
   * name, its colour or a try-on; read out as a seal, not by name. Tapping
   * says how one is found. Three shell finishes share one silhouette, so
   * the number is what tells them apart. */
  function sealedRelicCard(item: ShopItem) {
    const seal = fill(copy.relics.seal, { seal: starweaverItem(item.id)?.seal ?? "" });
    return (
      <button
        type="button"
        className={styles.card}
        data-holo-frame=""
        data-relic="sealed"
        aria-label={`${seal} · ${copy.vault.locked} · ${copy.relics.title}`}
        onClick={() => setNotice(copy.relics.hint)}
      >
        <ShopThumb item={item} className={`${styles.thumb} ${styles.sealedRelic}`} />
        <span className={styles.cardName} aria-hidden="true">{seal}</span>
        <span className={styles.price}><Lock size={12} strokeWidth={2.2} aria-hidden="true" />{copy.vault.locked}</span>
      </button>
    );
  }

  /** The relics' shelf: every relic in the showcase, only the found ones in the wardrobe. */
  function relicsShelf(onlyFound: boolean) {
    const items = onlyFound ? relicsOwned : relicsShelfItems;
    if (!items.length) return null;
    return (
      <section aria-labelledby="shop-shelf-relics" className={styles.shelf} data-relics="true">
        <header className={styles.shelfHeading}>
          <h3 id="shop-shelf-relics">
            {copy.relics.title}{" "}
            <span>{fill(copy.relics.collected, { count: relicsOwned.length.toLocaleString(locale), total: STARWEAVER_ITEMS.length })}</span>
            <small>{copy.relics.note}</small>
          </h3>
          {!onlyFound && (
            <Link href="/starweaver" className={styles.seeAll}>
              {copy.relics.play}
              <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          )}
        </header>
        <ul className={styles.shelfRow}>
          {items.map(item => <li key={item.id}>{owned.has(item.id) ? card(item) : sealedRelicCard(item)}</li>)}
        </ul>
      </section>
    );
  }

  /** A Nightscale piece not yet unlocked: its silhouette and its number,
   * never its name, its colour or a try-on. Tapping says how one is unlocked. */
  function sealedNightscaleCard(item: ShopItem) {
    const seal = fill(copy.nightscale.seal, { seal: nightscaleItem(item.id)?.seal ?? "" });
    return (
      <button
        type="button"
        className={styles.card}
        data-holo-frame=""
        data-nightscale="sealed"
        aria-label={`${seal} · ${copy.vault.locked} · ${copy.nightscale.title}`}
        onClick={() => setNotice(copy.nightscale.hint)}
      >
        <ShopThumb item={item} className={`${styles.thumb} ${styles.sealedNightscale}`} />
        <span className={styles.cardName} aria-hidden="true">{seal}</span>
        <span className={styles.price}><Lock size={12} strokeWidth={2.2} aria-hidden="true" />{copy.vault.locked}</span>
      </button>
    );
  }

  /** Nightscale's shelf, with its dedication: every piece in the showcase,
   * only the unlocked ones in the wardrobe. */
  function nightscaleShelf(onlyUnlocked: boolean) {
    const items = onlyUnlocked ? nightscaleOwned : nightscaleShelfItems;
    if (!items.length) return null;
    return (
      <section aria-labelledby="shop-shelf-nightscale" className={styles.shelf} data-nightscale="true">
        <header className={styles.shelfHeading}>
          <h3 id="shop-shelf-nightscale">
            {copy.nightscale.title}{" "}
            <span>{fill(copy.nightscale.collected, { count: nightscaleOwned.length.toLocaleString(locale), total: NIGHTSCALE_ITEMS.length })}</span>
            <small>{copy.nightscale.note}</small>
            <em className={styles.dedication}>{copy.nightscale.dedication}</em>
          </h3>
          {!onlyUnlocked && (
            <Link href="/hangyumi" className={styles.seeAll}>
              {copy.nightscale.play}
              <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          )}
        </header>
        <ul className={styles.shelfRow}>
          {items.map(item => <li key={item.id}>{owned.has(item.id) ? card(item) : sealedNightscaleCard(item)}</li>)}
        </ul>
      </section>
    );
  }

  /** The vault's own shelf: every piece in the showcase, only the won ones in the wardrobe. */
  function vaultShelf(onlyWon: boolean) {
    const items = onlyWon ? vaultOwned : vaultShelfItems;
    if (!items.length) return null;
    return (
      <section aria-labelledby="shop-shelf-vault" className={styles.shelf} data-vault="true">
        <header className={styles.shelfHeading}>
          <h3 id="shop-shelf-vault">
            {copy.vault.title}{" "}
            <span>{fill(copy.vault.collected, { count: vaultOwned.length.toLocaleString(locale), total: MYTHIC_ITEMS.length })}</span>
            <small>{copy.vault.note}</small>
          </h3>
        </header>
        <ul className={styles.shelfRow}>
          {items.map(item => <li key={item.id}>{owned.has(item.id) ? card(item) : sealedCard(item)}</li>)}
        </ul>
      </section>
    );
  }

  return (
    <div ref={pageRef} className={styles.page} data-own-arrival="" data-holo={scanning ? "scan" : "done"}>
      {scanning && <BoutiqueEntrance title={copy.title} cosmic={isCosmic} onDoorsOpen={openDoors} onDone={endHolo} />}
      <div ref={topRef} className={styles.top} data-shrunk="false">
        <header className={styles.header}>
          <button type="button" className={styles.iconKey} aria-label={copy.goBack} onClick={() => void goBack()}>
            <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
          {/* The shop's signboard (Chi, 2026-10-13: "商店招牌的設計感"), since
              the same day the nameplate of a station in orbit: a dark
              lacquered plate on two rods, the name lit in gilt, and where
              the station is under it. */}
          <div className={styles.signArea}>
            <h1 ref={signRef} className={styles.sign} data-holo-frame="">
              <span className={styles.signHooks} aria-hidden="true" />
              {/* The gilt name runs its letters into place (Chi, 2026-11-15). */}
              <span className={styles.signName}><TitleText text={copy.title} clipped /></span>
              <span className={styles.signOrbit} aria-hidden="true">
                <span className={styles.signLights}><i /><i /><i /></span>
                {copy.station.orbit}
              </span>
            </h1>
          </div>
          <div className={styles.tools}>
            <button
              type="button"
              className={styles.language}
              aria-label={`${copy.language}: ${getInterfaceLanguageMeta(language).endonym}`}
              onClick={openLanguages}
            >
              <Globe size={16} strokeWidth={1.8} aria-hidden="true" />
              <span aria-hidden="true">{getInterfaceLanguageMeta(language).badge}</span>
            </button>
            <button
              type="button"
              className={styles.balance}
              data-holo-frame=""
              aria-haspopup="dialog"
              aria-label={`${cookies(state.balance)}. ${copy.energy.open}`}
              onClick={() => setSupplyOpen(true)}
            >
              {landedKey > 0 && <span key={landedKey} className={styles.balancePulse} aria-hidden="true" />}
              <EnergyCookie className={styles.balanceCookie} />
              <span aria-hidden="true">{availability === "loading" ? "…" : <RollingNumber value={state.balance} locale={locale} remember="energy-balance" />}</span>
            </button>
          </div>
        </header>

        <ShopStage
          outfit={draft}
          isCosmic={isCosmic}
          scene={scene}
          celebrateKey={celebrateKey}
          holdScene={scanning && !doorsOpen}
          arrival={entrance ? "velvet" : "beam"}
          corner={
            <>
              <button
                type="button"
                className={styles.roundKey}
                aria-label={isCosmic ? copy.toStandard : copy.toCosmic}
                onClick={onToggleMode}
              >
                {isCosmic ? <Sun size={18} strokeWidth={1.8} aria-hidden="true" /> : <Moon size={18} strokeWidth={1.8} aria-hidden="true" />}
              </button>
            </>
          }
          labels={{
            stage: copy.stage,
            hint: copy.hint,
            front: copy.front,
            side: copy.side,
            back: copy.backView,
            views: copy.views,
            resetView: copy.resetView,
            zoomIn: copy.zoomIn,
            zoomOut: copy.zoomOut,
            unavailable: copy.stageUnavailable,
          }}
        />
      </div>

      <section ref={catalogRef} className={styles.catalog} aria-label={copy.title} data-reveal="on" data-shop-catalog="">
        {preview && <p className={styles.previewBadge}>{copy.preview}</p>}
        <ShopIntroduction openLabel={copy.boutique.openStory} closeLabel={copy.boutique.closeStory}>
          <aside className={styles.keeperNote} aria-label={copy.boutique.curator}>
            <span className={styles.keeperLabel}>{copy.boutique.curator}</span>
            <p role="status">{keeperMessage}</p>
          </aside>
          {/* The station's story: the coin tells it, the tiles below choose. */}
          <div className={styles.story}>
            <h2>{copy.boutique.title}</h2>
            <p>{copy.boutique.intro}</p>
            <ul>
              {SHOP_COLLECTION_TILES.map(({ id }) => (
                <li key={id} data-collection={id}>
                  <strong>{collectionCopy.labels[id]}</strong>
                  <span>{copy.boutique.stories[id]}</span>
                </li>
              ))}
            </ul>
          </div>
        </ShopIntroduction>

        <div className={styles.catalogToolbar}>
          <div className={styles.wardrobeSwitch} role="group" aria-label={copy.title}>
            <button type="button" aria-pressed={!onlyOwned} onClick={() => chooseView(false)}>{copy.browse.shopView}</button>
            <button type="button" aria-pressed={onlyOwned} onClick={() => chooseView(true)}>{copy.browse.wardrobe}<span>{state.owned.length}</span></button>
          </div>
          <button
            type="button"
            className={styles.filterKey}
            aria-label={copy.browse.filters}
            title={copy.browse.filters}
            aria-haspopup="dialog"
            onClick={() => { setFilterSheetKey(key => key + 1); setFiltersOpen(true); }}
          >
            <SlidersHorizontal size={18} strokeWidth={1.7} aria-hidden="true" />
            {filterCount > 0 && <span className={styles.filterCount}>{filterCount}</span>}
          </button>
        </div>

        {!onlyOwned && (
          <ShopCollectionSwitch
            collection={collection}
            onChoose={next => browse(() => setCollection(next))}
            copy={copy.boutique}
            labels={collectionCopy.labels}
            locale={locale}
          />
        )}

        {/* Stuck under the shrunk stand, so a department is one tap away
            from anywhere in the catalogue. */}
        <nav ref={navRef} className={styles.nav} aria-label={copy.browse.all}>
          <div className={styles.tabs} role="group" aria-label={copy.browse.all} data-holo-frame="">
            {(["all", ...SHOP_DEPARTMENTS] as const).map(key => (
              <button key={key} type="button" className={styles.tab} aria-pressed={!newOnly && category === key} onClick={() => chooseDepartment(key)}>
                {key === "all" ? copy.browse.all : copy.browse.departments[key]}
              </button>
            ))}
          </div>
        </nav>

        <div ref={resultsRef} className={styles.results} data-new-only={newOnly}>
          <div className={styles.summary}>
            <h2 className={styles.catalogSummary}>
              {newOnly ? copy.browse.newArrivals
                : category === "all" ? (onlyOwned ? copy.browse.wardrobe : copy.browse.all)
                  : copy.browse.departments[category]}
              {" "}<span>{shownCount}</span>
            </h2>
            {newOnly && (
              <button
                type="button"
                className={styles.clearNew}
                aria-label={`${copy.browse.clearNew}: ${copy.browse.newArrivals}`}
                onClick={() => browse(() => setNewOnly(false))}
              >
                {copy.browse.newArrivals} · {shownCount.toLocaleString(locale)}
                <X size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
            {appliedFilters.length > 0 && (
              <ul className={styles.applied} aria-label={copy.browse.filters}>
                {appliedFilters.map(({ key, label, swatch, remove }) => (
                  <li key={key}>
                    <button
                      type="button"
                      className={styles.appliedChip}
                      aria-label={fill(copy.browse.refine.remove, { filter: label })}
                      onClick={() => browse(() => setFilters(remove))}
                    >
                      {swatch && <i style={{ background: swatch }} aria-hidden="true" />}
                      {label}
                      <X size={13} strokeWidth={2.4} aria-hidden="true" />
                    </button>
                  </li>
                ))}
                {appliedFilters.length > 1 && (
                  <li>
                    <button type="button" className={styles.appliedClear} onClick={() => browse(() => setFilters(NO_FILTERS))}>
                      {copy.browse.refine.reset}
                    </button>
                  </li>
                )}
              </ul>
            )}
            <p className={styles.wearHint} role="status">{busy ? copy.browse.saving : copy.browse.autoSave}</p>
          </div>

          {status && (
            <p className={styles.status} role="status">
              {status}
              {availability === "failed" && (
                <button
                  type="button"
                  className={styles.retry}
                  onClick={() => { setAvailability("loading"); setAttempt(n => n + 1); }}
                >
                  {copy.retry}
                </button>
              )}
            </p>
          )}

          {shownCount === 0 && !(onlyOwned && (vaultOwned.length || relicsOwned.length)) ? (
            <p className={styles.empty}>{onlyOwned ? copy.emptyOwned : copy.empty}</p>
          ) : showcase ? (
            <>
              {vaultShelf(false)}
              {relicsShelf(false)}
              {nightscaleShelf(false)}
              {newShelf.length > 0 && (
                <section aria-labelledby="shop-shelf-new" className={styles.shelf} data-new="true">
                  <header className={styles.shelfHeading}>
                    <h3 id="shop-shelf-new">
                      {copy.browse.newArrivals} <span>{newCount}</span>
                      <small>{copy.browse.newArrivalsNote}</small>
                    </h3>
                    <button type="button" className={styles.seeAll} onClick={() => browse(() => setNewOnly(true))}>
                      {fill(copy.browse.seeAll, { count: newCount.toLocaleString(locale) })}
                      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </header>
                  <ul className={styles.shelfRow}>{newShelf.map(item => <li key={item.id}>{card(item)}</li>)}</ul>
                </section>
              )}
              {groups.map(group => (
                <section key={group.key} aria-labelledby={`shop-department-${group.key}`} className={styles.shelf}>
                  <header className={styles.shelfHeading}>
                    <h3 id={`shop-department-${group.key}`}>{copy.browse.departments[group.key]} <span>{group.items.length}</span></h3>
                    {group.items.length > SHELF_SIZE && (
                      <button type="button" className={styles.seeAll} onClick={() => chooseDepartment(group.key)}>
                        {fill(copy.browse.seeAll, { count: group.items.length.toLocaleString(locale) })}
                        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                      </button>
                    )}
                  </header>
                  <ul className={styles.shelfRow}>
                    {group.items.slice(0, SHELF_SIZE).map(item => <li key={item.id}>{card(item)}</li>)}
                  </ul>
                </section>
              ))}
            </>
          ) : (
            <>
            {onlyOwned && vaultShelf(true)}
            {onlyOwned && relicsShelf(true)}
            {onlyOwned && nightscaleShelf(true)}
            {groups.map(group => (
              <section key={group.key} aria-labelledby={`shop-department-${group.key}`} className={styles.department}>
                <h3 id={`shop-department-${group.key}`} className={styles.departmentHeading}>
                  {copy.browse.departments[group.key]} <span>{group.items.length}</span>
                </h3>
                <ul className={styles.grid}>{group.items.map(item => <li key={item.id}>{card(item)}</li>)}</ul>
              </section>
            ))}
            </>
          )}
        </div>

        <p className={styles.footnote}>{copy.howEarned}</p>
      </section>

      <footer className={styles.bar}>
        <div className={styles.barItem}>
          {selected ? (
            <>
              <ShopThumb item={selected} className={styles.barThumb} />
              <span className={styles.barText}>
                <span className={styles.barName}>{name(selected)}</span>
                <span className={styles.barPrice}>
                  {owned.has(selected.id)
                    ? copy.ownedBadge
                    : shortBy > 0
                      ? plural(shortBy, locale, copy.shortOne, copy.shortOther, { count: shortBy })
                      : <><EnergyCookie className={styles.priceCookie} />{selected.price} · {copy.freeTryOn}</>}
                </span>
              </span>
            </>
          ) : (
            <span className={styles.barPrompt}>{copy.selectPrompt}</span>
          )}
        </div>
        {(selected || draftChanged) && <div className={styles.barActions}>
          <button type="button" className={styles.secondary} disabled={!draftChanged || busy} onClick={resetOutfit}>
            {copy.resetOutfit}
          </button>
          {shortBy > 0 && !preview ? (
            // Words are saved from the home screen's search and camera.
            <Link href="/home" className={styles.primary}>{copy.saveWords}</Link>
          ) : (
            <button
              type="button"
              className={styles.primary}
              data-done={primary.done ? "true" : "false"}
              disabled={primary.disabled}
              onClick={() => { if (primary.action === "buy" && selected) setConfirming(selected); else if (primary.action === "save") putOn(); }}
              aria-busy={busy}
            >
              {primary.done && <Check size={16} strokeWidth={2.2} aria-hidden="true" />}
              {busy ? copy.browse.saving : primary.label}
            </button>
          )}
        </div>}
        {draftChanged && unowned.length > 0 && !(selected && unowned.length === 1 && unowned[0].id === selected.id) && (
          <p className={styles.barNote}>{copy.unownedNote}</p>
        )}
      </footer>

      {/* Energy supply: where cookies come from, and the packs paid supply
          will sell (Chi, 2026-10-13: US$1 = 33). Nothing can be bought here
          yet; the packs say so. */}
      <BottomSheet open={supplyOpen} onClose={() => setSupplyOpen(false)} title={copy.energy.wallet}>
        <div className={styles.supply}>
          <div className={styles.supplyBalance}>
            <EnergyCookie className={styles.supplyCookie} />
            <span className={styles.supplyCount}>{state.balance.toLocaleString(locale)}</span>
            <span className={styles.supplyCaption}>{copy.energy.balance}</span>
          </div>
          <dl className={styles.supplySplit}>
            <div>
              <dt>{copy.energy.fromLearning}</dt>
              <dd>{state.earned.toLocaleString(locale)}</dd>
            </div>
            <div>
              <dt>{copy.energy.fromGame}</dt>
              <dd>{state.game.toLocaleString(locale)}</dd>
            </div>
            <div>
              <dt>{copy.energy.fromSupply}</dt>
              <dd>{state.paid.toLocaleString(locale)}</dd>
            </div>
          </dl>

          <section className={styles.supplySection} aria-labelledby="supply-how">
            <h3 id="supply-how" className={styles.supplyHeading}>{copy.energy.howTitle}</h3>
            <ul className={styles.supplyRules}>
              <li>
                <BookmarkPlus size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{copy.energy.ruleSave}</span>
                <strong><EnergyCookie className={styles.priceCookie} />+{ENERGY_PER_SAVED_WORD}</strong>
              </li>
              <li>
                <Layers size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{copy.energy.ruleReview}</span>
                <strong><EnergyCookie className={styles.priceCookie} />+{ENERGY_PER_REVIEW_ROUND}</strong>
              </li>
              <li>
                <HangyumiGlyph className={styles.ruleGlyph} />
                <span>{copy.energy.ruleGame}</span>
                <strong><EnergyCookie className={styles.priceCookie} />+{REWARDS.B1.letter}–{REWARDS.C2.letter}</strong>
              </li>
            </ul>
          </section>

          <section className={styles.supplySection} aria-labelledby="supply-packs">
            <div className={styles.supplyHeadingRow}>
              <h3 id="supply-packs" className={styles.supplyHeading}>{copy.energy.packsTitle}</h3>
              <span className={styles.supplyRate}>{copy.energy.rate}</span>
            </div>
            <ul className={styles.supplyPacks}>
              {SUPPLY_PACKS_USD.map(usd => (
                <li key={usd} className={styles.supplyPack}>
                  <span className={styles.packCookies} aria-hidden="true">
                    {Array.from({ length: usd }, (_, i) => <EnergyCookie key={i} className={styles.packCookie} />)}
                  </span>
                  <span className={styles.packAmount}>{(usd * ENERGY_PER_USD).toLocaleString(locale)}</span>
                  <span className={styles.packPrice}>US${usd}</span>
                  <span className={styles.packSoon}>{copy.energy.soon}</span>
                </li>
              ))}
            </ul>
            <p className={styles.supplyStory}>{copy.energy.story}</p>
            <p className={styles.supplyNote}>{copy.energy.future}</p>
          </section>

          <p className={styles.supplyBoundary}>{copy.energy.separate}</p>

          {preview && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => { setSupplyOpen(false); setDemoReward(key => key + 1); setLandedKey(key => key + 1); }}
            >
              {copy.energy.previewReward}
            </button>
          )}
        </div>
      </BottomSheet>
      {demoReward > 0 && <EnergyReward key={demoReward} amount={ENERGY_PER_USD} label={copy.energy.rewardPaid} />}

      <ShopFilterSheet
        key={filterSheetKey}
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={next => browse(() => setFilters(next))}
        items={piecesHere}
        wallet={holdings}
        showOwnership={!onlyOwned}
        copy={copy}
        locale={locale}
      />

      <AppLanguageSheet open={languageOpen} onClose={() => setLanguageOpen(false)} />

      <BottomSheet
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={confirming ? fill(copy.confirmTitle, { item: name(confirming) }) : copy.buy}
      >
        {confirming && (
          <div className={styles.confirm}>
            <p className={styles.confirmFlow} aria-hidden="true">
              <EnergyCookie className={styles.balanceCookie} />
              <span>{state.balance}</span>
              <span className={styles.confirmArrow}>→</span>
              <span>{state.balance - confirming.price}</span>
            </p>
            <p className={styles.confirmBody}>
              {fill(copy.confirmBody, { price: confirming.price, after: state.balance - confirming.price })}
            </p>
            <div className={styles.confirmActions}>
              <button type="button" className={styles.secondary} onClick={() => setConfirming(null)}>{copy.cancel}</button>
              <button type="button" className={styles.primary} disabled={!canTrade} onClick={() => void buy(confirming)}>
                {copy.confirmBuy}
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      <p className={styles.toast} role="status" aria-live="polite" data-shown={notice ? "true" : "false"}>
        {notice}
      </p>
    </div>
  );
}
