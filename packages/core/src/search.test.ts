import { describe, expect, it } from 'vitest';
import { matchesSearch, splitPlaces } from './cards';

describe('matchesSearch', () => {
  const card = { brand: 'BuyMe Fashion', issuer: 'BuyMe', places: ['Fox', 'סופר-פארם', 'Terminal X'] };

  it('matches the name, issuer and any place', () => {
    expect(matchesSearch(card, 'fashion')).toBe(true);
    expect(matchesSearch(card, 'buyme')).toBe(true);
    expect(matchesSearch(card, 'FOX')).toBe(true);
  });

  it('ignores spaces, hyphens and quotes', () => {
    expect(matchesSearch(card, 'סופר פארם')).toBe(true);
    expect(matchesSearch(card, 'terminalx')).toBe(true);
  });

  it('matches everything for an empty query and nothing for an unrelated one', () => {
    expect(matchesSearch(card, '  ')).toBe(true);
    expect(matchesSearch(card, 'ikea')).toBe(false);
  });
});

describe('splitPlaces', () => {
  it('splits on commas and new lines, trims, and drops blanks and duplicates', () => {
    expect(splitPlaces('Fox, Castro\n\nGolf,, fox ')).toEqual(['Fox', 'Castro', 'Golf']);
    expect(splitPlaces('')).toEqual([]);
  });
});
