// @vitest-environment node
import { readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import type { Context } from 'node:vm';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { pick as pickForAction } from '../../action/pick.js';
import { packageFiles, zip } from '../../extension/build.js';
import { getAllEntries, RARITY_WEIGHTS } from '@/lib/lgtm';
import type { LGTMEntry } from '@/lib/lgtm';
import { makeEntry } from '@/test/fixtures';

type Choice = { category: string; rarity: string };
type Dom = { window: Window & { close: () => void }; getInternalVMContext: () => Context };

type Picking = {
  pick: (entries: LGTMEntry[], random?: () => number) => LGTMEntry;
  pickAnother: (entries: LGTMEntry[], choice: Choice, last?: LGTMEntry) => LGTMEntry;
};

const files = new Map<string, Buffer>(packageFiles() as [string, Buffer][]);
const manifest = JSON.parse(files.get('manifest.json')!.toString());

// The name in a variable, because jsdom comes without types.
const library = 'jsdom';
const { JSDOM } = (await import(library)) as { JSDOM: new (html: string, options: object) => Dom };

const pages: Dom[] = [];

afterEach(() => {
  for (const page of pages.splice(0)) page.window.close();
});

function readPage(name: string): string {
  return readFileSync(`src/test/pages/${name}.html`, 'utf8');
}

function open(html: string, path = '/owner/name/pull/7', saved: Partial<Choice> | Error = {}, scripts?: string[]) {
  const dom = new JSDOM(html, { url: `https://github.com${path}`, runScripts: 'outside-only' });
  const { window } = dom;
  const run = (code: string): unknown => runInContext(code, dom.getInternalVMContext());

  const store = { ...saved };

  const get = async (defaults: Choice) => {
    if (saved instanceof Error) throw saved;
    return { ...defaults, ...store };
  };

  const set = vi.fn(async (values: Choice) => void Object.assign(store, values));
  Object.assign(window, { chrome: { storage: { local: { get, set } } } });

  // One after the other and in one scope, as a browser runs them.
  for (const name of scripts ?? manifest.content_scripts[0].js) run(files.get(name)!.toString());

  pages.push(dom);
  return { page: window.document, window, run, set };
}

const buttonsIn = (page: Document) => [...page.querySelectorAll<HTMLButtonElement>('.lgtm-meanings button')];
const lineFor = (entry: LGTMEntry) => (open('').run('textFor') as (entry: LGTMEntry) => string)(entry);
const settle = (time = 0) => new Promise((resolve) => setTimeout(resolve, time));

async function press(page: Document) {
  buttonsIn(page)[0]!.click();
  await settle();
}

const LINE = /LGTM[^\n[]+\[[^\n]+\]\(https:\/\/lgtm\.airscript\.it\/lgtm\/(\d+)\)\.?/g;
const idsIn = (text: string) => [...text.matchAll(LINE)].map(([, id]) => Number(id));

describe('button on a pull request', () => {
  test.each([
    ['conversation', '#new_comment_field'],
    ['conversation-app', 'textarea'],
    ['review', '#review'],
    ['review-new', '[role="dialog"] textarea'],
  ])('should stand below the field of %s and nowhere else', async (name, selector) => {
    const { page } = open(readPage(name));
    const [button, ...others] = buttonsIn(page);

    expect(others).toHaveLength(0);
    expect(button!.type).toBe('button');
    expect(button!.textContent).toBe('Random LGTM Meaning');
    expect(button!.parentElement!.previousElementSibling!.contains(page.querySelector(selector))).toBe(true);

    await press(page);
    expect(idsIn(page.querySelector<HTMLTextAreaElement>(selector)!.value)).toHaveLength(1);

    const written = [...page.querySelectorAll('textarea')].filter((field) => idsIn(field.value).length > 0);
    expect(written).toHaveLength(1);
  });

  test('should stand in the row of the new page that sends a comment', async () => {
    const { page } = open(readPage('conversation-new'));
    const buttons = buttonsIn(page);

    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.parentElement).toBe(page.querySelector('#send')!.firstElementChild);

    await press(page);

    const written = [...page.querySelectorAll('textarea')].filter((field) => idsIn(field.value).length > 0);
    expect(written).toEqual([page.querySelector('[aria-label="Add comment form"] textarea')]);
  });

  test.each(['/owner/name/issues/7', '/owner/name/pulls', '/pulls', '/owner/pull/7', '/owner/name/pull/new'])(
    'should not stand on %s',
    (path) => {
      expect(buttonsIn(open(readPage('conversation'), path).page)).toHaveLength(0);
    },
  );

  test('should change nothing on a page it does not know', () => {
    const { page } = open('<main><textarea aria-label="Something new"></textarea></main>');
    expect(page.body.innerHTML).toBe('<main><textarea aria-label="Something new"></textarea></main>');
  });

  test('should follow a page that replaces its parts', async () => {
    const { page, window } = open('<main></main>', '/pulls');
    const main = page.querySelector('main')!;

    window.history.pushState({}, '', '/owner/name/pull/7');
    main.innerHTML = readPage('conversation');
    await settle(150);
    expect(buttonsIn(page)).toHaveLength(1);

    main.innerHTML = readPage('conversation');
    await settle(150);
    expect(buttonsIn(page)).toHaveLength(1);

    page.querySelector('.lgtm-meanings')!.remove();
    await settle(150);
    expect(buttonsIn(page)).toHaveLength(1);

    window.history.pushState({}, '', '/owner/name/issues/7');
    main.append(page.createElement('p'));
    await settle(150);
    expect(buttonsIn(page)).toHaveLength(0);
  });

  test('should replace a button that nothing listens to any more', async () => {
    const { page, window } = open(readPage('conversation'));

    // GitHub shows a copy of the page on the way back, and an update leaves the old button behind.
    page.body.replaceWith(page.body.cloneNode(true));
    await settle(150);
    expect(buttonsIn(page)).toHaveLength(1);

    await press(page);
    expect(idsIn(page.querySelector<HTMLTextAreaElement>('#new_comment_field')!.value)).toHaveLength(1);

    window.history.pushState({}, '', '/owner/name/issues/7');
    page.body.replaceWith(page.body.cloneNode(true));
    await settle(150);
    expect(buttonsIn(page)).toHaveLength(0);
  });
});

describe('text of the button', () => {
  function openField(value: string, saved?: Partial<Choice> | Error) {
    const opened = open(readPage('conversation'), undefined, saved);
    const field = opened.page.querySelector<HTMLTextAreaElement>('#new_comment_field')!;

    field.value = value;
    return { ...opened, field };
  }

  test.each([
    ['', /^LGTM/],
    ['Nice work.', /^Nice work\.\n\nLGTM/],
    ['Nice work.\n', /^Nice work\.\n\nLGTM/],
    ['Nice work.\n\n', /^Nice work\.\n\nLGTM/],
  ])('should come after what is written: %j', async (value, expected) => {
    const { page, field } = openField(value);
    await press(page);

    expect(field.value).toMatch(expected);
  });

  test('should replace only the last meaning', async () => {
    const { page, field } = openField('Before.');
    await press(page);

    const [first] = idsIn(field.value);
    field.value += ' After.\n\nThe end.';
    await press(page);

    const ids = idsIn(field.value);
    expect(ids).toHaveLength(1);
    expect(ids[0]).not.toBe(first);
    expect(field.value.replace(LINE, '')).toBe('Before.\n\n After.\n\nThe end.');
  });

  test('should leave a meaning alone that is quoted or changed', async () => {
    const line = lineFor(getAllEntries()[0]!);
    const written = `> ${line}\n\n${line.replace('Good', 'Great')}`;
    const { page, field } = openField(written);

    await press(page);
    expect(field.value.startsWith(`${written}\n\nLGTM`)).toBe(true);
  });

  test('should replace its own meaning when the same one is quoted below', async () => {
    const line = lineFor(getAllEntries()[0]!);
    const { page, field } = openField(`${line}\n\n> ${line}`);
    await press(page);

    expect(field.value.endsWith(`\n\n> ${line}`)).toBe(true);
    expect(field.value.startsWith(line)).toBe(false);
    expect(idsIn(field.value)).toHaveLength(2);
  });

  test('should let somebody type on after a click of the mouse', async () => {
    const { page, window, field } = openField('');
    const { MouseEvent } = window as unknown as typeof globalThis;

    buttonsIn(page)[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await settle();

    expect(page.activeElement).toBe(field);
    expect(field.selectionStart).toBe(field.value.length);
  });

  test('should tell the page and the reader, and submit nothing', async () => {
    const { page, field } = openField('');
    const onInput = vi.fn();
    const onSubmit = vi.fn();

    page.addEventListener('input', onInput);
    page.addEventListener('submit', onSubmit);
    await press(page);

    expect(onInput).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(page.activeElement).toBe(buttonsIn(page)[0]);

    const { meaning } = getAllEntries().find(({ id }) => id === idsIn(field.value)[0])!;
    expect(page.querySelector('[role="status"]')!.textContent).toBe(`LGTM: ${meaning}`);
  });

  test('should keep to the choice of the small window', async () => {
    const { page, field } = openField('', { category: 'mateo', rarity: 'epic' });
    const seen = new Set<number>();

    for (let time = 0; time < 30; time++) {
      await press(page);
      seen.add(idsIn(field.value)[0]!);
    }

    for (const id of seen) {
      expect(getAllEntries().find((entry) => entry.id === id)).toMatchObject({ category: 'mateo', rarity: 'epic' });
    }
  });

  test('should pick from all meanings when the choice cannot be read', async () => {
    const { page, field } = openField('', new Error('Extension context invalidated.'));
    await press(page);

    expect(idsIn(field.value)).toHaveLength(1);
  });

  test('should write each meaning as a sentence with a link, and nothing else', () => {
    const { run } = openField('');
    const textFor = run('textFor') as (entry: LGTMEntry) => string;

    for (const entry of getAllEntries()) {
      const text = textFor(entry);

      expect(idsIn(text)).toEqual([entry.id]);
      expect(text).toMatch(/^LGTM[!,.][^*\n]+$/);
      expect(text.replace(/\]\([^)]+\)/, '')).toMatch(/[^.!?][.!?]$/);
    }

    const odd = textFor(makeEntry({ meaning: 'Let_us [Go] <b>To*</b> `Mars`' }));
    expect(odd).toContain('[Let\\_us \\[Go\\] \\<b\\>To\\*\\</b\\> \\`Mars\\`](');
  });
});

