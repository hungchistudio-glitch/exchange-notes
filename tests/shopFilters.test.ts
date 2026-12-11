import { describe, expect, it } from 'vitest';

import { SHOP_ITEMS } from '@/lib/shop/catalog';
import { collectionOf, isNewArrival } from '@/lib/shop/browsing';
import { COMPANION_ITEMS, isCompanion } from '@/lib/shop/companionCollection';
import {
  COLOUR_FAMILIES,
  FINISHES_IN_ORDER,
  NO_FILTERS,
  TEXTURES,
  activeCount,
  applyFilters,
  choose,
  cleanFilters,
  colourFamily,
  facetCounts,
  inPriceBand,
  matchesQuery,
  normaliseSearch,
  priceBandLabel,
  priceBandsFor,
  sortItems,
} from '@/lib/shop/filters';
import { finishOf } from '@/lib/shop/finishes';
import { LIVING_SKIN_ITEMS, isLivingSkinItem, livingSkinFamily } from '@/lib/shop/livingSkinCollection';

/* =========================================================
   The shop's filters (Chi, 2026-10-24): price, ownership, colour, origin
   and an order. Choices in one group widen; groups narrow each other.
   Since 2026-12-07 (Chi: 依質感和光澤篩, 名稱搜尋, 記住篩選): texture and
   finish, a search by name in every language, price bands cut from the
   prices in view, and a view that is kept.
   ========================================================= */

const nobody = { owned: new Set<string>(), balance: 0 };

describe('the definitions', () => {
  it('cuts price bands from the prices in view, every price in exactly one', () => {
    const bands = priceBandsFor(SHOP_ITEMS);
    expect(bands.length).toBeGreaterThanOrEqual(3);
    expect(bands.length).toBeLessThanOrEqual(5);
    for (const item of SHOP_ITEMS) {
      expect(bands.filter(band => inPriceBand(item.price, band)), `${item.id} at ${item.price}`).toHaveLength(1);
    }
    // Open below and above, labelled with numbers the same in every language.
    expect(priceBandLabel(bands[0])).toMatch(/^≤ \d+$/);
    expect(priceBandLabel(bands[bands.length - 1])).toMatch(/^\d+\+$/);
    expect(priceBandLabel('27-39')).toBe('27–39');
    expect(priceBandLabel('36-36')).toBe('36');
    // A view with a few prices has a band for each.
    expect(priceBandsFor([{ price: 3 }, { price: 6 }, { price: 6 }])).toEqual(['0-3', '6-']);
    expect(priceBandsFor([])).toEqual([]);
  });

  it('gives the Living Specimens and the companions, well above the rest, a band of their own', () => {
    const top = priceBandsFor(SHOP_ITEMS).at(-1)!;
    const inTop = SHOP_ITEMS.filter(item => inPriceBand(item.price, top));
    expect(inTop.length).toBeGreaterThan(0);
    expect(inTop.every(item => isLivingSkinItem(item.id) || isCompanion(item.id))).toBe(true);
    expect(COMPANION_ITEMS.every(item => inPriceBand(item.price, top))).toBe(true);
    expect(LIVING_SKIN_ITEMS.every(item => inPriceBand(item.price, top))).toBe(true);
  });

  it('reads a colour family from each tone, and every family has pieces', () => {
    expect(colourFamily({ ...SHOP_ITEMS[0], tone: '#e3892b' })).toBe('gold');
    expect(colourFamily({ ...SHOP_ITEMS[0], tone: '#2a6fd6' })).toBe('blue');
    expect(colourFamily({ ...SHOP_ITEMS[0], tone: '#25262c' })).toBe('neutral');
    expect(colourFamily({ ...SHOP_ITEMS[0], tone: '#f29bb0' })).toBe('red');
    const counts = facetCounts(SHOP_ITEMS, NO_FILTERS, nobody, 'colour', COLOUR_FAMILIES);
    for (const family of COLOUR_FAMILIES) expect(counts[family], family).toBeGreaterThan(0);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(SHOP_ITEMS.length);
  });
});

