import rawData from '../../data/lgtm.json';
import { CATEGORY_COLORS, CATEGORY_TAGLINES } from '@/lib/content';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { CATEGORIES, CATEGORY_LABELS, RARITY_WEIGHTS } from '@/lib/lgtm';

const REQUIRED_TEXT_FIELDS = ['meaning', 'category', 'rarity'];
const OPTIONAL_TEXT_FIELDS = ['description', 'created_at'];

const entries = rawData as Record<string, unknown>[];

function isFilledText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function idsFailing(isValid: (entry: Record<string, unknown>) => boolean): unknown[] {
  return entries.filter((entry) => !isValid(entry)).map((entry) => entry.id);
}

describe('lgtm data file', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should hold a non-empty list of entries', () => {
    expect(Array.isArray(rawData)).toBe(true);
    expect(entries.length).toBeGreaterThan(0);
  });

  test('should give every entry a positive whole number as id', () => {
    expect(idsFailing((entry) => Number.isInteger(entry.id) && (entry.id as number) > 0)).toEqual([]);
  });

  test('should not repeat an id', () => {
    const ids = entries.map((entry) => entry.id);
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);

    expect(repeated).toEqual([]);
  });

  test('should fill every required text field', () => {
    for (const field of REQUIRED_TEXT_FIELDS) {
      expect(idsFailing((entry) => isFilledText(entry[field]))).toEqual([]);
    }
  });

  test('should not leave an optional text field blank when it is present', () => {
    for (const field of OPTIONAL_TEXT_FIELDS) {
      expect(idsFailing((entry) => entry[field] === undefined || isFilledText(entry[field]))).toEqual([]);
    }
  });

  test('should hold only non-empty tags when tags are present', () => {
    function hasValidTags(entry: Record<string, unknown>): boolean {
      if (entry.tags === undefined) return true;
      return Array.isArray(entry.tags) && entry.tags.every(isFilledText);
    }

    expect(idsFailing(hasValidTags)).toEqual([]);
  });

  test('should use only known rarities', () => {
    const rarities = Object.keys(RARITY_WEIGHTS);

    expect(idsFailing((entry) => rarities.includes(entry.rarity as string))).toEqual([]);
  });

  test('should use only known categories', () => {
    const categories: readonly string[] = CATEGORIES;

    expect(idsFailing((entry) => categories.includes(entry.category as string))).toEqual([]);
  });
});

describe('category lookups', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should give every known category a label, a tagline, and a colour', () => {
    for (const category of CATEGORIES) {
      expect(isFilledText(CATEGORY_LABELS[category])).toBe(true);
      expect(isFilledText(CATEGORY_TAGLINES[category])).toBe(true);
      expect(CATEGORY_COLORS[category]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
