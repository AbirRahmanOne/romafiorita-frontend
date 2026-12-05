import { describe, expect, it } from 'vitest';
import {
  canonicalOccasion,
  isSeasonalActive,
  orderOccasions,
  queryProducts,
} from './catalog-query';
import { occasions, products } from './seed';

const slugs = (r: ReturnType<typeof queryProducts>) => r.items.map((p) => p.slug);

describe('queryProducts', () => {
  it('returns every product when no occasion is given', () => {
    expect(queryProducts(products, {}).total).toBe(products.length);
  });

  it('a product belongs to several occasions', () => {
    const love = slugs(queryProducts(products, { occasion: 'love-anniversary' }));
    const bday = slugs(queryProducts(products, { occasion: 'birthday' }));
    expect(love).toContain('rosa-classica');
    expect(bday).toContain('rosa-classica');
  });

  it('accepts legacy occasion slugs', () => {
    expect(canonicalOccasion('love')).toBe('love-anniversary');
    expect(queryProducts(products, { occasion: 'love' }).total).toBe(
      queryProducts(products, { occasion: 'love-anniversary' }).total,
    );
  });

  it('filters by price on the lowest active tier and by flower/arrangement', () => {
    const r = queryProducts(products, { min: 30, max: 40, flower: ['roses'] });
    expect(r.items.every((p) => p.flower_type === 'roses')).toBe(true);
    const box = queryProducts(products, { arrangement: ['box'] });
    expect(slugs(box)).toEqual(['rose-bianche']);
  });

  it('facet counts ignore their own dimension but respect the others', () => {
    const r = queryProducts(products, { occasion: 'birthday', flower: ['tulips'] });
    const bday = r.facets.occasions.find((f) => f.slug === 'birthday')!;
    // occasion facet ignores the occasion filter → counts tulip products per occasion
    expect(bday.count).toBe(
      queryProducts(products, { occasion: 'birthday', flower: ['tulips'] }).total,
    );
    const roses = r.facets.flower_types.find((f) => f.slug === 'roses')!;
    expect(roses.count).toBeGreaterThan(0); // flower facet ignores the flower filter
  });

  it('sorts by price and paginates cumulatively', () => {
    const asc = queryProducts(products, { sort: 'price_asc' });
    const prices = asc.items.map((p) => Math.min(...p.variants.map((v) => v.price_cents)));
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    const p1 = queryProducts(products, { page: 1, page_size: 4 });
    const p2 = queryProducts(products, { page: 2, page_size: 4 });
    expect(p1.items).toHaveLength(4);
    expect(p2.items).toHaveLength(8);
    expect(p2.total).toBe(products.length);
  });
});

describe('seasonal occasions', () => {
  const christmas = occasions.find((o) => o.slug === 'christmas')!;
  it('detects the yearly window in Rome time', () => {
    expect(isSeasonalActive(christmas, new Date('2026-12-10T12:00:00Z'))).toBe(true);
    expect(isSeasonalActive(christmas, new Date('2026-07-01T12:00:00Z'))).toBe(false);
  });
  it('puts an active seasonal occasion first', () => {
    expect(orderOccasions(occasions, new Date('2026-12-10T12:00:00Z'))[0]!.slug).toBe('christmas');
    expect(orderOccasions(occasions, new Date('2026-07-01T12:00:00Z'))[0]!.slug).toBe(
      'love-anniversary',
    );
  });
});
