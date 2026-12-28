// @vitest-environment node
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { commentFor, MARKER } from '../../action/comment.js';
import { choose, pick, RARITY_WEIGHTS as ACTION_WEIGHTS } from '../../action/pick.js';
import { getAllEntries, RARITY_WEIGHTS } from '@/lib/lgtm';
import { makeEntry } from '@/test/fixtures';

type Sent = { method: string; url: string; token?: string; body: string };

let folder: string;
let server: Server;
let sent: Sent[];
let comments: { body: string | null }[];
let refusal: number | undefined;

const approval = { action: 'submitted', review: { state: 'approved' }, pull_request: { number: 7 } };

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'lgtm-'));
  sent = [];
  comments = [];
  refusal = undefined;

  server = createServer((request, response) => {
    let body = '';
    request.on('data', (part) => (body += part));

    request.on('end', () => {
      sent.push({ method: request.method!, url: request.url!, token: request.headers.authorization, body });

      const page = Number(new URL(request.url!, 'http://localhost').searchParams.get('page') ?? 1);
      const isRefused = request.method === 'POST' && refusal;

      response.writeHead(isRefused ? refusal! : 200, { 'content-type': 'application/json' });

      const found = comments.slice((page - 1) * 100, page * 100);
      response.end(JSON.stringify(isRefused ? { message: 'Resource not accessible' } : found));
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(() => {
  server.close();
  rmSync(folder, { recursive: true });
});

function run(event: object, inputs: Record<string, string> = {}) {
  writeFileSync(join(folder, 'event.json'), JSON.stringify(event));
  writeFileSync(join(folder, 'summary.md'), '');

  const env = {
    GITHUB_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    GITHUB_REPOSITORY: 'owner/name',
    GITHUB_EVENT_PATH: join(folder, 'event.json'),
    GITHUB_STEP_SUMMARY: join(folder, 'summary.md'),
    INPUT_TOKEN: 'secret',
    INPUT_CATEGORY: '',
    INPUT_RARITY: '',
    ...inputs,
  };

  return new Promise<{ code: number; output: string; summary: string }>((resolve) => {
    execFile(process.execPath, ['action/index.js'], { env }, (error, stdout, stderr) => {
      const summary = readFileSync(env.GITHUB_STEP_SUMMARY, 'utf8');
      resolve({ code: Number(error?.code ?? 0), output: stdout + stderr, summary });
    });
  });
}

const posts = () => sent.filter(({ method }) => method === 'POST');

describe('review action', () => {
  test('should comment one meaning on an approved pull request', async () => {
    const { code, output } = await run(approval, { INPUT_RARITY: 'Legendary, epic' });

    expect(code).toBe(0);
    expect(output).not.toContain('secret');
    expect(posts()).toHaveLength(1);
    expect(posts()[0]).toMatchObject({ url: '/repos/owner/name/issues/7/comments', token: 'Bearer secret' });

    const { body } = JSON.parse(posts()[0]!.body);
    const id = Number(/\/lgtm\/(\d+)\)/.exec(body)![1]);

    expect(body.startsWith(MARKER)).toBe(true);
    expect(['legendary', 'epic']).toContain(getAllEntries().find((entry) => entry.id === id)!.rarity);
  });

  test('should stay silent when the pull request has its meaning, even far down', async () => {
    comments = [...Array.from({ length: 130 }, () => ({ body: null })), { body: `${MARKER}\n\nLGTM` }];

    expect((await run(approval)).code).toBe(0);
    expect(posts()).toHaveLength(0);
  });

  test('should not take a quoted meaning for its own', async () => {
    comments = [{ body: `> ${MARKER}` }];
    await run(approval);

    expect(posts()).toHaveLength(1);
  });

  test.each([
    { ...approval, review: { state: 'changes_requested' } },
    { ...approval, review: { state: 'commented' } },
    { ...approval, action: 'dismissed' },
    { ref: 'refs/heads/main' },
  ])('should ask GitHub nothing without an approval: %j', async (event) => {
    expect((await run(event)).code).toBe(0);
    expect(sent).toHaveLength(0);
  });

  test('should put the meaning into the summary when it may not comment', async () => {
    refusal = 403;
    const { code, output, summary } = await run(approval);

    expect(code).toBe(0);
    expect(output).toContain('::warning::The meaning is only in the summary of this run.');
    expect(output).toContain('GitHub answered 403: Resource not accessible. The job may need "pull-requests: write"');
    expect(summary).toContain('**LGTM: [');
  });

  test('should not fail a review when GitHub does not answer', async () => {
    const { code, output } = await run(approval, { GITHUB_API_URL: 'http://127.0.0.1:1' });

    expect(code).toBe(0);
    expect(output).toContain('::warning::');
  });

  test.each([
    [{ INPUT_CATEGORY: 'fun' }, 'There is no category "fun". Use one of: beelzebub, chaotic'],
    [{ INPUT_RARITY: 'mythic' }, 'There is no rarity "mythic". Use one of: common, epic, legendary, rare.'],
    [{ INPUT_CATEGORY: 'a\n::warning::b' }, '::error::There is no category "a%0A::warning::b"'],
  ])('should name the choices for a wrong input: %j', async (inputs, message) => {
    const { code, output } = await run({ ref: 'refs/heads/main' }, inputs);

    expect(code).toBe(1);
    expect(output).toContain(message);
  });
});

describe('description of the action', () => {
  test('should offer what the program reads', () => {
    const inputs = readFileSync('action.yml', 'utf8').split('inputs:')[1]!.split('runs:')[0]!;

    expect([...inputs.matchAll(/^ {2}(\w+):$/gm)].map(([, name]) => name)).toEqual(['category', 'rarity', 'token']);
    expect(inputs).toContain('default: ${{ github.token }}');
  });
});

describe('picking for the action', () => {
  test('should weigh rarities as the site does', () => {
    expect(ACTION_WEIGHTS).toEqual(RARITY_WEIGHTS);
  });

  test('should reach each entry by its weight, and no other', () => {
    const entries = [makeEntry({ id: 1, rarity: 'common' }), makeEntry({ id: 2, rarity: 'legendary' })];

    expect(pick(entries, () => 0).id).toBe(1);
    expect(pick(entries, () => 59.9 / 65).id).toBe(1);
    expect(pick(entries, () => 60.1 / 65).id).toBe(2);
    expect(pick(entries, () => 0.999999).id).toBe(2);
  });

  test('should tell jokes among friends only when their category is named', () => {
    const drawn = [{}, { category: ' , ' }].flatMap((inputs) => choose(getAllEntries(), inputs));
    const isJoke = /\b(gay|gayjin|goffredo|mateo|meijin|mario|gabriele|giovanni)\b/i;

    expect(drawn.length).toBeGreaterThan(200);
    expect(drawn.filter(({ meaning }) => isJoke.test(meaning))).toEqual([]);

    const names = (category: string) =>
      choose(getAllEntries(), { category }).map(({ meaning }: { meaning: string }) => meaning);

    expect(names('mateo')).toContain('Looks Good To Mateo');
    expect(names('beelzebub')).toContain('Looks Good To Mario');
    expect(names('funny')).toContain('Looks Gay To Me');
    expect(names('funny')).toContain('Looks Goffredo To Me');
    expect(names('meijin')).toContain('Looks Good to Meijin');
  });

  test('should say when a category has nothing of a rarity', () => {
    const entries = [
      makeEntry({ category: 'nerd', rarity: 'common' }),
      makeEntry({ category: 'funny', rarity: 'epic' }),
    ];

    expect(() => choose(entries, { category: 'nerd', rarity: 'epic' })).toThrow('No meaning is both in "nerd"');
  });
});

describe('comment of the action', () => {
  test('should show a text as it is written', () => {
    const body = commentFor(makeEntry({ meaning: 'Let_us *Go* <b>', description: 'See #1 [x](y)' }));

    expect(body).toContain('Let\\_us \\*Go\\* \\<b\\>');
    expect(body).toContain('See \\#1 \\[x\\](y)');
  });

  test('should mention nobody and link no issue', () => {
    // GitHub links both even behind a backslash.
    for (const { meaning, description = '' } of getAllEntries()) expect(meaning + description).not.toMatch(/@|#\d/);
  });
});
