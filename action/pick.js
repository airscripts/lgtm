// The same weights as on the site; a test keeps them equal.
export const RARITY_WEIGHTS = { common: 60, rare: 30, epic: 15, legendary: 5 };

function split(input) {
  return input
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
}

/** Keeps the entries whose field has one of the names, and refuses a name that no entry has. */
function only(entries, field, input) {
  const names = split(input);
  if (names.length === 0) return entries;

  const known = [...new Set(entries.map((entry) => entry[field]))].sort();
  const unknown = names.find((name) => !known.includes(name));

  if (unknown) throw new Error(`There is no ${field} "${unknown}". Use one of: ${known.join(', ')}.`);

  return entries.filter((entry) => names.includes(entry[field]));
}

export function choose(entries, { category = '', rarity = '' }) {
  // Both names are checked against all entries, so a typo is never reported as an empty choice.
  const rare = new Set(only(entries, 'rarity', rarity));
  const chosen = only(entries, 'category', category).filter((entry) => rare.has(entry));

  if (chosen.length === 0) throw new Error(`No meaning is both in "${category}" and of rarity "${rarity}".`);

  return chosen;
}

export function pick(entries, random = Math.random) {
  const total = entries.reduce((sum, entry) => sum + RARITY_WEIGHTS[entry.rarity], 0);
  let left = random() * total;

  for (const entry of entries) {
    left -= RARITY_WEIGHTS[entry.rarity];
    if (left < 0) return entry;
  }

  return entries[entries.length - 1];
}
