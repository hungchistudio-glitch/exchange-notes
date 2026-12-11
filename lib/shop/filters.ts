import { toTraditional } from '@/lib/chinese/toTraditional';

import { SHOP_COUNTRIES, type ShopCountry, type ShopItem } from './catalog';
import { shelfPicks } from './browsing';
import { isCompanion } from './companionCollection';
import { FINISH_KINDS, finishOf, type Finish } from './finishes';
import { LIVING_FAMILIES, LIVING_FAMILY_NAMES, isLivingSkinItem, livingSkinFamily, type LivingFamilyKey } from './livingSkinCollection';

/*
 * The shop's filters (Chi, 2026-10-24): price, ownership and what can be
 * bought now, colour, origin, and an order; since 2026-12-07 (Chi: 依質感和
 * 光澤篩, 名稱搜尋) also a skin's texture, a piece's finish, and a name
 * searched for in every language. Within a group, choices widen the
 * selection (any of them); across groups, they narrow it (all of them).
 * Ownership and order are one choice each.
 */

/* ------------------------------------------------------------- price */

/**
 * A price band, written as its numbers: "0-24" (24 and under), "27-39",
 * "243-" (243 and over). Bands come from the prices actually in view
 * (priceBandsFor), so a skin's 150 to 273 is split as finely as an earring's
 * 18 to 60; a band chosen in one view still means its numbers in another.
 */
export type PriceBand = string;

function bounds(band: PriceBand): readonly [number, number] {
  const [low, high] = band.split('-');
  return [Number(low) || 0, high === '' || high === undefined ? Infinity : Number(high)];
}

export function inPriceBand(price: number, band: PriceBand) {
  const [low, high] = bounds(band);
  return price >= low && price <= high;
}

/** "≤ 24", "27–39", "243+": numbers, the same in every language. */
export function priceBandLabel(band: PriceBand) {
  const [low, high] = bounds(band);
  return low === 0 ? `≤ ${high}` : high === Infinity ? `${low}+` : low === high ? `${low}` : `${low}–${high}`;
}

/**
 * Up to four bands with about as many pieces in each, cut where the prices
 * in view change, and a fifth above a jump in price: the first open below,
 * the last open above, so every price in view is in exactly one.
 */
export function priceBandsFor(items: readonly { price: number }[], most = 4): PriceBand[] {
  const prices = items.map(item => item.price).sort((a, b) => a - b);
  if (!prices.length) return [];
  const distinct = [...new Set(prices)];
  if (distinct.length <= most) {
    return distinct.map((price, i) => (i === 0 ? `0-${price}` : i === distinct.length - 1 ? `${price}-` : `${price}-${price}`));
  }
  // The first price of each quarter starts a band; equal prices stay together.
  const starts: number[] = [prices[0]];
  for (let q = 1; q < most; q += 1) {
    const at = prices[Math.min(prices.length - 1, Math.round((prices.length * q) / most))];
    if (at > starts[starts.length - 1]) starts.push(at);
  }
  /* A few pieces well above the rest (the companions and the Living
     Specimens, from 99 up) would only widen the last quarter to "57+":
     where the prices jump by a quarter or more, they are a band of their
     own. It was half again until 2026-12-10, when the rest rose. */
  const last = starts[starts.length - 1];
  const above = distinct.filter(price => price >= last);
  let jump = 0;
  let jumpAt = 0;
  for (let i = 1; i < above.length; i += 1) {
    if (above[i] / above[i - 1] > jump) { jump = above[i] / above[i - 1]; jumpAt = above[i]; }
  }
  if (jump >= 1.25) starts.push(jumpAt);
  return starts.map((start, i) => {
    const next = starts[i + 1];
    const highest = next === undefined ? Infinity : Math.max(...prices.filter(price => price < next));
    return i === 0 ? `0-${highest}` : highest === Infinity ? `${start}-` : `${start}-${highest}`;
  });
}

/* ------------------------------------------------------- the others */

export const OWNERSHIP = ['unowned', 'owned', 'affordable'] as const;
export type Ownership = typeof OWNERSHIP[number];

