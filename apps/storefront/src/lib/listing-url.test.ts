import { describe, expect, it } from 'vitest';
import {
  EMPTY_STATE,
  activeFilterCount,
  hasSecondaryFilters,
  parseListing,
  serializeListing,
  withFilters,
} from './listing-url';

describe('listing URL state', () => {
  it('parses every secondary filter', () => {
    const s = parseListing(
      new URLSearchParams(
        'flower=roses,tulips&arrangement=bouquet&min=30&max=80&sort=price_asc&page=2&same_day=1',
      ),
    );
    expect(s).toMatchObject({
      flower: ['roses', 'tulips'],
      arrangement: ['bouquet'],
      min: 30,
      max: 80,
      sort: 'price_asc',
      page: 2,
      same_day: true,
      exact_time: false,
    });
  });

  it('round-trips and omits defaults', () => {
    const qs = '?flower=roses,tulips&arrangement=bouquet&min=30&max=80&sort=price_asc&page=2';
    expect(serializeListing(parseListing(new URLSearchParams(qs)))).toBe(qs);
    expect(serializeListing(EMPTY_STATE)).toBe('');
  });

  it('drops malformed values instead of throwing', () => {
    const s = parseListing({
      min: '-5',
      max: 'abc',
      sort: 'hacked',
      page: '0',
      flower: ' ,Roses,roses',
    });
    expect(s).toEqual({ ...EMPTY_STATE, flower: ['roses'] });
  });

  it('accepts Next.js searchParams records', () => {
    expect(parseListing({ sort: 'newest', flower: ['roses', 'x'] })).toMatchObject({
      sort: 'newest',
      flower: ['roses'],
    });
  });

  it('switching occasion keeps the other filters (only the path changes)', () => {
    const state = parseListing(new URLSearchParams('min=30&max=80&flower=roses'));
    // same serialised query is appended to the new occasion path
    expect(serializeListing(state)).toBe('?flower=roses&min=30&max=80');
  });

  it('changing a filter resets to page 1', () => {
    const s = parseListing(new URLSearchParams('page=3'));
    expect(withFilters(s, { flower: ['roses'] }).page).toBe(1);
  });

  it('flags filtered/sorted URLs but not plain pagination', () => {
    expect(hasSecondaryFilters(parseListing(new URLSearchParams('page=2')))).toBe(false);
    expect(hasSecondaryFilters(parseListing(new URLSearchParams('sort=newest')))).toBe(true);
    expect(
      activeFilterCount(parseListing(new URLSearchParams('flower=a,b&min=1&exact_time=1'))),
    ).toBe(4);
  });
});
