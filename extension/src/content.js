const SITE = 'https://lgtm.airscript.it';
const browserApi = globalThis.browser ?? globalThis.chrome;

const bars = new Map();
let isWaiting = false;

function escapeMarkdown(text) {
  return text.replace(/[\\`*_{}[\]<>#|~]/g, '\\$&');
}

function textFor(entry) {
  return `**LGTM: [${escapeMarkdown(entry.meaning)}](${SITE}/lgtm/${entry.id})**`;
}

// The last meaning that is still as it was put in. One in a quote belongs to somebody else.
function findMeaning(text) {
  let found;

  for (const entry of ENTRIES) {
    const start = text.lastIndexOf(textFor(entry));
    const line = text.slice(text.lastIndexOf('\n', start) + 1, start);

    if (start >= 0 && !line.trimStart().startsWith('>') && start >= (found?.start ?? 0)) {
      found = { entry, start, end: start + textFor(entry).length };
    }
  }

  return found;
}

function gapAfter(text) {
  if (text === '' || text.endsWith('\n\n')) return '';
  return text.endsWith('\n') ? '\n' : '\n\n';
}

// Typing keeps the undo of the browser, and the page notices it as it notices a person.
function type(field, start, end, text) {
  field.focus();
  field.setSelectionRange(start, end);

  // A field behind the preview takes no focus, and then no typing.
  if (document.activeElement === field && document.execCommand?.('insertText', false, text)) return;

  field.setRangeText(text, start, end, 'end');
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

async function loadChoice() {
  try {
    return await browserApi.storage.local.get({ category: '', rarity: '' });
  } catch {
    // An update of the extension cuts off the pages that are open.
    return { category: '', rarity: '' };
  }
}

async function putMeaning(field, button, status) {
  const choice = await loadChoice();
  if (!field.isConnected || field.disabled || field.readOnly) return;

  const old = findMeaning(field.value);
  const entry = pickAnother(ENTRIES, choice, old?.entry);

  if (old) type(field, old.start, old.end, textFor(entry));
  else type(field, field.value.length, field.value.length, gapAfter(field.value) + textFor(entry));

  // The next press of a key gives another one.
  button.focus();
  status.textContent = `LGTM: ${entry.meaning}`;
}

function makeBar(field) {
  const bar = document.createElement('div');
  const button = document.createElement('button');
  const status = document.createElement('span');

  bar.className = 'lgtm-meanings';
  button.type = 'button';
  button.textContent = 'Random LGTM Meaning';
  status.setAttribute('role', 'status');

  button.addEventListener('click', () => putMeaning(field, button, status));
  bar.append(button, status);

  return bar;
}

function update() {
  isWaiting = false;
  const fields = isPullRequest(location.pathname) ? findFields(document) : [];

  for (const [field, bar] of bars) {
    if (fields.includes(field) && bar.isConnected) continue;

    bar.remove();
    bars.delete(field);
  }

  for (const field of fields) {
    if (bars.has(field)) continue;

    const bar = makeBar(field);
    editorOf(field).after(bar);
    bars.set(field, bar);
  }
}

// GitHub replaces parts of its page all the time, so one look serves all changes of a moment.
new MutationObserver(() => {
  if (isWaiting) return;

  isWaiting = true;
  setTimeout(update, 100);
}).observe(document.documentElement, { childList: true, subtree: true });

update();
