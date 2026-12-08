import { describe, expect, it } from 'vitest';
import { RETIRED_ITEMS, SHOP_ITEMS } from '@/lib/shop/catalog';
import { LIVING_SKIN_ITEMS } from '@/lib/shop/livingSkinCollection';
import { browseShop, departmentFor, outfitToKeep } from '@/lib/shop/browsing';

const filters = { department: 'all', collection: 'all', ownedOnly: false, owned: new Set<string>() } as const;
describe('a unified shop catalogue', () => {
  it('places every old and new item exactly once in its body department', () => {
    const groups = browseShop(filters);
    const ids = groups.flatMap(group => group.items.map(item => item.id));
    expect(ids).toHaveLength(SHOP_ITEMS.length);
    expect(new Set(ids).size).toBe(SHOP_ITEMS.length);
    for (const group of groups) {
      expect(group.items.every(item => departmentFor(item.slot) === group.key)).toBe(true);
      if (group.key === 'material') {
        // Since 2026-12-07 the skins on the shelves are the Living Specimens alone.
        expect(group.items.map(item => item.id).sort()).toEqual(LIVING_SKIN_ITEMS.map(item => item.id).sort());
        continue;
      }
      expect(group.items.some(item => item.id.startsWith('s33v3-'))).toBe(true);
      expect(group.items.some(item => !item.id.startsWith('s33v3-'))).toBe(true);
    }
  });
  it('keeps a retired skin in the wardrobe of whoever bought it, and off the shelves', () => {
    const owned = new Set(['jade', 'lv-iris-coral']);
    const wardrobe = browseShop({ ...filters, department: 'material', ownedOnly: true, owned });
    expect(wardrobe.flatMap(group => group.items.map(item => item.id))).toEqual(['jade', 'lv-iris-coral']);
    const shelves = browseShop({ ...filters, department: 'material' }).flatMap(group => group.items.map(item => item.id));
    expect(shelves).not.toContain('jade');
    expect(RETIRED_ITEMS.some(item => shelves.includes(item.id))).toBe(false);
  });
  it('combines collection, department and ownership rather than resetting other filters', () => {
    const owned = new Set(['s33v3-window-lattice', 's33v3-castanet', 'monocle']);
    const groups = browseShop({ ...filters, collection: 'collection03', department: 'earrings', ownedOnly: true, owned });
    expect(groups.flatMap(group => group.items.map(item => item.id)).sort()).toEqual(['s33v3-castanet', 's33v3-window-lattice']);
    expect(browseShop({ ...filters, collection: 'collection03', department: 'eyewear', ownedOnly: true, owned })).toEqual([]);
  });
  it('preserves saved slots covered by an unowned trial, but honors deliberate removals', () => {
    const owned = new Set(['jade','monocle']);
    expect(outfitToKeep({ material:'porcelain', eyewear:'monocle' }, { material:'jade' }, owned)).toEqual({ material:'jade', eyewear:'monocle' });
    expect(outfitToKeep({ material:'porcelain' }, {}, owned)).toEqual({});
    expect(outfitToKeep({}, { material:'jade' }, owned)).toEqual({});
  });
});
