const popupApi = globalThis.browser ?? globalThis.chrome;
const selects = { category: document.querySelector('#category'), rarity: document.querySelector('#rarity') };

function titleOf(name) {
  return name[0].toUpperCase() + name.slice(1);
}

function currentChoice() {
  return { category: selects.category.value, rarity: selects.rarity.value };
}

function show() {
  const count = choose(ENTRIES, currentChoice()).length;

  document.querySelector('[role="status"]').textContent =
    count > 0
      ? `The button picks from ${count === 1 ? 'one meaning' : `${count} meanings`}.`
      : `Nothing is both. The button picks from all ${ENTRIES.length} meanings.`;
}

async function start() {
  const categories = [...new Set(ENTRIES.map((entry) => entry.category))].sort();

  for (const name of categories) selects.category.add(new Option(titleOf(name), name));
  for (const name of Object.keys(RARITY_WEIGHTS)) selects.rarity.add(new Option(titleOf(name), name));

  const saved = await popupApi.storage.local.get({ category: '', rarity: '' });

  for (const [field, select] of Object.entries(selects)) {
    select.value = saved[field];

    // A category can be gone in a newer version.
    if (select.selectedIndex < 0) select.value = '';

    select.addEventListener('change', () => {
      show();
      void popupApi.storage.local.set(currentChoice());
    });
  }

  show();
}

void start();
