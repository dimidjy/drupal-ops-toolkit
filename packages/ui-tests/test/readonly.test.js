import { describe, expect, it } from 'vitest';
import { allowedPrefixes, isAllowed } from '../src/readonly.js';

describe('read-only requests', () => {
  it('lets reads through and blocks writes', () => {
    expect(isAllowed('GET', 'https://a.test/node/1', [])).toBe(true);
    expect(isAllowed('head', 'https://a.test/', [])).toBe(true);
    expect(isAllowed('POST', 'https://a.test/contact', [])).toBe(false);
    expect(isAllowed('DELETE', 'https://a.test/node/1', [])).toBe(false);
  });

  it('allows posts to the listed path prefixes only', () => {
    const allow = allowedPrefixes(' /views/ajax, nope ,/search ');
    expect(allow).toEqual(['/views/ajax', '/search']);
    expect(isAllowed('POST', 'https://a.test/views/ajax?_wrapper_format=drupal_ajax', allow)).toBe(
      true,
    );
    expect(isAllowed('POST', 'https://a.test/user/login', allow)).toBe(false);
  });
});