describe('filtering', () => {
  const [cheapest, next] = priceBandsFor(SHOP_ITEMS);

  it('widens within a group and narrows across groups', () => {
    const cheap = choose(NO_FILTERS, 'price', cheapest);
    const cheapOrMid = choose(cheap, 'price', next);
    const few = applyFilters(SHOP_ITEMS, cheap, nobody).length;
    const more = applyFilters(SHOP_ITEMS, cheapOrMid, nobody).length;
    expect(few).toBeGreaterThan(0);
    expect(more).toBeGreaterThan(few);
    const taiwanese = applyFilters(SHOP_ITEMS, choose(cheapOrMid, 'origin', 'tw'), nobody);
    expect(taiwanese.length).toBeLessThan(more);
    expect(taiwanese.every(item => item.country === 'tw' && (inPriceBand(item.price, cheapest) || inPriceBand(item.price, next)))).toBe(true);
    // A second tap takes the choice out again.
    expect(choose(cheap, 'price', cheapest)).toEqual(NO_FILTERS);
  });

  it('knows what is owned, and what the balance can buy now', () => {
    const wallet = { owned: new Set(['monocle']), balance: 24 };
    const owned = applyFilters(SHOP_ITEMS, choose(NO_FILTERS, 'ownership', 'owned'), wallet);
    expect(owned.map(item => item.id)).toEqual(['monocle']);
    const affordable = applyFilters(SHOP_ITEMS, choose(NO_FILTERS, 'ownership', 'affordable'), wallet);
    expect(affordable.length).toBeGreaterThan(0);
    expect(affordable.every(item => item.price <= 24 && item.id !== 'monocle')).toBe(true);
    // One choice: picking another replaces it, picking it again clears it.
    const unowned = choose(choose(NO_FILTERS, 'ownership', 'owned'), 'ownership', 'unowned');
    expect(unowned.ownership).toBe('unowned');
    expect(choose(unowned, 'ownership', 'unowned').ownership).toBeNull();
  });

  it('finds the Living Specimens by texture, and every piece by its finish', () => {
    const iris = applyFilters(SHOP_ITEMS, choose(NO_FILTERS, 'texture', 'iris'), nobody);
    expect(iris).toHaveLength(4);
    expect(iris.every(item => livingSkinFamily(item.id) === 'iris')).toBe(true);
    const textures = facetCounts(SHOP_ITEMS, NO_FILTERS, nobody, 'texture', TEXTURES);
    for (const texture of TEXTURES) expect(textures[texture], texture).toBe(4);

    const finishes = facetCounts(SHOP_ITEMS, NO_FILTERS, nobody, 'finish', FINISHES_IN_ORDER);
    expect(Object.values(finishes).reduce((a, b) => a + b, 0)).toBe(SHOP_ITEMS.length);
    const glass = applyFilters(SHOP_ITEMS, choose(NO_FILTERS, 'finish', 'glass'), nobody);
    expect(glass.every(item => finishOf(item) === 'glass')).toBe(true);
    expect(glass.some(item => livingSkinFamily(item.id) === 'xray')).toBe(true);
  });

  it('counts each chip as what choosing it would show, given the other groups', () => {
    const filters = choose(NO_FILTERS, 'origin', 'fr');
    const bands = priceBandsFor(SHOP_ITEMS);
    const counts = facetCounts(SHOP_ITEMS, filters, nobody, 'price', bands);
    for (const band of bands) {
      expect(counts[band]).toBe(applyFilters(SHOP_ITEMS, choose(filters, 'price', band), nobody).length);
    }
    // A group's own choices do not shrink its own counts.
    const origins = facetCounts(SHOP_ITEMS, filters, nobody, 'origin', ['fr', 'it']);
    expect(origins.it).toBe(SHOP_ITEMS.filter(item => item.country === 'it').length);
  });

  it('counts what is chosen for the key, the order included once it is not the default, never the search', () => {
    expect(activeCount(NO_FILTERS)).toBe(0);
    const some = { ...choose(choose(NO_FILTERS, 'colour', 'gold'), 'ownership', 'unowned'), sort: 'priceHigh' as const };
    expect(activeCount(some)).toBe(3);
    expect(activeCount({ ...some, query: 'iris' })).toBe(3);
    expect(activeCount(choose(choose(NO_FILTERS, 'texture', 'sem'), 'finish', 'metal'))).toBe(2);
  });
});

