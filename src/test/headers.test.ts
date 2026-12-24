import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, test, expect, vi, beforeEach } from 'vitest';

const TEST_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const HEADERS_PATH = resolve(TEST_DIRECTORY, '../../public/_headers');

function siteHeaders(): Record<string, string> {
  const lines = readFileSync(HEADERS_PATH, 'utf8').split('\n');
  const start = lines.indexOf('/*');
  const headers: Record<string, string> = {};

  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith('  ')) break;

    const separator = line.indexOf(':');
    headers[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }

  return headers;
}

function cspDirectives(policy: string): string[] {
  return policy
    .split(';')
    .map((directive) => directive.trim())
    .filter(Boolean);
}

describe('security headers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('should send every page over https for a year', () => {
    expect(siteHeaders()['Strict-Transport-Security']).toBe('max-age=31536000');
  });

  test('should keep the existing hardening headers', () => {
    const headers = siteHeaders();

    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  test('should restrict base, form, object, and framing targets in the csp', () => {
    const directives = cspDirectives(siteHeaders()['Content-Security-Policy'] ?? '');

    expect(directives).toContain("default-src 'self'");
    expect(directives).toContain("base-uri 'self'");
    expect(directives).toContain("form-action 'self'");
    expect(directives).toContain("object-src 'none'");
    expect(directives).toContain("frame-ancestors 'none'");
  });
});
