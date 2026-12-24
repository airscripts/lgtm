import { appendFileSync, readFileSync } from 'node:fs';
import { choose, pick } from './pick.js';
import { commentFor, MARKER } from './comment.js';

const PAGE_SIZE = 100;
const MOST_PAGES = 30;
const TIMEOUT_MS = 10_000;

const env = process.env;

/** GitHub reads a line that starts with "::" as a command, so a text must stay on one line. */
function say(kind, text) {
  const line = text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.log(`::${kind}::${line}`);
}

async function request(path, options = {}) {
  const response = await fetch(`${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}${path}`, {
    ...options,
    signal: AbortSignal.timeout(TIMEOUT_MS),

    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${env.INPUT_TOKEN}`,
      'content-type': 'application/json',
      'user-agent': 'lgtm-meanings',
    },
  });

  if (!response.ok) {
    const { message = '' } = await response.json().catch(() => ({}));
    throw Object.assign(new Error(`GitHub answered ${response.status}: ${message}`), { status: response.status });
  }

  return response.json();
}

async function hasComment(number) {
  for (let page = 1; page <= MOST_PAGES; page++) {
    const comments = await request(`/issues/${number}/comments?per_page=${PAGE_SIZE}&page=${page}`);

    if (comments.some((comment) => comment.body?.startsWith(MARKER))) return true;
    if (comments.length < PAGE_SIZE) return false;
  }

  // Rather silent than twice.
  return true;
}

function reasonFor(error) {
  if (error.status !== 403 && error.status !== 404) return error.message;

  return `${error.message}. The job may need "pull-requests: write", which a pull request from a fork usually cannot get.`;
}

async function run() {
  const entries = JSON.parse(readFileSync(new URL('../data/lgtm.json', import.meta.url), 'utf8'));
  const chosen = choose(entries, { category: env.INPUT_CATEGORY, rarity: env.INPUT_RARITY });
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));

  if (event.action !== 'submitted' || event.review?.state?.toLowerCase() !== 'approved') {
    console.log('This is no approval, so there is nothing to say.');
    return;
  }

  const body = commentFor(pick(chosen));

  // A joke that cannot be told must not turn a review red.
  try {
    if (await hasComment(event.pull_request.number)) {
      console.log('This pull request has its meaning already.');
      return;
    }

    await request(`/issues/${event.pull_request.number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
  } catch (error) {
    say('warning', `The meaning is only in the summary of this run. ${reasonFor(error)}`);
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${body}\n`);
  }
}

try {
  await run();
} catch (error) {
  say('error', error.message);
  process.exitCode = 1;
}
