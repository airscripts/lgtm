# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-27

### Added

- A GitHub Action that comments a random meaning when somebody approves a pull request.
  Jokes among friends appear only when a workflow names their category.
- A browser extension for Chrome, Edge, and Firefox that puts a random meaning into a review.
- The MIT License, so that others may use the code and the meanings.
- A skill that lets an agent look up meanings.
- The Beelzebub category with thirteen meanings, and two new ones for Gayjin Mateo and Meijin.

### Changed

- The site is published on Cloudflare Pages, and only from `main`.

### Fixed

- The footer no longer shows a space before the period.
- Canonical and `og:url` addresses no longer end in `.html`, and the mascot greets on the home
  page again.
- The rarity odds on the home page are the odds of the draw.
- Category and rarity lists no longer show an empty page after the page size changes.
- Search ignores spaces around the query.
- The home page statistics show without JavaScript.
- The closed mobile menu is out of reach of the keyboard.
- The copy button reports success only when the copy worked.
- The skill weights filtered draws, works without a description or a writable cache, and
  refreshes its cache once a day.

### Security

- Updated Astro, React, and the other dependencies, which clears nearly all known advisories.
- Workflow actions are pinned to commits, the deploy job receives only its two secrets, and an
  older run cannot publish over a newer site.
- The site sends `Strict-Transport-Security` and a tighter content policy.
- Added a security policy.

## [1.0.0] - 2026-04-06

### Added

- The catalog with random, browse, category, rarity, and settings pages, and a permanent address
  for each meaning.

[Unreleased]: https://github.com/airscripts/lgtm/compare/1.1.0...HEAD
[1.1.0]: https://github.com/airscripts/lgtm/compare/1.0.0...1.1.0
[1.0.0]: https://github.com/airscripts/lgtm/releases/tag/1.0.0