describe('picking for the extension', () => {
  const { run } = open('', '/', {}, ['pick.js']);
  const { pick, pickAnother } = run('({ pick, pickAnother })') as Picking;
  const all = { category: '', rarity: '' };

  test('should pick what the site and the action pick', () => {
    expect({ ...(run('RARITY_WEIGHTS') as object) }).toEqual(RARITY_WEIGHTS);

    for (let step = 0; step < 1000; step++) {
      expect(pick(getAllEntries(), () => step / 1000)).toBe(pickForAction(getAllEntries(), () => step / 1000));
    }
  });

  test('should not repeat a meaning when there is another', () => {
    const entries = [makeEntry({ id: 1 }), makeEntry({ id: 2, category: 'funny' })];

    expect(pickAnother(entries, all, entries[0]).id).toBe(2);
    expect(pickAnother(entries, { ...all, category: 'nerd' }, entries[0]).id).toBe(1);
  });

  test('should pick from all when the choice is empty', () => {
    const entries = [makeEntry({ id: 1, category: 'nerd', rarity: 'common' })];
    expect(pickAnother(entries, { category: 'nerd', rarity: 'epic' }).id).toBe(1);
  });
});

describe('small window', () => {
  const popup = files.get('popup.html')!.toString();
  const scripts = [...popup.matchAll(/<script src="([^"]+)"/g)].map(([, name]) => name!);

  async function openPopup(saved: Partial<Choice> = {}) {
    const opened = open(popup, '/', saved, scripts);
    await settle();

    const select = (name: string) => opened.page.querySelector<HTMLSelectElement>(`#${name}`)!;
    const status = () => opened.page.querySelector('[role="status"]')!.textContent;

    const change = (name: string, value: string) => {
      select(name).value = value;
      select(name).dispatchEvent(new (opened.window as unknown as typeof globalThis).Event('change'));
    };

    return { ...opened, select, status, change };
  }

  test('should offer every category and rarity, and say how many meanings are left', async () => {
    const { select, status, change, set } = await openPopup();
    const categories = [...new Set(getAllEntries().map(({ category }) => category))].sort();

    expect([...select('category').options].map(({ value }) => value)).toEqual(['', ...categories]);
    expect([...select('rarity').options].map(({ value }) => value)).toEqual(['', ...Object.keys(RARITY_WEIGHTS)]);
    expect(status()).toBe(`The button picks from ${getAllEntries().length} meanings.`);

    change('category', 'meijin');
    expect(status()).toBe('The button picks from one meaning.');
    expect({ ...set.mock.lastCall![0] }).toEqual({ category: 'meijin', rarity: '' });

    change('rarity', 'common');
    expect(status()).toBe(`Nothing is both. The button picks from all ${getAllEntries().length} meanings.`);
  });

  test('should show what was chosen, and forget what is gone', async () => {
    const { select } = await openPopup({ category: 'gone', rarity: 'epic' });

    expect(select('category').value).toBe('');
    expect(select('rarity').value).toBe('epic');
  });
});

