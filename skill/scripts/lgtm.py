#!/usr/bin/env python3
"""LGTM - Fetch and display random alternative meanings from lgtm.airscript.it"""

import argparse
import json
import os
import random
import sys
import tempfile
import time
import unicodedata
import urllib.request
from pathlib import Path

DATA_URL = "https://raw.githubusercontent.com/airscripts/lgtm/main/data/lgtm.json"
CACHE_FILE = Path.home() / ".cache" / "openclaw" / "lgtm" / "entries.json"
CACHE_MAX_AGE_SECONDS = 24 * 60 * 60
MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024

# The same weights as the site (src/lib/lgtm.ts): each entry weighs as much as its rarity.
RARITY_WEIGHTS = {"common": 60, "rare": 30, "epic": 15, "legendary": 5}
DEFAULT_RARITY = "common"


def clean(value):
    """Drop control and format characters, so fetched text cannot drive the terminal."""
    text = str(value)

    return "".join(ch for ch in text if not unicodedata.category(ch).startswith("C"))


def only_entries(data):
    """Keep the usable entries of a decoded dataset, or return None when it has none."""
    if not isinstance(data, list):
        return None

    entries = [e for e in data if isinstance(e, dict) and "id" in e and "meaning" in e]

    return entries or None


def write_cache(entries):
    CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)

    # Written beside the cache and then renamed, so a failed write never leaves half a file.
    # The name is unique, so two runs at once cannot write into each other's file.
    with tempfile.NamedTemporaryFile(
        "w", encoding="utf-8", dir=CACHE_FILE.parent, suffix=".tmp", delete=False
    ) as f:
        json.dump(entries, f, indent=2)

    os.replace(f.name, CACHE_FILE)


def keep_for_later(entries):
    """Cache the entries, and carry on without a cache where none can be written."""
    try:
        write_cache(entries)
    except OSError as e:
        print(f"Could not write the cache: {clean(e)}", file=sys.stderr)


def postpone_refresh():
    """Count an expired cache as fresh again, so a machine without network asks once a day."""
    try:
        os.utime(CACHE_FILE)
    except OSError:
        pass


def fetch_data():
    """Fetch LGTM data from GitHub and cache it."""
    try:
        req = urllib.request.Request(DATA_URL, headers={"User-Agent": "OpenClaw-LGTM/2.0"})

        with urllib.request.urlopen(req, timeout=30) as resp:
            body = resp.read(MAX_DOWNLOAD_BYTES + 1)

        if len(body) > MAX_DOWNLOAD_BYTES:
            raise ValueError("the dataset is larger than expected")

        entries = only_entries(json.loads(body.decode("utf-8")))

        if entries is None:
            raise ValueError("the dataset holds no entries")

        keep_for_later(entries)

        return entries
    except Exception as e:
        print(f"Error fetching data: {clean(e)}", file=sys.stderr)
        return None


def read_cache():
    try:
        with open(CACHE_FILE, encoding="utf-8") as f:
            return only_entries(json.load(f))
    except Exception:
        return None


def is_cache_fresh():
    try:
        age = time.time() - CACHE_FILE.stat().st_mtime
    except OSError:
        return False

    return 0 <= age < CACHE_MAX_AGE_SECONDS


def load_data():
    """Load data from a fresh cache, else fetch, else fall back to an expired cache."""
    cached = read_cache()

    if cached and is_cache_fresh():
        return cached

    fetched = fetch_data()

    if fetched:
        return fetched

    if cached:
        print("Using the expired cache.", file=sys.stderr)
        postpone_refresh()

    return cached


def rarity_of(entry):
    rarity = entry.get("rarity")

    is_known = isinstance(rarity, str) and rarity in RARITY_WEIGHTS

    return rarity if is_known else DEFAULT_RARITY


def weighted_random(entries):
    """Select random entry weighted by rarity."""
    weights = [RARITY_WEIGHTS[rarity_of(e)] for e in entries]

    return random.choices(entries, weights=weights, k=1)[0]


def rarity_odds(entries):
    """Chance in percent of drawing each rarity from these entries."""
    shares = {rarity: 0 for rarity in RARITY_WEIGHTS}

    for entry in entries:
        rarity = rarity_of(entry)
        shares[rarity] += RARITY_WEIGHTS[rarity]

    total = sum(shares.values())

    return {rarity: 100 * share / total for rarity, share in shares.items()}


def format_entry(entry):
    """Format entry for display."""
    tags = entry.get("tags")
    tag_list = ", ".join(clean(tag) for tag in tags) if isinstance(tags, list) else ""

    lines = [
        f"LGTM #{clean(entry.get('id', '?'))} [{clean(entry.get('rarity', 'unknown')).upper()}]",
        f"\"{clean(entry.get('meaning', ''))}\"",
        f"Category: {clean(entry.get('category', 'unknown'))}",
        f"Description: {clean(entry.get('description', ''))}",
        f"Tags: {tag_list}",
    ]

    return "\n".join(lines)


def print_categories(data):
    counts = {}

    for entry in data:
        category = clean(entry.get("category", "unknown"))
        counts[category] = counts.get(category, 0) + 1

    for category, count in sorted(counts.items()):
        print(f"  {category}: {count} entries")


def print_rarities(data):
    for rarity, percent in rarity_odds(data).items():
        print(f"  {rarity}: {percent:.1f}% (weight {RARITY_WEIGHTS[rarity]} per entry)")


def main():
    parser = argparse.ArgumentParser(description="LGTM - Alternative meanings generator")
    subparsers = parser.add_subparsers(dest="command", help="Commands")

    random_parser = subparsers.add_parser("random", help="Get random entry")
    random_parser.add_argument("--category", help="Filter by category")
    random_parser.add_argument("--rare", action="store_true", help="Only rare+")
    random_parser.add_argument("--epic", action="store_true", help="Only epic+")

    get_parser = subparsers.add_parser("get", help="Get entry by ID")
    get_parser.add_argument("id", type=int, help="Entry ID")

    list_parser = subparsers.add_parser("list", help="List categories or rarities")
    list_parser.add_argument("type", choices=["categories", "rarities"])

    subparsers.add_parser("fetch", help="Refresh data from source")

    args = parser.parse_args()

    if not args.command:
        parser.print_help()
        sys.exit(1)

    if args.command == "fetch":
        data = fetch_data()

        if not data:
            sys.exit(1)

        print(f"Cached {len(data)} entries")
        return

    data = load_data()

    if not data:
        print("Failed to load data. Run 'fetch' first.", file=sys.stderr)
        sys.exit(1)

    if args.command == "list":
        if args.type == "categories":
            print_categories(data)
        else:
            print_rarities(data)

    elif args.command == "get":
        entry = next((e for e in data if e.get("id") == args.id), None)

        if not entry:
            print(f"Entry #{args.id} not found", file=sys.stderr)
            sys.exit(1)

        print(format_entry(entry))

    elif args.command == "random":
        filtered = data

        if args.category:
            filtered = [e for e in filtered if e.get("category") == args.category.lower()]

        if args.rare:
            filtered = [e for e in filtered if e.get("rarity") in ("rare", "epic", "legendary")]

        if args.epic:
            filtered = [e for e in filtered if e.get("rarity") in ("epic", "legendary")]

        if not filtered:
            print("No entries match criteria", file=sys.stderr)
            sys.exit(1)

        print(format_entry(weighted_random(filtered)))


if __name__ == "__main__":
    main()
