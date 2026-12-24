---
name: lgtm-openclaw
version: "1.0.0"
description: >
  Generate random alternative meanings for LGTM from the command line.
  Fetch entries from the official lgtm.airscript.it dataset with weighted rarity selection.
  Perfect for code reviews, CLI tools, and automation.
author: Clawdeeo (@clawdeeo)
source_url: https://github.com/airscripts/lgtm
---

# LGTM OpenClaw Skill

Generate creative alternative meanings for "Looks Good To Me" directly from your terminal.

## Features

- HTTP fetching of the full dataset
- Weighted random selection: each entry weighs as much as its rarity (common 60, rare 30, epic 15,
  legendary 5), so the odds of a tier depend on how many entries it holds
- Filter by category or rarity tier; a filtered draw is weighted the same way
- Local cache, refreshed after 24 hours and kept for offline use when the refresh fails
- Control characters are stripped from everything printed
- Perfect for CI/CD pipelines and git hooks

## Installation

```bash
cp -r skill ~/.openclaw/skills/lgtm
```

## Commands

| Command | Description |
|---------|-------------|
| `python3 scripts/lgtm.py random` | Random entry (weighted) |
| `python3 scripts/lgtm.py random --category nerd` | Random from category (weighted) |
| `python3 scripts/lgtm.py random --rare` | Random rare, epic, or legendary (weighted) |
| `python3 scripts/lgtm.py random --epic` | Random epic or legendary (weighted) |
| `python3 scripts/lgtm.py get 42` | Get specific entry by ID |
| `python3 scripts/lgtm.py list categories` | Show all categories with their entry counts |
| `python3 scripts/lgtm.py list rarities` | Show the current odds of each rarity |
| `python3 scripts/lgtm.py fetch` | Refresh cache from source |

## Categories

The dataset defines the categories, and new ones appear over time. Run
`python3 scripts/lgtm.py list categories` for the current list.

## Data Source

Entries sourced from lgtm.airscript.it by @airscript

## Example Output

LGTM #191 [COMMON]
"Low Grade, Totally Merged"
Category: sarcastic
Description: Not your best work. You know it. They know it. Merge anyway.
Tags: sarcasm, quality, merge

## License

MIT - Same as the main LGTM project.