describe('package of the extension', () => {
  test('should hold only these files, and no more than 100 KB', () => {
    expect([...files.keys()]).toEqual([
      'content.css',
      'content.js',
      'data.js',
      'icons/128.png',
      'icons/16.png',
      'icons/32.png',
      'icons/48.png',
      'manifest.json',
      'page.js',
      'pick.js',
      'popup.css',
      'popup.html',
      'popup.js',
    ]);

    expect(zip([...files]).length).toBeLessThan(100_000);
    expect(zip([...files]).equals(zip(packageFiles()))).toBe(true);
  });

  test('should name in the manifest only files that are there', () => {
    const [script] = manifest.content_scripts;
    const icons = [...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon)];

    for (const name of [...script.js, ...script.css, ...icons, manifest.action.default_popup]) {
      expect(files.has(name as string)).toBe(true);
    }

    for (const [size, name] of Object.entries(manifest.icons)) {
      expect(files.get(name as string)!.readUInt32BE(16)).toBe(Number(size));
    }
  });

  test('should ask for GitHub and the storage only', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.permissions).toEqual(['storage']);
    expect(manifest.content_scripts.flatMap(({ matches }: { matches: string[] }) => matches)).toEqual([
      'https://github.com/*',
    ]);

    for (const key of ['host_permissions', 'optional_permissions', 'background', 'web_accessible_resources']) {
      expect(manifest).not.toHaveProperty(key);
    }

    expect(manifest.browser_specific_settings.gecko.data_collection_permissions).toEqual({ required: ['none'] });
  });

  test('should talk to nobody and write no HTML', () => {
    const code = [...files].filter(([name]) => name.endsWith('.js')).map(([, content]) => content.toString());

    expect(code.join('\n')).not.toMatch(
      /fetch\(|XMLHttpRequest|WebSocket|sendBeacon|import\(|innerHTML|insertAdjacentHTML|eval\(|\.submit\(/,
    );
  });

  test('should describe itself as briefly as the stores want', () => {
    expect(manifest.description.length).toBeLessThanOrEqual(132);
  });
});
