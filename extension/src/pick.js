// The odds of the site and of the action; a test keeps them equal. A content script cannot import
// a module without opening it to every page, so this is a file of its own.
const RARITY_WEIGHTS = { common: 60, rare: 30, epic: 15, legendary: 5 };

function choose(entries, { category, rarity }) {
  return entries.filter((entry) => (!category || entry.category === category) && (!rarity || entry.rarity === rarity));
}

function pick(entries, random = Math.random) {
  const total = entries.reduce((sum, entry) => sum + RARITY_WEIGHTS[entry.rarity], 0);
  let left = random() * total;

  for (const entry of entries) {
    left -= RARITY_WEIGHTS[entry.rarity];
    if (left < 0) return entry;
  }

  return entries[entries.length - 1];
}

// A choice with no meanings in it counts as no choice, and the last meaning does not come twice.
function pickAnother(entries, choice, last) {
  const chosen = choose(entries, choice);
  const pool = chosen.length > 0 ? chosen : entries;
  const others = pool.filter((entry) => entry !== last);

  return pick(others.length > 0 ? others : pool);
}
