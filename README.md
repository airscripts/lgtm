# LGTM

A fully static web application that catalogs alternative meanings for the acronym LGTM. Generate a random interpretation, browse the full collection, filter by category and rarity, and share individual entries via permanent URLs.

Live at: https://lgtm.airscript.it

---

## Overview

LGTM collects hundreds alternative meanings for "LGTM" (Looks Good To Me), organized by:

- **Rarity**: common, rare, epic, legendary (weighted random generation)
- **Category**: beelzebub, chaotic, corporate, existential, funny, mateo, meijin, nerd, sarcastic, wholesome

The site is fully static (no server-side rendering, no database). All data lives in `data/lgtm.json`.

---

## Review Action

The action comments a random meaning when somebody approves a pull request. Each pull request gets one, however many people approve it.

```yaml
name: LGTM

on:
  pull_request_review:
    types: [submitted]

permissions:
  pull-requests: write

# Two approvals at once take turns, so that the second one sees the comment of the first.
concurrency: lgtm-${{ github.event.pull_request.number }}-${{ github.event.review.state }}

jobs:
  meaning:
    if: github.event.review.state == 'approved'
    runs-on: ubuntu-latest

    steps:
      - uses: airscripts/lgtm@1.1.0
```

| Input      | Description                                                                     |
| :--------- | :------------------------------------------------------------------------------ |
| `category` | Only these categories, separated by commas, such as `nerd, wholesome`           |
| `rarity`   | Only these rarities, separated by commas: `common`, `rare`, `epic`, `legendary` |
| `token`    | The token that writes the comment, by default the one of the workflow           |

- Without a `category` it leaves out `mateo`, `beelzebub`, `meijin`, and two of `funny`: "Looks Gay To Me" and "Looks Goffredo To Me". They are jokes among friends, and appear only when you name their category.
- It sends nothing anywhere but to GitHub, and it needs no checkout.
- On a pull request from a fork, GitHub normally gives the workflow a token that can only read. The meaning is then in the summary of the run.
- A meaning that cannot be written is a warning. Only a wrong input fails the run.

---

## Browser Extension

An extension for Chrome, Edge, and Firefox puts a random meaning into your review on GitHub with one click. It asks for access to `github.com` only, and it collects nothing.

```sh
pnpm build:extension   # Build the package to ./extension/dist
```

How to try it, what it can access, and how to publish it is in [`extension/README.md`](extension/README.md).

---

## Installation

Requires Node.js >= 24 and pnpm >= 10.

```sh
pnpm install
```

---

## Development

```sh
pnpm dev        # Start local dev server at http://localhost:4321
pnpm build      # Build static output to ./dist
pnpm preview    # Serve the built output locally
```

---

## Routes

| Route                     | Description                                          |
| :------------------------ | :--------------------------------------------------- |
| `/`                       | Homepage with weighted-random generator island       |
| `/random`                 | Static redirect page — picks a random entry client-side and immediately navigates |
| `/browse`                 | Full catalog with keyword search, category/rarity filter, and sort |
| `/lgtm/[id]`              | Detail page for a single entry, shareable URL        |
| `/categories`             | Grid of all categories with sample entries           |
| `/categories/[category]`  | All entries within a single category                 |

---

## Theme Switcher

The navbar includes a 3-state theme toggle: **system** (default) → **light** → **dark** → system.

- Default follows the OS `prefers-color-scheme` media query
- The selected mode is persisted to `localStorage` under the key `lgtm-theme`
- A no-flash inline script in `<head>` reads the stored value and sets `data-theme` on `<html>` before CSS paints, preventing a flash of the wrong theme on reload

---

## Testing

Uses Vitest with React Testing Library and jsdom.

```sh
pnpm test          # Run tests once
pnpm test:watch    # Run tests in watch mode
```

Test files live in `src/test/` and cover:

- `lgtm.test.ts` — data loader functions and constants
- `random.test.ts` — weighted random selection logic
- `theme-switcher.test.tsx` — 3-state cycle, localStorage persistence, aria labels
- `legendary-effect.test.tsx` — particle component rendering and accessibility attributes

---

## CI

GitHub Actions runs on every push and pull request to `main`:

1. Checkout
2. Set up pnpm
3. Set up Node.js 24
4. `pnpm install --frozen-lockfile`
5. `pnpm build`
6. `pnpm test`

See `.github/workflows/main.yml`.

---

## Deployment

Deployed as a static site on Cloudflare Pages. The Deploy workflow publishes every push to `main`; pull requests are built and tested but not deployed. A run whose commit is no longer the head of `main` publishes nothing, so an older run cannot replace a newer site, and going back takes a revert commit. Security headers live in `public/_headers`. No server functions are used.

To deploy your own fork, create a Cloudflare Pages project named `lgtm` and add `CLOUDFLARE_API_TOKEN` (Pages edit) and `CLOUDFLARE_ACCOUNT_ID` as repository secrets.

---

## Contributing

1. Fork the repository
2. Add new entries to `data/lgtm.json` following the existing schema (numeric `id`, `acronym: "LGTM"`, `meaning`, `category`, `rarity`, optional `description` and `tags`)
3. Keep IDs contiguous — the next ID is `max(existing ids) + 1`
4. Run `pnpm build` and `pnpm test` before opening a pull request

---

## License

MIT. See [`LICENSE`](LICENSE).
