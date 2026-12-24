import { canonicalPath } from '@/lib/canonical';
import { describe, test, expect, vi, beforeEach } from 'vitest';

describe('canonical path', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should map the built index file to the root', () => {
    expect(canonicalPath('/index.html')).toBe('/');
  });

  test('should map a bare index to the root', () => {
    expect(canonicalPath('/index')).toBe('/');
  });

  test('should keep the root unchanged', () => {
    expect(canonicalPath('/')).toBe('/');
  });

  test('should strip the html extension from a page', () => {
    expect(canonicalPath('/browse.html')).toBe('/browse');
  });

  test('should keep a path that has no extension', () => {
    expect(canonicalPath('/browse')).toBe('/browse');
  });

  test('should keep nested paths', () => {
    expect(canonicalPath('/categories/nerd.html')).toBe('/categories/nerd');
  });

  test('should map a nested index file to its folder', () => {
    expect(canonicalPath('/categories/index.html')).toBe('/categories');
  });

  test('should only strip the extension at the end of the path', () => {
    expect(canonicalPath('/notes.html/page')).toBe('/notes.html/page');
  });

  test('should keep a page whose name merely ends with index', () => {
    expect(canonicalPath('/reindex.html')).toBe('/reindex');
  });
});
