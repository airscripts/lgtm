const SITE = 'https://lgtm.airscript.it';
const browserApi = globalThis.browser ?? globalThis.chrome;

const bars = new Map();
let isWaiting = false;

function escapeMarkdown(text) {
  return text.replace(/[\\`*_{}[\]<>#|~]/g, '\\$&');
}

// How somebody would say it. Each meaning keeps its sentence, so that it is found again.
const SENTENCES = [
  (meaning) => `LGTM! And by that I mean ${meaning}`,
  (meaning) => `LGTM, as in: ${meaning}`,
  (meaning) => `LGTM, or as I like to read it: ${meaning}`,
  (meaning) => `LGTM. Today that stands for ${meaning}`,
  (meaning) => `LGTM, and yes, that means ${meaning}`,
];

function textFor(entry) {
  const say = SENTENCES[entry.id % SENTENCES.length];
  const end = /[.!?]$/.test(entry.meaning) ? '' : '.';

  return say(`[${escapeMarkdown(entry.meaning)}](${SITE}/lgtm/${entry.id})`) + end;
}

function isQuoted(text, start) {
  const lineStart = text.lastIndexOf('\n', start) + 1;
  return text.slice(lineStart, start).trimStart().startsWith('>');
}

// The last meaning that is still as it was put in. One in a quote belongs to somebody else.
function findMeaning(text) {
  let found;

  for (const entry of ENTRIES) {
    const written = textFor(entry);
    let start = text.lastIndexOf(written);

    while (start > 0 && isQuoted(text, start)) start = text.lastIndexOf(written, start - 1);

    if (start >= (found?.start ?? 0)) found = { entry, start, end: start + written.length };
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

async function putMeaning(field, button, status, isByKey) {
  const choice = await loadChoice();
  if (!field.isConnected || field.disabled || field.readOnly) return;

  const old = findMeaning(field.value);
  const entry = pickAnother(ENTRIES, choice, old?.entry);

  if (old) type(field, old.start, old.end, textFor(entry));
  else type(field, field.value.length, field.value.length, gapAfter(field.value) + textFor(entry));

  // The next press of a key gives another one. After the mouse, somebody types on in the field.
  if (isByKey) button.focus();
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

  // Only a click of the mouse has a count.
  button.addEventListener('click', (event) => putMeaning(field, button, status, event.detail === 0));
  bar.append(button, status);

  return bar;
}

// A page that GitHub brings back, or an older version of this extension, leaves bars without a use.
function removeOldBars() {
  const own = new Set(bars.values());

  for (const bar of document.querySelectorAll('.lgtm-meanings')) {
    if (!own.has(bar)) bar.remove();
  }
}

function update() {
  isWaiting = false;
  removeOldBars();

  const fields = isPullRequest(location.pathname) ? findFields(document) : [];

  for (const [field, bar] of bars) {
    if (fields.includes(field) && bar.isConnected) continue;

    bar.remove();
    bars.delete(field);
  }

  for (const field of fields) {
    if (bars.has(field)) continue;

    const bar = makeBar(field);
    const row = rowOf(field);

    if (row) row.prepend(bar);
    else editorOf(field).after(bar);

    bar.classList.toggle('lgtm-meanings-in-row', Boolean(row));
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