export const COLOUR_FAMILIES = ['gold', 'red', 'violet', 'green', 'blue', 'neutral'] as const;
export type ColourFamily = typeof COLOUR_FAMILIES[number];
/** What each family's chip is painted with. */
export const COLOUR_SWATCHES: Record<ColourFamily, string> = {
  gold: 'linear-gradient(135deg, #f8d26a, #e3892b 55%, #a8702a)',
  red: 'linear-gradient(135deg, #f6a3b8, #e5465b 55%, #a91f35)',
  violet: 'linear-gradient(135deg, #d6c4ff, #8d6bf5 55%, #5a33c9)',
  green: 'linear-gradient(135deg, #b7e58a, #2fb173 55%, #0f7347)',
  blue: 'linear-gradient(135deg, #8fe0f2, #3f8ee6 55%, #1f4fae)',
  neutral: 'linear-gradient(135deg, #fbf9f4, #9b978e 55%, #2a292f)',
};

/**
 * A piece's colour family, from its tone: the colour its card falls back to
 * before the picture lands, which the catalogue keeps for every piece. It
 * is the piece's main colour, not every colour in it, so a brass ring with
 * a red stone is gold.
 */
export function colourFamily(item: ShopItem): ColourFamily {
  const value = Number.parseInt(item.tone.replace('#', '').slice(0, 6), 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * lightness - 1));
  if (saturation < 0.18 || lightness < 0.12 || lightness > 0.93) return 'neutral';
  const sector = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  const hue = sector * 60;
  if (hue < 15 || hue >= 340) return 'red';
  if (hue < 70) return 'gold';
  if (hue < 165) return 'green';
  if (hue < 255) return 'blue';
  if (hue < 300) return 'violet';
  return 'red';
}

export const TEXTURES: readonly LivingFamilyKey[] = LIVING_FAMILIES;
export const FINISHES_IN_ORDER: readonly Finish[] = FINISH_KINDS;

export const SORTS = ['recommended', 'priceLow', 'priceHigh', 'newest'] as const;
export type ShopSort = typeof SORTS[number];

export type ShopFilters = {
  price: readonly PriceBand[];
  ownership: Ownership | null;
  colour: readonly ColourFamily[];
  origin: readonly ShopCountry[];
  /** A Living Specimen's texture. */
  texture: readonly LivingFamilyKey[];
  finish: readonly Finish[];
  sort: ShopSort;
  /** A name, in any of the seven languages; not counted on the filter key. */
  query: string;
};
export type FilterGroup = 'price' | 'ownership' | 'colour' | 'origin' | 'texture' | 'finish';

export const NO_FILTERS: ShopFilters = { price: [], ownership: null, colour: [], origin: [], texture: [], finish: [], sort: 'recommended', query: '' };

/** What the reader owns and can spend, for ownership. */
export type Wallet = { owned: ReadonlySet<string>; balance: number };

/* ------------------------------------------------------------ search */

/** Lower case, accents off, simplified Chinese read as traditional: "Pétale", "petale" and "PETALE" are one. */
export function normaliseSearch(text: string) {
  return toTraditional(text).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’'`]/g, '').trim();
}

const haystacks = new Map<string, string>();
/** Everything a piece is called: its seven names, and a skin's texture in seven languages. */
function haystack(item: ShopItem) {
  let text = haystacks.get(item.id);
  if (text === undefined) {
    const family = livingSkinFamily(item.id);
    text = normaliseSearch([...Object.values(item.names), ...(family ? Object.values(LIVING_FAMILY_NAMES[family]) : [])].join('\n'));
    haystacks.set(item.id, text);
  }
  return text;
}

