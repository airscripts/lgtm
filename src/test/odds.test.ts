import { rarityOdds } from '@/lib/odds';
import type { Rarity } from '@/lib/lgtm';
import { makeEntry } from '@/test/fixtures';
import { getAllEntries, RARITY_WEIGHTS } from '@/lib/lgtm';
import { describe, test, expect, vi, beforeEach } from 'vitest';

function makeEntries(rarity: Rarity, count: number) {
  return Array.from({ length: count }, (_, index) => makeEntry({ id: index + 1, rarity }));
}

function sumOf(odds: Record<Rarity, number>): number {
  return Object.values(odds).reduce((sum, value) => sum + value, 0);
}

describe('rarity odds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should return zero for every rarity when there are no entries', () => {
    expect(rarityOdds([])).toEqual({ common: 0, rare: 0, epic: 0, legendary: 0 });
  });

  test('should give a single rarity the whole draw', () => {
    expect(rarityOdds(makeEntries('epic', 3))).toEqual({ common: 0, rare: 0, epic: 100, legendary: 0 });
  });

  test('should weight each entry instead of each rarity', () => {
    const entries = [...makeEntries('common', 1), ...makeEntries('legendary', 12)];

    expect(rarityOdds(entries)).toEqual({ common: 50, rare: 0, epic: 0, legendary: 50 });
  });

  test('should keep shares that are whole numbers', () => {
    const entries = [...makeEntries('common', 1), ...makeEntries('rare', 1), ...makeEntries('epic', 2)];

    expect(rarityOdds(entries)).toEqual({ common: 50, rare: 25, epic: 25, legendary: 0 });
  });

  test('should hand the point lost to rounding to the largest fraction', () => {
    const entries = [...makeEntries('common', 1), ...makeEntries('rare', 1), ...makeEntries('epic', 1)];
    const odds = rarityOdds(entries);

    expect(odds).toEqual({ common: 57, rare: 29, epic: 14, legendary: 0 });
    expect(sumOf(odds)).toBe(100);
  });

  test('should count an unknown rarity as common, as the draw does', () => {
    const entries = [makeEntry({ rarity: 'mythic' as Rarity }), ...makeEntries('rare', 2)];

    expect(rarityOdds(entries)).toEqual({ common: 50, rare: 50, epic: 0, legendary: 0 });
  });

  test('should match the draw over the real data and sum to 100', () => {
    const entries = getAllEntries();
    const totalWeight = entries.reduce((sum, entry) => sum + RARITY_WEIGHTS[entry.rarity], 0);
    const odds = rarityOdds(entries);

    for (const rarity of Object.keys(RARITY_WEIGHTS) as Rarity[]) {
      const drawn = entries.filter((entry) => entry.rarity === rarity).length * RARITY_WEIGHTS[rarity];
      const exactPercent = (drawn / totalWeight) * 100;

      expect(Math.abs(odds[rarity] - exactPercent)).toBeLessThan(1);
    }

    expect(sumOf(odds)).toBe(100);
  });
});
