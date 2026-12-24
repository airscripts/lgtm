import { RARITY_WEIGHTS } from '@/lib/lgtm';
import type { LGTMEntry, Rarity } from '@/lib/lgtm';

const RARITIES = Object.keys(RARITY_WEIGHTS) as Rarity[];

function emptyOdds(): Record<Rarity, number> {
  return { common: 0, rare: 0, epic: 0, legendary: 0 };
}

function rarityShares(entries: LGTMEntry[]): Record<Rarity, number> {
  const shares = emptyOdds();

  for (const entry of entries) {
    const rarity = entry.rarity in RARITY_WEIGHTS ? entry.rarity : 'common';
    shares[rarity] += RARITY_WEIGHTS[rarity];
  }

  return shares;
}

export function rarityOdds(entries: LGTMEntry[]): Record<Rarity, number> {
  const shares = rarityShares(entries);
  const totalShare = RARITIES.reduce((sum, rarity) => sum + shares[rarity], 0);
  const odds = emptyOdds();

  if (totalShare === 0) return odds;

  const exact = RARITIES.map((rarity) => ({ rarity, percent: (shares[rarity] / totalShare) * 100 }));

  for (const { rarity, percent } of exact) {
    odds[rarity] = Math.floor(percent);
  }

  // Rounding each value on its own can add up to 99 or 101, so the points left over after
  // rounding down go to the largest fractions.
  const assigned = RARITIES.reduce((sum, rarity) => sum + odds[rarity], 0);
  const byFraction = [...exact].sort((a, b) => (b.percent % 1) - (a.percent % 1));

  for (const { rarity } of byFraction.slice(0, 100 - assigned)) {
    odds[rarity] += 1;
  }

  return odds;
}
