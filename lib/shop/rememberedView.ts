import { SHOP_DEPARTMENTS, type ShopDepartment } from './browsing';
import { SHOP_COLLECTIONS, type ShopCollection } from './collection03Presentation';
import { cleanFilters, type ShopFilters } from './filters';

/*
 * Where the reader left the shop (Chi, 2026-12-07: 記住篩選): the
 * department, the collection, shop or wardrobe and the filters, kept on this
 * device and found again on the next visit. The search is not kept: it is
 * a question of the moment.
 */

export type ShopView = {
  department: ShopDepartment | 'all';
  collection: ShopCollection;
  wardrobe: boolean;
  filters: ShopFilters;
};

const KEY = 'yumi-shop-view-v1';

export function readShopView(): ShopView | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return null;
    return {
      department: SHOP_DEPARTMENTS.includes(raw.department as ShopDepartment) ? raw.department as ShopDepartment : 'all',
      collection: SHOP_COLLECTIONS.includes(raw.collection as ShopCollection) ? raw.collection as ShopCollection : 'all',
      wardrobe: raw.wardrobe === true,
      filters: cleanFilters(raw.filters),
    };
  } catch {
    return null;
  }
}

export function keepShopView(view: ShopView) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...view, filters: { ...view.filters, query: '' } }));
  } catch {
    // Private browsing or a full disk: the shop simply opens as it always did.
  }
}

export function forgetShopView() {
  try { window.localStorage.removeItem(KEY); } catch { /* nothing to forget */ }
}
