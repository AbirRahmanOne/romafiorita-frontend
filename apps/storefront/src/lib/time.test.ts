import { describe, expect, it } from 'vitest';
import { nightParts } from './time';

describe('nightParts (midnight = 00:00 at the start of the date)', () => {
  it('names the night before the chosen date', () => {
    expect(nightParts('2026-02-14', 'en-GB')).toEqual({ from: 'Fri 13', to: 'Sat 14 Feb' });
  });

  it('keeps weekday-day order for plain en (en-US)', () => {
    expect(nightParts('2026-12-06', 'en')).toEqual({ from: 'Sat 5', to: 'Sun 6 Dec' });
  });

  it('crosses month and year boundaries', () => {
    expect(nightParts('2027-01-01', 'en-GB')).toEqual({ from: 'Thu 31', to: 'Fri 1 Jan' });
  });

  it('localises to Italian', () => {
    const { from, to } = nightParts('2026-02-14', 'it-IT');
    expect(from).toMatch(/ven/i);
    expect(to).toMatch(/sab.*14.*feb/i);
  });
});