/** Every word of the query is somewhere in what the piece is called. */
export function matchesQuery(item: ShopItem, query: string) {
  const words = normaliseSearch(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = haystack(item);
  return words.every(word => text.includes(word));
}

/* --------------------------------------------------------- filtering */

function passes(item: ShopItem, filters: ShopFilters, wallet: Wallet, skip?: FilterGroup) {
  if (skip !== 'price' && filters.price.length && !filters.price.some(band => inPriceBand(item.price, band))) return false;
  if (skip !== 'colour' && filters.colour.length && !filters.colour.includes(colourFamily(item))) return false;
  if (skip !== 'origin' && filters.origin.length && !filters.origin.includes(item.country)) return false;
  if (skip !== 'texture' && filters.texture.length) {
    const family = livingSkinFamily(item.id);
    if (!family || !filters.texture.includes(family)) return false;
  }
  if (skip !== 'finish' && filters.finish.length && !filters.finish.includes(finishOf(item))) return false;
  if (skip !== 'ownership' && filters.ownership) {
    const owned = wallet.owned.has(item.id);
    if (filters.ownership === 'owned' && !owned) return false;
    if (filters.ownership === 'unowned' && owned) return false;
    if (filters.ownership === 'affordable' && (owned || item.price > wallet.balance)) return false;
  }
  if (filters.query && !matchesQuery(item, filters.query)) return false;
  return true;
}

export function applyFilters(items: readonly ShopItem[], filters: ShopFilters, wallet: Wallet) {
  return sortItems(items.filter(item => passes(item, filters, wallet)), filters.sort);
}

/** Which release a piece came in, the latest highest: the 2026-12-10 companions, the 2026-12-07 skins, Collection 04, 03, Station 33, the first. */
function releaseRank(item: ShopItem) {
  if (isCompanion(item.id)) return 5;
  if (isLivingSkinItem(item.id)) return 4;
  if (item.id.startsWith('s33v4-')) return 3;
  if (item.id.startsWith('s33v3-')) return 2;
  if (item.id.startsWith('s33-')) return 1;
  return 0;
}

/**
 * The order within a department. Recommended deals the collections in turn
 * over the cheapest-first list, as the shelves do; newest puts the latest
 * release first.
 */
export function sortItems(items: readonly ShopItem[], sort: ShopSort) {
  const byPrice = [...items].sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  if (sort === 'priceLow') return byPrice;
  if (sort === 'priceHigh') return byPrice.reverse();
  const dealt = shelfPicks(byPrice, byPrice.length);
  if (sort === 'newest') return dealt.map((item, i) => [item, i] as const).sort((a, b) => releaseRank(b[0]) - releaseRank(a[0]) || a[1] - b[1]).map(([item]) => item);
  return dealt;
}

/**
 * How many pieces each choice in a group would show, given the other
 * groups' choices: the number on its chip. Choosing it can never show
 * fewer than that, since a group's choices widen.
 */
export function facetCounts<G extends FilterGroup>(
  items: readonly ShopItem[], filters: ShopFilters, wallet: Wallet, group: G, options: readonly string[],
) {
  const open = items.filter(item => passes(item, filters, wallet, group));
  return Object.fromEntries(options.map(option => [option, open.filter(item => passes(item, choose({ ...NO_FILTERS }, group, option), wallet)).length]));
}

/** Toggles a choice: in and out of a group, or on and off for ownership. */
export function choose(filters: ShopFilters, group: FilterGroup, option: string): ShopFilters {
  if (group === 'ownership') {
    return { ...filters, ownership: filters.ownership === option ? null : option as Ownership };
  }
  const current = filters[group] as readonly string[];
  const next = current.includes(option) ? current.filter(value => value !== option) : [...current, option];
  return { ...filters, [group]: next };
}

/** How many choices are made, for the badge on the filter key (the search is its own). */
export function activeCount(filters: ShopFilters) {
  return filters.price.length + filters.colour.length + filters.origin.length + filters.texture.length + filters.finish.length
    + Number(filters.ownership !== null) + Number(filters.sort !== 'recommended');
}

/** Filters read back from storage: anything unknown is dropped, nothing is trusted. */
export function cleanFilters(value: unknown): ShopFilters {
  const raw = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const list = <T extends string>(key: string, allowed: readonly T[] | ((v: string) => boolean)) =>
    (Array.isArray(raw[key]) ? raw[key] as unknown[] : [])
      .filter((v): v is T => typeof v === 'string' && (typeof allowed === 'function' ? allowed(v) : allowed.includes(v as T)));
  return {
    price: list<string>('price', v => /^\d+-\d*$/.test(v)),
    ownership: OWNERSHIP.includes(raw.ownership as Ownership) ? raw.ownership as Ownership : null,
    colour: list('colour', COLOUR_FAMILIES),
    origin: list('origin', SHOP_COUNTRIES),
    texture: list('texture', TEXTURES),
    finish: list('finish', FINISH_KINDS),
    sort: SORTS.includes(raw.sort as ShopSort) ? raw.sort as ShopSort : 'recommended',
    query: '',
  };
}

export const ORIGINS: readonly ShopCountry[] = SHOP_COUNTRIES;