describe('searching by name', () => {
  const found = (query: string) => SHOP_ITEMS.filter(item => matchesQuery(item, query)).map(item => item.id);

  it('finds a piece by any of its seven names, whatever the interface speaks', () => {
    const coral = LIVING_SKIN_ITEMS.find(item => item.id.startsWith('lv-iris-'))!;
    for (const name of Object.values(coral.names)) expect(found(name), name).toContain(coral.id);
  });

  it('finds the Living Specimens by their texture in any language', () => {
    const iris = LIVING_SKIN_ITEMS.filter(item => livingSkinFamily(item.id) === 'iris').map(item => item.id);
    for (const query of ['虹膜纖維', 'iris', '虹彩', '홍채']) {
      const ids = found(query);
      for (const id of iris) expect(ids, query).toContain(id);
    }
  });

  it('ignores case, accents and simplified characters, and needs every word', () => {
    expect(normaliseSearch('  Café ÉCLAT ')).toBe('cafe eclat');
    expect(normaliseSearch('点阵扫描')).toBe(normaliseSearch('點陣掃描'));
    expect(found('点阵扫描').length).toBe(4);
    const accented = SHOP_ITEMS.find(item => /[éèàùç]/.test(item.names.french))!;
    expect(found(accented.names.french.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase())).toContain(accented.id);
    expect(found('iris zzzz')).toEqual([]);
    expect(found('')).toHaveLength(SHOP_ITEMS.length);
  });

  it('narrows the filters with the query', () => {
    const shown = applyFilters(SHOP_ITEMS, { ...NO_FILTERS, query: 'iris' }, nobody);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every(item => matchesQuery(item, 'iris'))).toBe(true);
  });
});

describe('the kept view', () => {
  it('keeps only what it knows, and never the search', () => {
    expect(cleanFilters(null)).toEqual(NO_FILTERS);
    expect(cleanFilters('nonsense')).toEqual(NO_FILTERS);
    const kept = cleanFilters({
      price: ['0-24', 'cheap', '243-'],
      ownership: 'unowned',
      colour: ['gold', 'plaid'],
      origin: ['tw', 'xx'],
      texture: ['iris', 'velvet'],
      finish: ['glass', 'chrome'],
      sort: 'newest',
      query: 'iris',
    });
    expect(kept).toEqual({
      price: ['0-24', '243-'], ownership: 'unowned', colour: ['gold'], origin: ['tw'],
      texture: ['iris'], finish: ['glass'], sort: 'newest', query: '',
    });
    expect(cleanFilters({ ownership: 'stolen', sort: 'random' })).toEqual(NO_FILTERS);
  });
});

describe('ordering', () => {
  const earrings = SHOP_ITEMS.filter(item => item.slot === 'earrings');

  it('orders by price either way, keeping every piece', () => {
    const low = sortItems(earrings, 'priceLow').map(item => item.price);
    expect(low).toEqual([...low].sort((a, b) => a - b));
    const high = sortItems(earrings, 'priceHigh').map(item => item.price);
    expect(high).toEqual([...high].sort((a, b) => b - a));
    expect(sortItems(earrings, 'recommended')).toHaveLength(earrings.length);
  });

  it('puts the newest release first when asked, and deals the collections by default', () => {
    const newest = sortItems(SHOP_ITEMS, 'newest');
    expect(newest.slice(0, COMPANION_ITEMS.length).every(isNewArrival)).toBe(true);
    expect(newest.slice(COMPANION_ITEMS.length).some(isNewArrival)).toBe(false);
    const firstThree = sortItems(earrings, 'recommended').slice(0, 3);
    expect(new Set(firstThree.map(collectionOf)).size).toBe(3);
  });
});
