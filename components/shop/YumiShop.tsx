"use client";

import { TitleText } from "@/components/foundation/layout/PageTitle";
import {
  ArrowLeft, AudioLines, Badge, BookmarkPlus, Check, ChevronRight, Columns2, Crown, Diamond, Egg, Eye, Gem, Glasses, Globe, KeyRound, Layers,
  LayoutGrid, Lock, Microscope, Moon, Palette, Ribbon, Search, SlidersHorizontal, Smile, Sparkle, Sun, X, type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import RollingNumber from "@/components/foundation/motion/RollingNumber";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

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
import EggShade from "@/components/family/EggShade";
import { listenToEgg } from "@/lib/sound/interfaceSounds";
import { JOURNEY_GIFT } from "@/lib/journey/gift";
import { EGG_ID, HATCHLING_ITEMS, eggNeeds, hatchlingItem, isHatchling } from "@/lib/shop/companionCollection";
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
  COLOUR_FAMILIES,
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
  LIVING_FAMILY_MARKS,
  LIVING_FAMILY_NAMES,
  isLivingSkinItem,
  livingSkinCode,
  livingSkinFamily,
} from "@/lib/shop/livingSkinCollection";
import { keepShopView, readShopView } from "@/lib/shop/rememberedView";
import {
  ENERGY_LANDED_EVENT,
  ENERGY_PER_REVIEWED_WORD,
  ENERGY_PER_SAVED_WORD,
  ENERGY_PER_USD,
  SUPPLY_PACKS_USD,
} from "@/lib/shop/energy";
import { MYTHIC_ITEMS, isMythic } from "@/lib/shop/mythicCollection";
import { NIGHTSCALE_ITEMS, isNightscale, nightscaleItem } from "@/lib/shop/nightscaleCollection";
import { STARWEAVER_ITEMS, isStarweaver, starweaverItem } from "@/lib/shop/starweaverCollection";
import { movesPlainly } from "@/lib/shop/livingPieces";
import { hasSoul } from "@/lib/shop/soulPieces";
import { markScrolling } from "@/lib/shop/scrollQuiet";
import { ShopClosedError, type HatchResult, type ShopWallet, type WardrobeState } from "@/lib/shop/wallet";
import { setWornOutfit } from "@/lib/shop/wornOutfit";
import { after as seatAfter, seat, seatInTurn, seatsFor, type Seat, useBesideFor, withoutResting } from "@/lib/shop/besideHer";
import BesideHer from "@/components/family/BesideHer";
import NameNew from "@/components/family/NameNew";
import SeatChooser, { replacesNote } from "@/components/family/SeatChooser";
import { familyForPreview, formOf, FRIENDSHIPS_IN_ALL, getFamily, tellFamily, useFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";
import { useOwnName } from "@/lib/shop/petCare";
import { tellSky } from "@/lib/shop/soulSigns";

import EnergyCookie from "./EnergyCookie";
import EnergyReward from "./EnergyReward";
import BoutiqueEntrance from "./BoutiqueEntrance";
import ShopStage from "./ShopStage";
import { CollectionStory, ShopCollectionChips, SHOP_COLLECTION_TILES } from "./ShopCollectionSwitch";
import ShopFilterSheet from "./ShopFilterSheet";
import ShopIntroduction from "./ShopIntroduction";
import ShopThumb from "./ShopThumb";
import useLaidShelves from "./useLaidShelves";
import useShopReveal from "./useShopReveal";
import styles from "./YumiShop.module.css";

/* Whoever hatches, shown whole: the games' own reveal, fetched when an egg opens. */
const loadReveal = () => import("@/components/starweaver/RelicReveal");
const RelicReveal = dynamic(loadReveal, { ssr: false });
/* The friendships between pieces (Chi, 2026-12-10): said as one is found on the stand, and all of them in an album. */
const FamilyNotes = dynamic(() => import("@/components/family/FamilyNotes"), { ssr: false });
const FriendsAlbum = dynamic(() => import("@/components/family/FriendsAlbum"), { ssr: false });
/* The card in the middle plays what its piece does (商品卡自己動). */
const LiveCards = dynamic(() => import("./LiveCards"), { ssr: false });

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

const EMPTY_STATE: WardrobeState = { earned: 0, paid: 0, game: 0, spent: 0, balance: 0, owned: [], outfit: {}, egg: null, companions: {}, friends: [], formsSeen: {} };

/** Takes one choice back out of the filters in force. */
/** About how long the shop's name is on its plate, in ems, tracking included. */
const signEms = (name: string) =>
  Array.from(name).reduce((sum, character) => sum + (character > "\u1100" ? 1.07 : 0.68), 0);

const without = (group: FilterGroup, option: string) => (current: ShopFilters) => choose(current, group, option);

/** Each department's mark on its tab (Chi, 2026-12-07: 一條導航). */
const DEPARTMENT_ICONS: Record<ShopDepartment | "all", LucideIcon> = {
  all: LayoutGrid, material: Microscope, eyes: Eye, eyewear: Glasses, earrings: Gem, brow: Sparkle,
  necklace: Diamond, head: Crown, neck: Ribbon, pin: Badge, mouth: Smile, charm: KeyRound,
};

/** How long a press must be held to set a piece beside the look (左右對照試穿). */
const LONG_PRESS_MS = 460;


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
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  /* Side by side: the piece set beside the look, and the one it is set
     against (none: the look as it stands without it). */
  const [comparePick, setComparePick] = useState<{ left: ShopItem | null; right: ShopItem } | null>(null);
  const press = useRef<{ id: string; timer: number; x: number; y: number; fired: boolean } | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const pendingWrite = useRef<Promise<boolean> | null>(null);
  const wardrobeRevision = useRef(0);
  const [confirming, setConfirming] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  /** Who has just hatched, shown whole; and how putting it on is going. */
  const [hatchedId, setHatchedId] = useState<string | null>(null);
  /* What the database answered, kept from the page until the egg has opened:
     its shelf, its name on the bar and the wardrobe's count would all say who
     is inside while it is still rocking. */
  const unopened = useRef<HatchResult | null>(null);
  /** The wardrobe it came with, for a press on "Wear it" before the page has taken that in. */
  const cameWith = useRef<WardrobeState | null>(null);
  /* Left before it opened: the shell comes off Yumi everywhere all the same. */
  useEffect(() => () => {
    const left = unopened.current;
    unopened.current = null;
    if (left && !preview) setWornOutfit(left.state.outfit);
  }, [preview]);
  const [hatchedWear, setHatchedWear] = useState<"wearing" | "worn" | "failed" | null>(null);
  /* A little one put on here with every seat beside her taken (Chi,
     2026-12-19: 商店穿上也一樣問): who goes home, asked over the reveal for
     one just hatched (`hatchedSeat`, before it is put on) and in a sheet for
     the rest (`seating`, once it is on: closing it keeps the new one home). */
  const [hatchedSeat, setHatchedSeat] = useState<Seat | null>(null);
  const [naming, setNaming] = useState(false);
  const ownName = useOwnName();
  const [seating, setSeating] = useState<Seat[]>([]);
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
  /* The pieces know the sky she stands under here, the reader's choice of it
     too; away from the shop they go back to the real one (soulSigns.ts). */
  useEffect(() => { tellSky(scene); }, [scene]);
  useEffect(() => () => tellSky(null), []);
  useEffect(() => {
    if (availability !== "open") return;
    if (preview) familyForPreview({ companions: state.companions, friends: getFamily().friends, egg: state.egg });
    else tellFamily(state);
  }, [state, availability, preview]);
  const friendsFound = useFamily().friends.length;
  const [albumOpen, setAlbumOpen] = useState(false);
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
  /* Yumi is built behind the doors (Chi, 2026-12-19: 門後先做好 Yumi), as
     soon as what she wears is known: the doors and the lights are the
     compositor's, so her build does not catch them. The shop's moving
     cards wait until she is dressed (LiveCards). */
  const [dressed, setDressed] = useState(false);
  const onDressed = useCallback(() => setDressed(true), []);
  const topRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLElement>(null);
  useShopReveal(catalogRef, `.${styles.grid} > li, .${styles.shelfRow} > li`);
  useLaidShelves(catalogRef, `.${styles.shelf}`, !scanning && availability !== "loading");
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

  /* Where the reader left the shop, found again (Chi, 2026-12-07: 記住篩選),
     unless a link asked for a collection; kept from then on. */
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const view = readShopView();
    startTransition(() => {
      if (view) {
        setCategory(view.department);
        if (startCollection === "all") setCollection(view.collection);
        setOnlyOwned(view.wardrobe);
        setFilters(view.filters);
        const changed = view.department !== "all" || view.wardrobe || activeCount(view.filters) > 0 || (startCollection === "all" && view.collection !== "all");
        if (changed) setNotice(copy.browse.remembered);
      }
      setRestored(true);
    });
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (restored) keepShopView({ department: category, collection, wardrobe: onlyOwned, filters });
  }, [restored, category, collection, onlyOwned, filters]);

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
  /* Whoever came out of an egg (Chi, 2026-12-10: 會孵化的蛋), and the seven
     places waiting for the rest, with the egg that brings them. */
  const hatched = useMemo(() => HATCHLING_ITEMS.filter(item => owned.has(item.id)), [owned]);
  const unhatched = useMemo(() => HATCHLING_ITEMS.filter(item => !owned.has(item.id)), [owned]);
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
    ...filters.texture.map(family => ({ key: family, label: LIVING_FAMILY_NAMES[family][language], remove: without("texture", family) })),
    ...filters.finish.map(finish => ({ key: finish, label: refine.finishes[finish], remove: without("finish", finish) })),
  ];
  /* The shop window (Chi, 2026-10-24: "先看櫥窗，再看全部"): with no
     department chosen, each department shows a shelf of its range, the new
     arrivals first, and "See all" opens the department's full grid. A
     filter turns it into that grid: the sheet promised a number of pieces,
     and the grid is where all of them are. */
  const showcase = !onlyOwned && !newOnly && category === "all" && filterCount === 0 && !filters.query.trim();
  const newShelf = useMemo(
    () => showcase ? shelfPicks(groups.flatMap(group => group.items).filter(isNewArrival), NEW_SHELF_SIZE, item => departmentFor(item.slot)) : [],
    [showcase, groups],
  );
  const newCount = useMemo(() => groups.reduce((count, group) => count + group.items.filter(isNewArrival).length, 0), [groups]);
  /* Each tab's count: what it would show under everything else chosen. */
  const tabCounts = useMemo(() => {
    const everywhere = browseShop({ department: "all", collection, newOnly, ownedOnly: onlyOwned, owned });
    const counts = Object.fromEntries(everywhere.map(group => [group.key, applyFilters(group.items, filters, holdings).length])) as Partial<Record<ShopDepartment, number>>;
    return { ...counts, all: Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0) } as Partial<Record<ShopDepartment | "all", number>>;
  }, [collection, newOnly, onlyOwned, owned, filters, holdings]);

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
  function search(query: string) {
    setFilters(current => ({ ...current, query }));
  }
  function closeSearch() {
    setSearching(false);
    search("");
  }
  useEffect(() => { if (searching) searchRef.current?.focus(); }, [searching]);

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
      markScrolling(performance.now(), read());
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

  /* Side by side (Chi, 2026-12-07: 左右對照試穿): the look as it stands
     without the pieces compared (what she wears under their slots), with
     each of them on. */
  const comparison = useMemo(() => {
    if (!comparePick) return null;
    const base: YumiOutfit = { ...draft };
    for (const piece of [comparePick.right, comparePick.left]) {
      if (!piece) continue;
      if (worn[piece.slot]) base[piece.slot] = worn[piece.slot];
      else delete base[piece.slot];
    }
    const on = (piece: ShopItem | null) => (piece ? { ...base, [piece.slot]: piece.id } : base);
    return { left: on(comparePick.left), right: on(comparePick.right) };
  }, [comparePick, draft, worn]);
  /* The same three beside her as on the homes (Chi, 2026-12-19: 進入商店時
     yumi 也應該保持相同寵物佩戴設置); one tried on or picked comes first. */
  const stand = useBesideFor(draft, worn, selectedId);
  const compared = useMemo(() => {
    if (!comparison || !comparePick) return null;
    const keep = new Set([comparePick.left?.id, comparePick.right.id]);
    const resting = stand.resting.filter(id => !keep.has(id));
    return { left: withoutResting(comparison.left, resting), right: withoutResting(comparison.right, resting) };
  }, [comparison, comparePick, stand.resting]);
  const stageLight = livingSkinFamily((comparison ? comparison.right.material ?? comparison.left.material : draft.material) ?? "") ?? null;

  function startCompare(item: ShopItem) {
    if (availability !== "open") return;
    setComparePick(current => {
      if (!current) { setNotice(copy.specimen.compareHint); return { left: null, right: item }; }
      if (current.right.id === item.id) return current;
      return { left: current.right, right: item };
    });
  }
  function chooseSide(side: "left" | "right") {
    if (!comparison || !comparePick) return;
    const piece = side === "left" ? comparePick.left : comparePick.right;
    setDraft(comparison[side]);
    if (piece) setSelectedId(piece.id);
    setComparePick(null);
  }

  /* A long press on a card sets it beside the look, and so does a tap once
     two stand side by side; the click a long press ends in is not a try-on. */
  function pressDown(item: ShopItem, event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (press.current) window.clearTimeout(press.current.timer);
    const held = { id: item.id, x: event.clientX, y: event.clientY, fired: false, timer: 0 };
    held.timer = window.setTimeout(() => {
      held.fired = true;
      navigator.vibrate?.(8);
      startCompare(item);
    }, LONG_PRESS_MS);
    press.current = held;
  }
  function pressMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const held = press.current;
    if (held && !held.fired && Math.hypot(event.clientX - held.x, event.clientY - held.y) > 10) {
      window.clearTimeout(held.timer);
      press.current = null;
    }
  }
  function pressEnd() {
    const held = press.current;
    if (held && !held.fired) { window.clearTimeout(held.timer); press.current = null; }
  }
  function cardClick(item: ShopItem) {
    const held = press.current;
    press.current = null;
    if (held?.fired && held.id === item.id) return;
    // While two stand side by side, a tap sets the piece beside the last one.
    if (comparePick) startCompare(item);
    else tryOn(item);
  }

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

  async function save(outfit: YumiOutfit, after: WardrobeState, message: string, placed?: { seat: Seat; goingHome: string | null }) {
    const saved = await wallet.wear(outfitToKeep(outfit, after.outfit, new Set(after.owned)));
    // Seated as she is dressed: the homes never show a new one resting for a moment first.
    const coming = seatsFor(after.outfit, saved.outfit);
    if (placed) {
      const now = seat(placed.seat, placed.goingHome);
      setSeating(seatInTurn(coming.filter(one => one.id !== placed.seat.id).map(one => seatAfter(one, now))));
    } else setSeating(seatInTurn(coming));
    setState(saved);
    if (!preview) setWornOutfit(saved.outfit);
    setNotice(message);
  }
  /* The sheet's answer for its first: then the next, if one is still to be asked about. */
  function seatChosen(goingHome: string | null) {
    const [first, ...rest] = seating;
    if (!first) return;
    const now = seat(first, goingHome);
    setSeating(seatInTurn(rest.map(one => seatAfter(one, now))));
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

  /* The words are counted by the database, and it chooses who comes out; the
     egg's id lets a lost answer be asked for again. */
  function hatch() {
    const egg = state.egg;
    if (!egg || egg.words < egg.needed || !canTrade || pendingWrite.current) return;
    void runWrite(async () => {
      const [result, shown] = await Promise.all([wallet.hatch(egg.id), loadReveal().then(() => true, () => false)]);
      if (!result.item) { setState(result.state); setNotice(eggHint); return; }
      unopened.current = result;
      cameWith.current = result.state;
      setHatchedWear(null);
      if (shown) { setHatchedId(result.item); return; }
      // No signal for the scene it opens in: said in words.
      tellHatched();
      setNotice(`${copy.egg.revealTitle} ${shopItem(result.item)?.names[language] ?? ""}`);
    });
  }
  function tellHatched() {
    const result = unopened.current;
    if (!result) return;
    unopened.current = null;
    setState(result.state);
    setDraft(current => Object.fromEntries(Object.entries(current).filter(([, id]) => id !== EGG_ID)));
    if (!preview) setWornOutfit(result.state.outfit);
    if (result.item) setSelectedId(result.item);
  }
  function leaveHatched() {
    tellHatched();
    setNaming(false);
    setHatchedSeat(null);
    setHatchedId(null);
  }
  /* On its way home: what it will be called, asked once (Chi, 2026-12-31: 幫牠取名字). */
  function nameHatched() {
    if (!hatchedId || naming || ownName(hatchedId)) { leaveHatched(); return; }
    tellHatched();
    setHatchedSeat(null);
    setNaming(true);
  }
  function wearHatched(goingHome?: string | null) {
    const item = shopItem(hatchedId);
    if (!item || pendingWrite.current) return;
    /* Its key is there a frame or more before this page has been drawn again with
       it among hers. Pressed in between, it was left out as somebody else's, and
       the reveal said she wore it (2026-12-28). */
    tellHatched();
    const mine = state.owned.includes(item.id) ? state : cameWith.current ?? state;
    const withItem = { ...mine.outfit, [item.slot]: item.id };
    // Every seat beside her taken: asked on the reveal first.
    const [first] = seatsFor(mine.outfit, withItem);
    if (first?.full && goingHome === undefined) { setHatchedSeat(first); return; }
    setHatchedSeat(null);
    setHatchedWear("wearing");
    void runWrite(async () => {
      await save(withItem, mine, copy.saved, first ? { seat: first, goingHome: goingHome ?? null } : undefined);
      setDraft(withItem);
    }).then(done => setHatchedWear(done ? "worn" : "failed"));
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
  let primary: { label: string; action?: "buy" | "save" | "hatch"; disabled: boolean; done?: boolean };
  const eggReady = !!state.egg && state.egg.words >= state.egg.needed;
  let shortBy = 0;
  if (selected && !owned.has(selected.id) && draft[selected.slot] === selected.id) {
    shortBy = Math.max(0, selected.price - state.balance);
    primary = {
      label: copy.buy,
      action: "buy",
      disabled: !canTrade || shortBy > 0,
    };
  } else if (selected?.id === EGG_ID && eggReady) {
    primary = { label: copy.egg.hatch, action: "hatch", disabled: !canTrade };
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

  const nextEggNeeds = eggNeeds(hatched.length);
  const eggHint = fill(copy.egg.hint, { needed: (state.egg?.needed ?? nextEggNeeds).toLocaleString(locale) });
  const eggProgress = state.egg ? fill(copy.egg.progress, { count: state.egg.words.toLocaleString(locale), needed: state.egg.needed.toLocaleString(locale) }) : "";

  /** One piece: its picture on its collection's light, the new mark, what
   * it costs or that it is owned. Tapping tries it on, or takes it off. */
  function card(item: ShopItem) {
    const trying = draft[item.slot] === item.id;
    const wearing = worn[item.slot] === item.id;
    const family = livingSkinFamily(item.id);
    return (
      <button
        type="button"
        className={styles.card}
        data-holo-frame=""
        data-collection={collectionOf(item)}
        data-mythic={isMythic(item.id) ? "owned" : undefined}
        data-relic={isStarweaver(item.id) ? "owned" : undefined}
        data-nightscale={isNightscale(item.id) ? "owned" : undefined}
        data-specimen={family}
        data-hatchling={isHatchling(item.id) ? "true" : undefined}
        data-alive={hasSoul(item.id) ? "soul" : movesPlainly(item.id) ? "true" : undefined}
        data-live-card={family || hasSoul(item.id) || movesPlainly(item.id) ? item.id : undefined}
        data-compared={comparePick?.right.id === item.id || comparePick?.left?.id === item.id ? "true" : undefined}
        data-coach-target="shop-item"
        aria-pressed={trying}
        disabled={busy || availability !== "open"}
        onClick={() => cardClick(item)}
        onPointerDown={event => pressDown(item, event)}
        onPointerMove={pressMove}
        onPointerUp={pressEnd}
        onPointerCancel={pressEnd}
        onPointerLeave={pressEnd}
        onContextMenu={event => { if (press.current?.fired) event.preventDefault(); }}
      >
        {family ? (
          /* A specimen's plate (Chi, 2026-12-07: 標本卡片): the skin under a
             lens with a reticle, its catalogue number, and a live light. */
          <span className={styles.specimenPlate} aria-hidden="true">
            <ShopThumb item={item} className={`${styles.thumb} ${styles.specimenLens}`} />
            <span className={styles.specimenCode}>{livingSkinCode(item.id)}</span>
            <span className={styles.specimenLive}><i />{copy.specimen.live}</span>
          </span>
        ) : <ShopThumb item={item} className={styles.thumb} />}
        {/* One that moves on her (Chi, 2026-12-08: 活), or that has a soul: it keeps
            its own hours and knows who it is worn with (2026-12-10: 有靈魂). */}
        {(hasSoul(item.id) || movesPlainly(item.id)) && (
          <span className={styles.aliveBadge}><i aria-hidden="true" />{hasSoul(item.id) ? copy.specimen.soul : copy.specimen.alive}</span>
        )}
        {isHatchling(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-hatchling="true">{copy.egg.limited}</span>}
        {isNewArrival(item) && !isHatchling(item.id) && !trying && !wearing && <span className={styles.newBadge}>{collectionCopy.newItem}</span>}
        {item.id === JOURNEY_GIFT && !trying && !wearing && <span className={styles.limitedBadge} data-relic="true">{t.stay.journey.giftTitle}</span>}
        {isMythic(item.id) && !trying && !wearing && <span className={styles.limitedBadge}>{copy.vault.limited}</span>}
        {isStarweaver(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-relic="true">{copy.relics.limited}</span>}
        {isNightscale(item.id) && !trying && !wearing && <span className={styles.limitedBadge} data-nightscale="true">{copy.nightscale.limited}</span>}
        {(trying || wearing) && (
          <span className={styles.tag} data-wearing={wearing ? "true" : "false"}>
            {wearing ? copy.wearing : copy.tryingOn}
          </span>
        )}
        <span className={styles.cardName}>{name(item)}</span>
        {/* The instrument it was seen by; its texture is already in its name. */}
        {family && (
          <span className={styles.specimenData} aria-hidden="true">
            <span className={styles.specimenMarks}>{LIVING_FAMILY_MARKS[family].instrument} · {LIVING_FAMILY_MARKS[family].reading}</span>
          </span>
        )}
        <span className={styles.price}>
          {item.id === EGG_ID && state.egg
            ? <><Egg size={13} strokeWidth={2} aria-hidden="true" />{eggProgress}</>
            : owned.has(item.id)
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
        <ShopThumb item={item} className={styles.thumb} sealed />
        <span className={styles.cardName} aria-hidden="true">? ? ?</span>
        <span className={styles.price}><Lock size={12} strokeWidth={2.2} aria-hidden="true" />{copy.vault.locked}</span>
      </button>
    );
  }

  /** Who is still in an egg: a shadow of them, never a name or a try-on. */
  function unhatchedCard(item: ShopItem) {
    return (
      <button
        type="button"
        className={styles.card}
        data-holo-frame=""
        data-hatchling="sealed"
        aria-label={`${copy.egg.locked} · ${copy.egg.title}`}
        onClick={() => setNotice(eggHint)}
      >
        <ShopThumb item={item} className={styles.thumb} sealed={isCosmic ? "night" : true} />
        <span className={styles.cardName} aria-hidden="true">? ? ?</span>
        <span className={styles.price}><Egg size={12} strokeWidth={2.2} aria-hidden="true" />{copy.egg.locked}</span>
      </button>
    );
  }

  /** The egg itself: the words it has had, in three parts, what its shell
   * has let out so far, and the key that gets one or opens it. Nothing
   * left to hatch, no egg. */
  function eggCard() {
    const item = shopItem(EGG_ID);
    if (!item || (!state.egg && !unhatched.length)) return null;
    const egg = state.egg;
    const left = egg ? egg.needed - egg.words : 0;
    const needed = egg?.needed ?? nextEggNeeds;
    const words = egg?.words ?? 0;
    // A third of the egg in at most nine splinters: 3 → 1 each, 9 → 3, 27 → 9, and 81 → 9 of three words.
    const third = needed / 3, splinters = Math.max(1, Math.min(9, Math.round(third))), each = third / splinters;
    const marks = [Palette, AudioLines, Egg];
    return (
      <li className={styles.eggCard} data-state={!egg ? "none" : eggReady ? "ready" : "waiting"}>
        <span className={styles.eggPicture} style={{ "--egg-warm": Math.min(1, words / needed) } as CSSProperties}><span className={styles.eggThumb}><ShopThumb item={item} className={styles.eggImage} /><EggShade egg={egg} /></span></span>
        <div className={styles.eggText}>
          <strong>{name(item)}</strong>
          {egg && (
            <span
              className={styles.eggWords} role="progressbar" aria-label={name(item)}
              aria-valuemin={0} aria-valuemax={needed} aria-valuenow={words} aria-valuetext={eggProgress}
            >
              {marks.map((Mark, part) => (
                <span key={part} data-full={words >= third * (part + 1) ? "true" : undefined}>
                  <span style={{ "--splinters": Math.min(3, splinters) } as CSSProperties}>
                    {Array.from({ length: splinters }, (_, i) => (
                      <i key={i} style={{ "--kept": Math.max(0, Math.min(1, (words - part * third) / each - i)) } as CSSProperties} />
                    ))}
                  </span>
                  <Mark size={13} strokeWidth={2.2} aria-hidden="true" />
                </span>
              ))}
            </span>
          )}
          <p>{!egg ? eggHint : eggReady ? copy.egg.ready : plural(left, locale, copy.egg.leftOne, copy.egg.leftOther, { count: left })}</p>
          {egg && !eggReady && <p className={styles.eggClue}>{egg.voice ? copy.egg.clueVoice : egg.tone ? copy.egg.clueColour : copy.egg.clueNone}</p>}
          <span className={styles.eggKeys}>
            {!egg ? (
              <button type="button" className={styles.eggKey} disabled={!canTrade} onClick={() => {
                if (state.balance < item.price) {
                  setNotice(plural(item.price - state.balance, locale, copy.shortOne, copy.shortOther, { count: item.price - state.balance }));
                } else setConfirming(item);
              }}>
                {copy.egg.bring}<EnergyCookie className={styles.priceCookie} />{item.price}
              </button>
            ) : eggReady ? (
              <button type="button" className={styles.eggKey} disabled={!canTrade} aria-busy={busy} onClick={hatch}>
                {busy ? copy.egg.hatching : copy.egg.hatch}
              </button>
            ) : null}
            {egg?.voice && (
              <button type="button" className={styles.eggListen} onClick={() => egg.voice && listenToEgg(egg.voice)}>
                <AudioLines size={15} strokeWidth={2.2} aria-hidden="true" />{copy.egg.listen}
              </button>
            )}
          </span>
        </div>
      </li>
    );
  }

  /** The egg's shelf: the egg and all seven in the showcase, only the hatched in the wardrobe. */
  function eggShelf(onlyHatched: boolean) {
    const egg = onlyHatched && !state.egg ? null : eggCard();
    if (onlyHatched && !hatched.length && !egg) return null;
    return (
      <section aria-labelledby="shop-shelf-egg" className={styles.shelf} data-egg="true">
        <header className={styles.shelfHeading}>
          <h3 id="shop-shelf-egg">
            {copy.egg.title}{" "}
            <span>{fill(copy.egg.collected, { count: hatched.length.toLocaleString(locale), total: HATCHLING_ITEMS.length })}</span>
            <small>{copy.egg.note}</small>
          </h3>
        </header>
        <ul className={styles.shelfRow}>
          {egg}
          {hatched.map(item => <li key={item.id}>{card(item)}</li>)}
          {!onlyHatched && unhatched.map(item => <li key={item.id}>{unhatchedCard(item)}</li>)}
        </ul>
      </section>
    );
  }

  /** The way into the album of friendships, with how many have been found. */
  function friendsShelf() {
    const words = t.family;
    return (
      <section className={styles.shelf} aria-labelledby="shop-shelf-friends">
        <button type="button" className={styles.friendsKey} onClick={() => setAlbumOpen(true)}>
          <span className={styles.friendsPair} aria-hidden="true">
            <ShopThumb item={shopItem("pal-fox")!} className={styles.friendsThumb} />
            <ShopThumb item={shopItem("pal-red-panda")!} className={styles.friendsThumb} />
          </span>
          <span className={styles.friendsText}>
            <strong id="shop-shelf-friends">{words.album} <span>{fill(words.count, { count: friendsFound.toLocaleString(locale), total: FRIENDSHIPS_IN_ALL.toLocaleString(locale) })}</span></strong>
            <small>{words.albumNote}</small>
          </span>
          <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </section>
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
        <ShopThumb item={item} className={styles.thumb} sealed />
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
        <ShopThumb item={item} className={styles.thumb} sealed />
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
    <div ref={pageRef} role="main" className={styles.page} data-own-arrival="" data-holo={scanning ? "scan" : "done"}>
      {scanning && <BoutiqueEntrance title={copy.title} cosmic={isCosmic} onDone={endHolo} />}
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
            <h1 ref={signRef} className={styles.sign} data-holo-frame="" style={{ "--sign-ems": signEms(copy.title) } as CSSProperties}>
              <span className={styles.signHooks} aria-hidden="true" />
              {/* The gilt name runs its letters into place (Chi, 2026-11-15). */}
              <span className={styles.signName}><TitleText text={copy.title} clipped /></span>
              <span className={styles.signOrbit} aria-hidden="true">
                <span className={styles.signLights}><i /><i /><i /></span>
                {/* Its second half goes, whole, where the plate has no room for both. */}
                <span className={styles.signPlace}>
                  {copy.station.orbit.split(/(?=\s?[·・])/).map(part => <span key={part}>{part}</span>)}
                </span>
              </span>
            </h1>
          </div>
          <div className={styles.tools}>
            <button
              type="button"
              className={styles.language}
              aria-label={`${copy.language}: ${getInterfaceLanguageMeta(language).endonym} (${getInterfaceLanguageMeta(language).badge})`}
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
          outfit={stand.outfit}
          isCosmic={isCosmic}
          scene={scene}
          celebrateKey={celebrateKey}
          holdScene={availability === "loading"}
          onDressed={onDressed}
          arrival={entrance ? "velvet" : "beam"}
          light={stageLight}
          pets={<BesideHer place="stand" className={styles.petKey} beside={stand.beside} resting={stand.resting} ripe={stand.ripe} shown />}
          compare={compared && comparePick ? {
            left: compared.left,
            right: compared.right,
            leftLabel: comparePick.left ? name(comparePick.left) : copy.specimen.now,
            rightLabel: name(comparePick.right),
            onChoose: chooseSide,
            onEnd: () => setComparePick(null),
            labels: {
              choose: copy.specimen.choose,
              end: copy.specimen.endCompare,
              comparing: fill(copy.specimen.comparing, { a: comparePick.left ? name(comparePick.left) : copy.specimen.now, b: name(comparePick.right) }),
            },
          } : null}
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

        {/* One bar (Chi, 2026-12-07: 一條導航), stuck under the shrunk stand:
            every department with its mark and how many it holds, the name
            search and the filter sheet; under it, the quick filters, always
            in view (常駐快篩列): shop or wardrobe, what can be bought now,
            the new, the collections and the colours. */}
        <nav ref={navRef} className={styles.nav} aria-label={copy.browse.all}>
          <div className={styles.navBar}>
            {searching ? (
              <label className={styles.searchField}>
                <Search size={16} strokeWidth={1.9} aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  enterKeyHint="search"
                  value={filters.query}
                  placeholder={copy.browse.searchHint}
                  aria-label={copy.browse.search}
                  onChange={event => search(event.target.value)}
                  onKeyDown={event => { if (event.key === "Escape") closeSearch(); }}
                />
                <button type="button" className={styles.searchClose} aria-label={copy.browse.clearSearch} onClick={closeSearch}>
                  <X size={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </label>
            ) : (
              <div className={styles.tabs} role="group" aria-label={copy.browse.all} data-holo-frame="">
                {(["all", ...SHOP_DEPARTMENTS] as const).map(key => {
                  const Icon = DEPARTMENT_ICONS[key];
                  const count = tabCounts[key] ?? 0;
                  return (
                    <button key={key} type="button" className={styles.tab} aria-pressed={!newOnly && category === key} data-empty={count === 0 ? "true" : undefined} onClick={() => chooseDepartment(key)}>
                      <Icon className={styles.tabIcon} size={15} strokeWidth={1.8} aria-hidden="true" />
                      {key === "all" ? copy.browse.all : copy.browse.departments[key]}
                      {" "}<span className={styles.tabCount}>{count.toLocaleString(locale)}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {!searching && (
              <button type="button" className={styles.navKey} aria-label={copy.browse.search} title={copy.browse.search} onClick={() => setSearching(true)}>
                <Search size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className={styles.navKey}
              aria-label={copy.browse.filters}
              title={copy.browse.filters}
              aria-haspopup="dialog"
              onClick={() => { setFilterSheetKey(key => key + 1); setFiltersOpen(true); }}
            >
              <SlidersHorizontal size={18} strokeWidth={1.7} aria-hidden="true" />
              {filterCount > 0 && <span className={styles.filterCount}>{filterCount}</span>}
            </button>
          </div>

          <div className={styles.quick} role="group" aria-label={copy.browse.quick}>
            <div className={styles.wardrobeSwitch} role="group" aria-label={copy.title}>
              <button type="button" aria-pressed={!onlyOwned} onClick={() => chooseView(false)}>{copy.browse.shopView}</button>
              <button type="button" aria-pressed={onlyOwned} onClick={() => chooseView(true)}>{copy.browse.wardrobe}<span>{state.owned.length}</span></button>
            </div>
            {!onlyOwned && (
              <>
                <button type="button" className={styles.quickChip} aria-pressed={filters.ownership === "affordable"} onClick={() => browse(() => setFilters(current => choose(current, "ownership", "affordable")))}>
                  <EnergyCookie className={styles.priceCookie} />{refine.ownerships.affordable}
                </button>
                <button type="button" className={styles.quickChip} aria-pressed={filters.ownership === "unowned"} onClick={() => browse(() => setFilters(current => choose(current, "ownership", "unowned")))}>
                  {refine.ownerships.unowned}
                </button>
                <button type="button" className={styles.quickChip} aria-pressed={newOnly} onClick={() => browse(() => setNewOnly(value => !value))}>
                  {copy.browse.newArrivals}
                </button>
                <ShopCollectionChips
                  collection={collection}
                  onChoose={next => browse(() => setCollection(next))}
                  copy={copy.boutique}
                  labels={collectionCopy.labels}
                />
              </>
            )}
            <span className={styles.quickDots} role="group" aria-label={refine.colour}>
              {COLOUR_FAMILIES.map(family => (
                <button
                  key={family}
                  type="button"
                  className={styles.quickDot}
                  aria-pressed={filters.colour.includes(family)}
                  aria-label={refine.colours[family]}
                  title={refine.colours[family]}
                  style={{ background: COLOUR_SWATCHES[family] }}
                  onClick={() => browse(() => setFilters(current => choose(current, "colour", family)))}
                />
              ))}
            </span>
          </div>
        </nav>

        {!onlyOwned && (
          <CollectionStory collection={collection} onClear={() => browse(() => setCollection("all"))} copy={copy.boutique} />
        )}

        <div ref={resultsRef} className={styles.results} data-new-only={newOnly}>
          <div className={styles.summary}>
            <h2 className={styles.catalogSummary}>
              {filters.query.trim() ? fill(copy.browse.searchResult, { query: filters.query.trim() })
                : newOnly ? copy.browse.newArrivals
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

          {shownCount === 0 && !(onlyOwned && (vaultOwned.length || relicsOwned.length || nightscaleOwned.length || hatched.length)) ? (
            filters.query || filterCount > 0 ? (
              /* Nothing left under a search or the filters: say so, and the
                 one key that takes them off. */
              <div className={styles.empty}>
                <p>{refine.none}</p>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => browse(() => { setFilters(NO_FILTERS); setSearching(false); })}
                >
                  {filterCount > 0 ? copy.browse.clear : copy.browse.clearSearch}
                </button>
              </div>
            ) : <p className={styles.empty}>{onlyOwned ? copy.emptyOwned : copy.empty}</p>
          ) : showcase ? (
            <>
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
              {eggShelf(false)}
              {friendsShelf()}
              {vaultShelf(false)}
              {relicsShelf(false)}
              {nightscaleShelf(false)}
              {/* A department that is only the new arrivals (the skins) is the shelf above already. */}
              {groups.filter(group => !(newShelf.length > 0 && group.items.every(isNewArrival))).map(group => (
                <section key={group.key} aria-labelledby={`shop-department-${group.key}`} className={styles.shelf} data-specimens={group.items.every(item => isLivingSkinItem(item.id)) ? "true" : undefined}>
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
            {onlyOwned && eggShelf(true)}
            {onlyOwned && friendsShelf()}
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
                  {selected.id === EGG_ID && state.egg
                    ? eggProgress
                    : owned.has(selected.id)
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
          {selected && !comparePick && (
            <button type="button" className={`${styles.secondary} ${styles.compareKey}`} aria-label={copy.specimen.compare} title={copy.specimen.compare} onClick={() => startCompare(selected)}>
              <Columns2 size={17} strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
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
              onClick={() => { if (primary.action === "buy" && selected) setConfirming(selected); else if (primary.action === "hatch") hatch(); else if (primary.action === "save") putOn(); }}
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
                <strong><EnergyCookie className={styles.priceCookie} />+{ENERGY_PER_REVIEWED_WORD}</strong>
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
        language={language}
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

      <BottomSheet
        open={seating.length > 0 && !hatchedId}
        onClose={() => seatChosen(null)}
        title={t.family.besideTitle}
      >
        {seating[0] && (
          <SeatChooser
            key={seating[0].id}
            seat={seating[0]}
            name={ownName(seating[0].id) ?? formName(seating[0].id, formOf(seating[0].id), language)}
            on="sheet"
            onPick={goingHome => seatChosen(goingHome)}
            onKeepHome={() => seatChosen(null)}
          />
        )}
      </BottomSheet>

      {hatchedId && (() => {
        const item = hatchlingItem(hatchedId);
        if (!item) return null;
        const words = t.hangyumi.nightscale;
        return (
          <RelicReveal
            item={item}
            collection="companion"
            language={language}
            labels={{
              waiting: copy.egg.hatching,
              title: copy.egg.revealTitle,
              seal: fill(copy.egg.revealSeal, { count: (hatched.length + (owned.has(item.id) ? 0 : 1)).toLocaleString(locale), total: HATCHLING_ITEMS.length }),
              wear: words.wear, wearing: words.wearing, worn: words.worn, wearFailed: words.wearFailed, carryOn: words.carryOn,
              close: copy.egg.close,
              wearNote: replacesNote(worn, item, { replaces: t.family.replaces, slots: copy.browse.departments }, language, ownName),
            }}
            wear={hatchedWear}
            isWorn={hatchedWear === "worn" || worn[item.slot] === item.id}
            onWear={() => wearHatched()}
            onHatched={tellHatched}
            onCarryOn={nameHatched}
            // It goes by itself once it has been put on; closed before that, it is closed.
            onClose={hatchedWear === "worn" ? nameHatched : leaveHatched}
            choose={naming ? <NameNew pet={item.id} onDone={leaveHatched} /> : hatchedSeat && (
              <SeatChooser
                seat={hatchedSeat}
                name={ownName(item.id) ?? formName(item.id, formOf(item.id), language)}
                on="reveal"
                busy={busy}
                onPick={goingHome => wearHatched(goingHome)}
                onKeepHome={() => wearHatched(null)}
                onBack={() => setHatchedSeat(null)}
              />
            )}
          />
        );
      })()}

      {availability === "open" && !scanning && !reducedMotion && dressed && <LiveCards />}
      {availability === "open" && <FamilyNotes onAlbum={() => setAlbumOpen(true)} />}
      {albumOpen && <FriendsAlbum onClose={() => setAlbumOpen(false)} />}

      <p className={styles.toast} role="status" aria-live="polite" data-shown={notice ? "true" : "false"}>
        {notice}
      </p>
    </div>
  );
}
